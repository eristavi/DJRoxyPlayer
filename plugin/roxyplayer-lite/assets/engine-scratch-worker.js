/**
 * Experimental RP-08.7 browser worker. Exact frame-chain indexing on demand,
 * one small PCM window, no byte/time guess, no full-file decode or save.
 */
import { frameHeader, layout } from './mp3-layout.js?ver=0.0.25';
import { ROLLING_MAX_BYTES, ROLLING_MAX_SECONDS, ROLLING_WINDOW_SECONDS, ROLLING_SESSION_MS, ROLLING_MAX_WINDOWS } from './contract.js?ver=0.0.25';

const L=Object.freeze({
	bytes:ROLLING_MAX_BYTES,seconds:ROLLING_MAX_SECONDS,window:ROLLING_WINDOW_SECONDS,preroll:2,range:512*1024,
	transfer:16*1024*1024,requests:96,rangeTimeout:5000,windowTimeout:18000,
	sessionTimeout:ROLLING_SESSION_MS,windows:ROLLING_MAX_WINDOWS,queue:32,inFlight:96*1152,outputFrames:16384,checkpoint:15,
});
const fail=code=>{throw new Error(code);};
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const started=performance.now();
let deadline=started+L.sessionTimeout;
const check=()=>{if(performance.now()>deadline||performance.now()-started>L.sessionTimeout)fail('timeout');};
const strongETag=value=>typeof value==='string'&&value.length<=256&&/^"[\x21\x23-\x7e\x80-\xff]*"$/.test(value);

