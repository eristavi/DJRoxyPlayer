/**
 * Experimental RP-08.7 browser worker. Exact frame-chain indexing on demand,
 * one small PCM window, no byte/time guess, no full-file decode or save.
 */
import { frameHeader, layout, sameFrameFormat, MAX_FRAME_BYTES } from './mp3-layout.js?ver=1.0.11';
import { ROLLING_MAX_BYTES, ROLLING_MAX_SECONDS, ROLLING_WINDOW_SECONDS, ROLLING_SESSION_MS, ROLLING_MAX_WINDOWS, SCRATCH_PRELOAD_RADIUS_SECONDS } from './contract.js?ver=1.0.11';
import { strongETag, delay } from './media-utils.js?ver=1.0.11';
import { cancelBody, withTimeout, validateRange, readBoundedBytes, awaitWithTimeout } from './media-io.js?ver=1.0.11';

const L=Object.freeze({
	bytes:ROLLING_MAX_BYTES,seconds:ROLLING_MAX_SECONDS,window:ROLLING_WINDOW_SECONDS,preroll:2,range:512*1024,
	transfer:16*1024*1024,requests:96,rangeTimeout:5000,windowTimeout:18000,
	preloadRange:128*1024,preloadTransfer:512*1024,preloadRequests:12,
	sessionTimeout:ROLLING_SESSION_MS,windows:ROLLING_MAX_WINDOWS,queue:32,inFlight:96*1152,outputFrames:16384,checkpoint:15,
});
const fail=code=>{throw new Error(code);};
const started=performance.now();
let deadline=started+L.sessionTimeout,preload=false;
const check=()=>{if(performance.now()>deadline)fail('timeout');};

class RangeSource {
	constructor(value) {
		const url=new URL(value);
		if(url.origin!==location.origin||!['https:','http:'].includes(url.protocol)||url.username||url.password||url.hash)fail('network');
		this.url=url.href;this.total=null;this.validator=null;this.requests=0;this.bytes=0;
		this.cache=null;this.cacheStart=0;
		this.range=preload?L.preloadRange:L.range;
		this.limit=preload?L.preloadTransfer:L.transfer;
		this.requestLimit=preload?L.preloadRequests:L.requests;
	}
	beginWindow() {
		// A speculative seek cannot scan large regions of an unindexed file.
		// Sequential playback can continue to reuse its verified frame index.
		if(preload){this.requests=0;this.bytes=0;}
	}
	async read(start,end) {
		check();
		if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||end<start||
			end-start+1>this.range||++this.requests>this.requestLimit||
			this.bytes+end-start+1>this.limit)fail('limit');
		return withTimeout(null,L.rangeTimeout,async signal=>{
			let response;
			try {
				const headers={Range:'bytes='+start+'-'+end};
				if(this.validator)headers['If-Range']=this.validator;
				response=await fetch(this.url,{signal,credentials:'same-origin',mode:'same-origin',
					redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',priority:preload?'low':'auto',headers});
				const {total,size,etag}=validateRange(response,start,end,this.range,L.bytes);
				if(!strongETag(etag)||(this.total!==null&&(this.total!==total||this.validator!==etag)))fail('network');
				this.total=total;this.validator=etag;this.bytes+=size;
				return await readBoundedBytes(response,size,{exact:true,check});
			} catch(error) {
				await cancelBody(response);
				throw error;
			}
		});
	}
	async frame(pos,bounds) {
		check();
		const need=Math.min(MAX_FRAME_BYTES,bounds.end-pos);
		if(need<4)fail('format');
		if(!this.cache||pos<this.cacheStart||pos+need>this.cacheStart+this.cache.length) {
			this.cache=null;
			// Size the speculative cache read for about two seconds of this
			// stream, capped by the hard range limit. VBR can need more reads.
			const {length,rate,samples}=bounds.format;
			const chunk=preload?Math.min(this.range,MAX_FRAME_BYTES+Math.ceil(2*rate/samples)*length):this.range;
			this.cache=await this.read(pos,Math.min(bounds.end-1,pos+chunk-1));
			this.cacheStart=pos;
		}
		const at=pos-this.cacheStart;
		const header=frameHeader(this.cache,at),f=bounds.format;
		if(!sameFrameFormat(header,f)||
			pos+header.length>bounds.end||at+header.length>this.cache.length)fail('format');
		return {header,bytes:this.cache.subarray(at,at+header.length)};
	}
}

class Recording {
	constructor(source,bounds,duration) {
		this.source=source;this.bounds=bounds;this.duration=duration;
		this.seconds=preload?2*SCRATCH_PRELOAD_RADIUS_SECONDS:L.window;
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
		const start=Math.floor(Math.max(0,Math.min(position-this.seconds/2,this.duration-this.seconds))*rate);
		const end=Math.min(Math.floor(this.duration*rate),start+rate*this.seconds);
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
					await delay(4);valid();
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
			await awaitWithTimeout(decoder.flush(),Math.max(1,deadline-performance.now()),'timeout');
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
		if(!recording)preload=data?.preload===true;
		deadline=performance.now()+L.windowTimeout;
		if(!preload)deadline=Math.min(started+L.sessionTimeout,deadline);
		const windows=preload&&recording?Math.ceil(recording.duration)+L.windows:L.windows;
		if(!Number.isSafeInteger(data?.id)||data.id!==lastId+1||data.id>windows)fail('format');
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
		recording.source.beginWindow();
		const window=await recording.window(data.position);
		check();
		self.postMessage({type:'window',id:lastId,...window},window.planes.map(plane=>plane.buffer));
	} catch {
		self.postMessage({type:'unavailable',id:lastId});self.close();
	} finally {busy=false;}
};
