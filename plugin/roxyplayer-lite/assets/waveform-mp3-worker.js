/**
 * Administrator-only incremental MP3 waveform provider (RP-08.5).
 *
 * Two bounded byte-range passes: count/validate complete Layer III frames,
 * then decode the same continuous frame chain using a single WebCodecs
 * AudioDecoder. No full compressed file or decoded recording is retained.
 * The decoder's native allocation overhead is not an enforceable JS budget.
 */
import { safeUrl, canProbeUrl, waveformDurationMatches, strongETag, delay } from './media-utils.js?ver=0.0.38';
import { cancelBody, withTimeout, validateRange, readBoundedBytes, awaitWithTimeout } from './media-io.js?ver=0.0.38';
import { frameHeader, layout, sameFrameFormat, MAX_FRAME_BYTES } from './mp3-layout.js?ver=0.0.38';
import { GENERATE_MAX_BYTES, GENERATE_MAX_SECONDS, GENERATE_TIMEOUT_SECONDS, PEAK_HISTOGRAM_BINS, WAVEFORM_VERSION, WAVEFORM_ALGORITHM, WAVEFORM_POINTS as N } from './contract.js?ver=0.0.38';

const LIMITS=Object.freeze({
	bytes:GENERATE_MAX_BYTES, seconds:GENERATE_MAX_SECONDS, milliseconds:GENERATE_TIMEOUT_SECONDS*1000,
	range:4*1024*1024, rangeTimeout:30000, decoderTimeout:15000,
	queue:32, inFlightSamples:96*1152,
	outputFrames:16384, bins:PEAK_HISTOGRAM_BINS,
});
const L=LIMITS;
const deadline=performance.now()+L.milliseconds;
const fail=code=>{throw new Error(code);};
const checkTime=()=>{if(performance.now()>deadline)fail('timeout');};
let lastProgress=0;
function progress(phase,value,force=false) {
	const now=performance.now();
	if(force||now-lastProgress>=250) {
		lastProgress=now;
		self.postMessage({type:'progress',phase,percent:Math.min(99,Math.max(0,value))});
	}
}

/** No full-body fallback, redirects or cross-origin credentials.
 * Each response must describe exactly the requested portion of a consistent
 * representation. Local files may use the expected mtime plus byte size
 * when a strong ETag is unavailable; external URLs require a strong ETag.
 */
class RangeSource {
	constructor(config) {
		const url=safeUrl(config.url);
		if(!url||!canProbeUrl(url)||new URL(url).hash)fail('network');
		if(!['media','url'].includes(config.kind))fail('format');
		this.url=url;
		this.local=config.kind==='media';
		this.same=new URL(url).origin===location.origin;
		if(this.local&&(!this.same||!Number.isSafeInteger(config.size)||config.size<1||
			!Number.isSafeInteger(config.modified)||config.modified<1))fail('network');
		if(this.local&&config.size>L.bytes)fail('limit');
		this.expectedSize=this.local?config.size:null;
		this.expectedModified=this.local?config.modified:null;
		this.total=null;
		this.validator=null;
		this.requests=0;
		this.transferred=0;
	}
	async read(start,end) {
		checkTime();
		if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||end<start||
			end-start+1>L.range||++this.requests>2*Math.ceil(L.bytes/(L.range-MAX_FRAME_BYTES))+16)fail('limit');
		return withTimeout(null,L.rangeTimeout,async signal=>{
			let response;
			try {
				response=await fetch(this.url,{
					signal,mode:'cors',credentials:this.same?'same-origin':'omit',
					redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',
					headers:{Range:'bytes='+start+'-'+end},
				});
				const {total,size,etag,modified}=validateRange(response,start,end,L.range,L.bytes);
				const stamp=modified?Date.parse(modified)/1000:NaN;
				if((this.expectedSize!==null&&total!==this.expectedSize)||
					(this.local&&modified!==null&&stamp!==this.expectedModified)||
					(this.total!==null&&total!==this.total)) fail('changed');
				const validator=strongETag(etag)?'etag:'+etag:
					this.local&&stamp===this.expectedModified?'mtime:'+stamp:null;
				if(!validator)fail('network');
				if(this.validator!==null&&validator!==this.validator)fail('changed');
				this.validator=validator;
				this.total=total;
				// Include boundary rereads and tag probes, not a third full pass.
				this.transferred+=size;
				if(this.transferred>2*total+2*L.range)fail('limit');
				return await readBoundedBytes(response,size,{exact:true,check:checkTime});
			} catch(error) {
				await cancelBody(response);
				checkTime();
				if(['limit','changed','network'].includes(error?.message))throw error;
				fail('network');
			}
		});
	}
}