class RangeSource {
	constructor(value) {
		const url=new URL(value);
		if(url.origin!==location.origin||!['https:','http:'].includes(url.protocol)||url.username||url.password||url.hash)fail('network');
		this.url=url.href;this.total=null;this.validator=null;this.requests=0;this.bytes=0;
		this.cache=null;this.cacheStart=0;
	}
	async read(start,end) {
		check();
		if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||end<start||
			end-start+1>L.range||++this.requests>L.requests||
			this.bytes+end-start+1>L.transfer)fail('limit');
		const controller=new AbortController();
		const timeout=setTimeout(()=>controller.abort(),L.rangeTimeout);
		try {
			const headers={Range:'bytes='+start+'-'+end};
			if(this.validator)headers['If-Range']=this.validator;
			const response=await fetch(this.url,{signal:controller.signal,credentials:'same-origin',mode:'same-origin',
				redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',headers});
			const match=/^bytes (\d+)-(\d+)\/(\d+)$/.exec(response.headers.get('content-range')||'');
			const encoding=response.headers.get('content-encoding');
			const length=response.headers.get('content-length');
			const etag=response.headers.get('etag');
			const first=Number(match?.[1]),last=Number(match?.[2]),total=Number(match?.[3]),size=last-first+1;
			if(response.status!==206||!response.body||!match||!strongETag(etag)||
				(encoding&&encoding.toLowerCase()!=='identity')||
				!Number.isSafeInteger(total)||total<1||total>L.bytes||
				first!==start||last!==Math.min(end,total-1)||!Number.isSafeInteger(size)||size<1||size>L.range||
				(length!==null&&(!/^\d+$/.test(length)||Number(length)!==size))||
				(this.total!==null&&(this.total!==total||this.validator!==etag))) {
				await response.body?.cancel().catch(()=>{});
				fail('network');
			}
			this.total=total;this.validator=etag;this.bytes+=size;
			const result=new Uint8Array(size);
			const reader=response.body.getReader();
			let used=0;
			try {
				while(true) {
					const {done,value}=await reader.read();
					if(done)break;
					check();
					if(used+value.byteLength>size)fail('network');
					result.set(value,used);used+=value.byteLength;
				}
			} finally {await reader.cancel().catch(()=>{});}
			if(used!==size)fail('network');
			return result;
		} finally {clearTimeout(timeout);controller.abort();}
	}
	async frame(pos,bounds) {
		check();
		const need=Math.min(2048,bounds.end-pos);
		if(need<4)fail('format');
		if(!this.cache||pos<this.cacheStart||pos+need>this.cacheStart+this.cache.length) {
			this.cache=null;
			this.cache=await this.read(pos,Math.min(bounds.end-1,pos+L.range-1));
			this.cacheStart=pos;
		}
		const at=pos-this.cacheStart;
		const header=frameHeader(this.cache,at),f=bounds.format;
		if(header.rate!==f.rate||header.channels!==f.channels||header.version!==f.version||
			pos+header.length>bounds.end||at+header.length>this.cache.length)fail('format');
		return {header,bytes:this.cache.subarray(at,at+header.length)};
	}
}

class Recording {
	constructor(source,bounds,duration) {
		this.source=source;this.bounds=bounds;this.duration=duration;
		this.index=new Map([[0,{pos:bounds.start,sample:0}]]);
		this.furthest={pos:bounds.start,sample:0};
	}
	remember(pos,sample) {
		if(sample>this.bounds.format.rate*L.seconds)fail('limit');
		const bucket=Math.floor(sample/(this.bounds.format.rate*L.checkpoint));
		if(!this.index.has(bucket))this.index.set(bucket,{pos,sample});
		if(sample>this.furthest.sample)this.furthest={pos,sample};
	}
	async anchor(target) {
		let anchor=this.index.get(0);
		for(const entry of this.index.values())if(entry.sample<=target&&entry.sample>anchor.sample)anchor=entry;
		if(this.furthest.sample<=target&&this.furthest.sample>anchor.sample)anchor=this.furthest;
		let {pos,sample}=anchor;
		while(pos<this.bounds.end) {
			const {header}=await this.source.frame(pos,this.bounds);
			if(sample+header.samples>target)break;
			pos+=header.length;sample+=header.samples;this.remember(pos,sample);
		}
		if(pos>=this.bounds.end)fail('duration');
		return {pos,sample};
	}
	async window(position) {
		const {rate,channels}=this.bounds.format;
		const start=Math.floor(Math.max(0,Math.min(position-L.window/2,this.duration-L.window))*rate);
		const end=Math.min(Math.floor(this.duration*rate),start+rate*L.window);
		if(end<=start)fail('duration');
		const target=Math.max(0,start-rate*L.preroll);
		const anchor=await this.anchor(target);
		const planes=Array.from({length:channels},()=>new Float32Array(end-start));
		const scratch=new Float32Array(L.outputFrames);
		let pos=anchor.pos,submitted=anchor.sample,nextOutput=null,filled=0,problem=false;
		const config={codec:'mp3',sampleRate:rate,numberOfChannels:channels};
		const decoder=new AudioDecoder({
			output(data) {
				try {
					if(problem)return;
					const count=data.numberOfFrames;
					let at=Math.round(data.timestamp*rate/1000000);
					if(!Number.isInteger(count)||count<1||count>L.outputFrames||
						data.numberOfChannels!==channels||data.sampleRate!==rate||!Number.isSafeInteger(data.timestamp)||
						!Number.isSafeInteger(at)||at<anchor.sample-1||at>submitted||
						at+count>submitted+1){problem=true;return;}
					if(nextOutput!==null) {
						if(Math.abs(at-nextOutput)>1){problem=true;return;}
						at=nextOutput;
					} else if(at-anchor.sample>rate*.25){problem=true;return;}
					nextOutput=at+count;
					const from=Math.max(start,at),to=Math.min(end,at+count);
					if(from>=to)return;
					if(from!==start+filled){problem=true;return;}
					for(let c=0;c<channels;c++) {
						data.copyTo(scratch.subarray(0,count),{planeIndex:c,format:'f32-planar'});
						for(let i=from-at;i<to-at;i++)if(!Number.isFinite(scratch[i])){problem=true;return;}
						planes[c].set(scratch.subarray(from-at,to-at),filled);
					}
					filled+=to-from;
				} catch {problem=true;}
				finally {data.close();}
			},
			error(){problem=true;},
		});
		const valid=()=>{check();if(problem||decoder.state!=='configured')fail('decoder');};
		try {
			decoder.configure(config);
			// Supply continuous frames from two seconds before the requested
			// window; discard preroll PCM. Reject decoder/history failures.
			while(pos<this.bounds.end&&submitted<end+2304) {
				valid();
				while(decoder.decodeQueueSize>=L.queue||submitted-(nextOutput??anchor.sample)>L.inFlight) {
					await pause(4);valid();
				}
				const {header,bytes}=await this.source.frame(pos,this.bounds);
				const timestamp=Math.round(submitted*1000000/rate);
				const count=header.samples;
				if(submitted+count>rate*L.seconds)fail('limit');
				submitted+=count;pos+=header.length;
				decoder.decode(new EncodedAudioChunk({type:'key',timestamp,duration:Math.round(submitted*1000000/rate)-timestamp,data:bytes}));
				this.remember(pos,submitted);
			}
			if(pos===this.bounds.end&&Math.abs(submitted/rate-this.duration)>.25)fail('duration');
			valid();
			let timer;
			try {
				await Promise.race([decoder.flush(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('timeout')),Math.max(1,deadline-performance.now()));})]);
			} finally {clearTimeout(timer);}
			valid();
			// A slightly short final window may occur with encoder padding.
			// Never synthesize missing PCM or play a window outside coverage.
			if(filled<1||end-start-filled>rate*.25)fail('decoder');
			return {rate,start,frames:filled,planes:planes.map(plane=>plane.subarray(0,filled))};
		} finally {if(decoder.state!=='closed')decoder.close();}
	}
}

let recording=null,busy=false,lastId=0;
self.onmessage=async({data})=>{
	if(busy)return;
	busy=true;
	try {
		deadline=Math.min(started+L.sessionTimeout,performance.now()+L.windowTimeout);
		if(!Number.isSafeInteger(data?.id)||data.id!==lastId+1||data.id>L.windows)fail('format');
		lastId=data.id;
		if(!recording) {
			if(data.type!=='start'||!self.isSecureContext||typeof AudioDecoder!=='function'||typeof EncodedAudioChunk!=='function'||
				typeof AudioDecoder.isConfigSupported!=='function'||!Number.isFinite(data.duration)||data.duration<=0||data.duration>L.seconds)fail('unsupported');
			const source=new RangeSource(data.url);
			const bounds=await layout(source);
			const {rate,channels}=bounds.format;
			const support=await AudioDecoder.isConfigSupported({codec:'mp3',sampleRate:rate,numberOfChannels:channels});
			if(!support?.supported)fail('unsupported');
			recording=new Recording(source,bounds,data.duration);
		} else if(data.type!=='window')fail('format');
		if(!Number.isFinite(data.position)||data.position<0||data.position>recording.duration)fail('duration');
		const window=await recording.window(data.position);
		check();
		self.postMessage({type:'window',id:lastId,...window},window.planes.map(plane=>plane.buffer));
	} catch {
		self.postMessage({type:'unavailable',id:lastId});self.close();
	} finally {busy=false;}
};