/** Walk frame boundaries exactly. Range boundaries can reread at most a
 * single incomplete frame; no unbounded sync search or retained frame index.
 */
async function walk(source,bounds,onFrame=null) {
	let pos=bounds.start,samples=0,frames=0;
	const format=bounds.format;
	const phase=onFrame?'decode':'scan';
	const fraction=()=> (pos-bounds.start)/(bounds.end-bounds.start);
	progress(phase,onFrame?45:0,true);
	while(pos<bounds.end) {
		checkTime();
		const bytes=await source.read(pos,Math.min(bounds.end-1,pos+L.range-1));
		let at=0;
		while(at+4<=bytes.length) {
			const f=frameHeader(bytes,at);
			if(!sameFrameFormat(f,format))fail('format');
			if(pos+at+f.length>bounds.end)fail('format');
			if(at+f.length>bytes.length)break;
			if(samples+f.samples>format.rate*L.seconds)fail('limit');
			if(onFrame)await onFrame(bytes.subarray(at,at+f.length),samples,f.samples);
			samples+=f.samples;frames++;at+=f.length;
			if((frames&255)===0)checkTime();
		}
		if(!at)fail('format');
		pos+=at;
		progress(phase,onFrame?45+54*fraction():45*fraction());
	}
	if(pos!==bounds.end||frames<2)fail('format');
	progress(phase,onFrame?99:45,true);
	return {samples,frames};
}

/** Keep one continuous decoder, including across range boundaries. Limit
 * both queued control messages and submitted-but-not-returned samples.
 * No per-chunk flush/reset: MP3 inter-frame history must be preserved.
 */
async function decode(source,bounds,scan,config) {
	const {rate,channels}=bounds.format;
	const peaks=new Float32Array(L.bins);
	const scratch=new Float32Array(L.outputFrames);
	// A small fine-bin histogram allows final equal-duration 180-bin
	// aggregation despite normal encoder priming/padding differences.
	const tolerance=Math.max(4096,Math.ceil(rate*.15));
	const width=Math.max(1,Math.ceil((scan.samples+tolerance)/L.bins));
	let submitted=0,decoded=0,firstTimestamp=null,lastTimestamp=null,problem=false;
	const decoder=new AudioDecoder({
		output(data) {
			try {
				if(problem)return;
				const count=data.numberOfFrames;
				if(!Number.isInteger(count)||count<1||count>L.outputFrames||
					data.numberOfChannels!==channels||data.sampleRate!==rate||
					!Number.isSafeInteger(data.timestamp)||
					decoded+count>scan.samples+tolerance||decoded+count>submitted+tolerance) {
					problem=true;return;
				}
				if(firstTimestamp===null)firstTimestamp=data.timestamp;
				if((lastTimestamp!==null&&data.timestamp<lastTimestamp)||
					Math.abs((data.timestamp-firstTimestamp)*rate/1000000-decoded)>tolerance) {
					problem=true;return;
				}
				lastTimestamp=data.timestamp;
				for(let c=0;c<channels;c++) {
					data.copyTo(scratch.subarray(0,count),{planeIndex:c,format:'f32-planar'});
					let i=0;
					while(i<count) {
						const absolute=decoded+i;
						const bin=Math.floor(absolute/width);
						if(bin>=peaks.length){problem=true;return;}
						const end=Math.min(count,i+(bin+1)*width-absolute);
						let maximum=peaks[bin];
						for(;i<end;i++) {
							const sample=scratch[i];
							if(!Number.isFinite(sample)){problem=true;return;}
							const value=Math.abs(sample);
							if(value>maximum)maximum=value;
						}
						peaks[bin]=maximum;
					}
				}
				decoded+=count;
			} catch {problem=true;}
			finally {data.close();}
		},
		error(){problem=true;},
	});
	const check=()=>{checkTime();if(problem||decoder.state!=='configured')fail('decoder');};
	try {
		decoder.configure(config);
		const second=await walk(source,bounds,async(frame,offset,count)=>{
			check();
			let last=performance.now(),seen=decoded;
			while(decoder.decodeQueueSize>=L.queue||submitted-decoded+count>L.inFlightSamples) {
				await delay(4);check();
				if(decoded!==seen){seen=decoded;last=performance.now();}
				if(performance.now()-last>L.decoderTimeout)fail('decoder');
			}
			if(offset!==submitted)fail('decoder');
			const timestamp=Math.round(offset*1000000/rate);
			const duration=Math.round((offset+count)*1000000/rate)-timestamp;
			submitted+=count;
			decoder.decode(new EncodedAudioChunk({type:'key',timestamp,duration,data:frame}));
		});
		if(second.samples!==scan.samples||second.frames!==scan.frames||submitted!==scan.samples)fail('changed');
		check();
		await awaitWithTimeout(decoder.flush(),L.decoderTimeout,'decoder');
		check();
		if(decoded<1||Math.abs(decoded-scan.samples)>tolerance||decoded<scan.samples*.8)fail('decoder');
		const duration=decoded/rate;
		if(duration>L.seconds)fail('limit');
		const result=new Array(N).fill(0);
		// Each real fine bin contributes to the final interval(s) it overlaps.
		// Boundary uncertainty is at most one fine bin; no synthetic amplitudes.
		for(let i=0;i<Math.ceil(decoded/width);i++) {
			const from=Math.floor(i*width*N/decoded);
			const to=Math.min(N-1,Math.ceil(Math.min(decoded,(i+1)*width)*N/decoded)-1);
			for(let bin=from;bin<=to;bin++)result[bin]=Math.max(result[bin],peaks[i]);
		}
		const maximum=Math.max(...result,.001);
		return {
			version:WAVEFORM_VERSION,algorithm:WAVEFORM_ALGORITHM,duration,
			peaks:result.map(value=>Math.round(Math.min(1,value/maximum)*255)/255),
		};
	} finally {if(decoder.state!=='closed')decoder.close();}
}

let started=false;
self.onmessage=async({data})=>{
	if(started)return;
	started=true;
	try {
		if(!self.isSecureContext||typeof AudioDecoder!=='function'||typeof EncodedAudioChunk!=='function'||
			typeof AudioDecoder.isConfigSupported!=='function')fail('unsupported');
		const source=new RangeSource(data||{});
		const bounds=await layout(source);
		const config={codec:'mp3',sampleRate:bounds.format.rate,numberOfChannels:bounds.format.channels};
		let support;
		try {support=await AudioDecoder.isConfigSupported(config);}catch {fail('unsupported');}
		if(!support?.supported)fail('unsupported');
		const scan=await walk(source,bounds);
		if(data.duration!==null&&data.duration!==undefined&&
			!waveformDurationMatches(data.duration,scan.samples/bounds.format.rate))fail('duration');
		const waveform=await decode(source,bounds,scan,config);
		if(data.duration!==null&&data.duration!==undefined&&
			!waveformDurationMatches(data.duration,waveform.duration))fail('duration');
		self.postMessage({type:'complete',waveform});
	} catch(error) {
		const code=error?.message;
		self.postMessage({type:'error',code:['unsupported','network','changed','format','limit','decoder','duration','timeout'].includes(code)?code:'decoder'});
	} finally {self.close();}
};
