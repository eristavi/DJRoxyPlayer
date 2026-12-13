/**
 * Legacy optional analysis provider, RP-08.3. Native HTML audio never depends
 * on this module's results. Full-file decoding is deliberately restricted to
 * structurally understood MP3 and PCM/IEEE-float RIFF WAV files.
 *
 * The estimates below bound admitted PCM, not browser-internal allocations.
 * Incremental decoding and persistent peaks are separate future providers.
 */
import {
	MAX_INPUT, MAX_WAVE_SECONDS, MAX_SCRATCH_SECONDS, SCRATCH_MAX_BYTES,
	analysisFile, createOptionalQueue, readMP3Metadata, wavePeaks,
} from './engine-media.js?ver=0.0.14';

export const ANALYSIS_LIMITS = Object.freeze({
	sampleRate: 44100,
	pcmBytes: SCRATCH_MAX_BYTES,
	pcmHeadroomSeconds: 1,
	waitingJobs: 8,
	maxWavChunks: 4096,
	maxSourceRate: 192000,
});
const L = ANALYSIS_LIMITS;
const schedule = createOptionalQueue(L.waitingJobs);
let scratchContext = null;
let scratch = null;

const pcmBytes = (seconds, rate, channels) =>
	Math.ceil((seconds + L.pcmHeadroomSeconds) * rate) * channels * 4;
const finiteDuration = seconds => Number.isFinite(seconds) && seconds > 0 && seconds <= MAX_WAVE_SECONDS;

/** Refuse clearly oversized work before making an optional full-file request.
 * Unknown channel count is conservatively treated as stereo.
 */
export function canAnalyzeDuration(seconds) {
	return finiteDuration(seconds) && pcmBytes(seconds,L.sampleRate,2) <= L.pcmBytes;
}

const matches = (bytes, at, label) => at >= 0 && at + label.length <= bytes.length &&
	Array.from(label).every((c,i) => bytes[at+i] === c.charCodeAt(0));

/** Validate the complete, bounded MP3 frame chain, including VBR frames.
 * Free-format streams, mixed sample-rate/channel layouts, truncated frames
 * and unrecognized trailing data are intentionally not admitted.
 */
function inspectMp3(bytes) {
	let pos=0, end=bytes.length, samples=0, rate=0, channels=0, frames=0;
	if (matches(bytes,0,'ID3')) {
		if(end<10 || bytes[3]<2 || bytes[3]>4 || [6,7,8,9].some(i=>bytes[i]&128)) return null;
		const size=bytes[6]*2097152+bytes[7]*16384+bytes[8]*128+bytes[9];
		pos=10+size+(bytes[3]===4&&(bytes[5]&16)?10:0);
		if(pos>end)return null;
	}
	if(end-pos>=128&&matches(bytes,end-128,'TAG'))end-=128;
	const high=[0,32,40,48,56,64,80,96,112,128,160,192,224,256,320,0];
	const low=[0,8,16,24,32,40,48,56,64,80,96,112,128,144,160,0];
	while(pos<end) {
		if(pos+4>end||bytes[pos]!==255||(bytes[pos+1]&224)!==224)return null;
		const version=(bytes[pos+1]>>3)&3,layer=(bytes[pos+1]>>1)&3;
		const bitrateIndex=bytes[pos+2]>>4,rateIndex=(bytes[pos+2]>>2)&3;
		if(version===1||layer!==1||rateIndex===3)return null;
		const bitrate=(version===3?high:low)[bitrateIndex];
		if(!bitrate)return null;
		const frameRate=[44100,48000,32000][rateIndex]/(version===3?1:version===2?2:4);
		const frameChannels=(bytes[pos+3]>>6)===3?1:2;
		const length=Math.floor((version===3?144000:72000)*bitrate/frameRate)+((bytes[pos+2]>>1)&1);
		if(length<4||pos+length>end)return null;
		if(frames&&(rate!==frameRate||channels!==frameChannels))return null;
		rate=frameRate;channels=frameChannels;
		samples+=version===3?1152:576;
		if(samples/rate>MAX_WAVE_SECONDS)return null;
		frames++;pos+=length;
	}
	return frames>=2&&pos===end?{ seconds:samples/rate,rate,channels }:null;
}

/** Understand only fixed-width, mono/stereo PCM or IEEE float RIFF WAV.
 * Walk the actual chunks rather than trusting a filename or MIME type.
 */
function inspectWav(bytes) {
	if(bytes.length<44||!matches(bytes,0,'RIFF')||!matches(bytes,8,'WAVE'))return null;
	const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
	const end=view.getUint32(4,true)+8;
	if(end!==bytes.length)return null;
	let pos=12,format=null,dataSize=null,chunks=0;
	while(pos<end) {
		if(++chunks>L.maxWavChunks||pos+8>end)return null;
		const size=view.getUint32(pos+4,true),start=pos+8,next=start+size+(size&1);
		if(next>end)return null;
		if(matches(bytes,pos,'fmt ')) {
			if(format||size<16)return null;
			const kind=view.getUint16(start,true),channels=view.getUint16(start+2,true);
			const rate=view.getUint32(start+4,true),byteRate=view.getUint32(start+8,true);
			const align=view.getUint16(start+12,true),bits=view.getUint16(start+14,true);
			if(![1,2].includes(channels)||rate<1000||rate>L.maxSourceRate||
				!((kind===1&&[8,16,24,32].includes(bits))||(kind===3&&[32,64].includes(bits)))||
				align!==channels*bits/8||byteRate!==rate*align)return null;
			format={rate,channels,align};
		} else if(matches(bytes,pos,'data')) {
			if(dataSize!==null)return null;
			dataSize=size;
		}
		pos=next;
	}
	if(!format||!dataSize||dataSize%format.align)return null;
	return {seconds:dataSize/format.align/format.rate,rate:format.rate,channels:format.channels};
}

function inspectInput(input, duration) {
	const bytes=new Uint8Array(input);
	const info=matches(bytes,0,'RIFF')?inspectWav(bytes):inspectMp3(bytes);
	if(!info||!finiteDuration(info.seconds))return null;
	// Native duration may be approximate (for example VBR MP3). Reserve the
	// larger duration, but don't admit wildly inconsistent stream metadata.
	if(Math.abs(info.seconds-duration)>Math.max(3,info.seconds*.1))return null;
	const seconds=Math.max(info.seconds,duration);
	if(pcmBytes(seconds,info.rate,info.channels)>L.pcmBytes||
		pcmBytes(seconds,L.sampleRate,info.channels)>L.pcmBytes)return null;
	return {...info,seconds};
}

function dropScratch() {
	if(!scratch)return;
	if(scratch.leases) scratch.retired=true;
	else scratch=null;
}

export function forgetFile(key) {
	if(scratch?.key===key)dropScratch();
}

export function hasScratch(key) {
	return scratch?.key===key&&!scratch.retired;
}

/** Only an active vinyl gesture borrows PCM. No queued decode may evict
 * a borrowed buffer or allocate another legacy PCM buffer while it is held.
 */
export function acquireScratch(key) {
	if(!hasScratch(key))return null;
	const entry=scratch;
	entry.leases++;
	let released=false;
	return { buffer:entry.buffer, release() {
		if(released)return;
		released=true;
		entry.leases--;
		if(entry.retired&&!entry.leases&&scratch===entry)scratch=null;
	}};
}

/** Live Web Audio is needed only for a trusted scratch gesture. */
export function audioContext() {
	const Ctx=window.AudioContext||window.webkitAudioContext;
	if(!Ctx)throw new Error('Web Audio unavailable');
	return scratchContext ||= new Ctx();
}

/** Return compact peaks and optional bounded tags, never decoded PCM. */
export async function analyzeTrack(track, signal) {
	const unavailable = (reason,tags=null) => ({state:'unavailable',reason,tags});
	if(!canAnalyzeDuration(track?.duration)||!track?.url||track.demo||
		(track.file&&track.file.size>MAX_INPUT))return unavailable('limit');
	if(signal?.aborted)return {state:'cancelled'};
	if(hasScratch(track))return {state:'ready',peaks:scratch.peaks,scratchEligible:true,tags:null};
	try {
		const result=await schedule(signal,async()=>{
			if(signal.aborted)return {state:'cancelled'};
			if(hasScratch(track))return {state:'ready',peaks:scratch.peaks,scratchEligible:true,tags:null};
			if(scratch?.leases)return {state:'deferred'};
			// Drop unborrowed PCM before downloading or decoding a new source.
			dropScratch();
			const Ctx=window.OfflineAudioContext||window.webkitOfflineAudioContext;
			if(!Ctx)return unavailable('decoder');
			const duration=track.duration;
			if(!canAnalyzeDuration(duration))return unavailable('limit');
			const file=await analysisFile(track,signal);
			if(signal.aborted)return {state:'cancelled'};
			if(!file||file.size<1||file.size>MAX_INPUT)return unavailable('network');
			// The range reader may be unavailable on some hosts; reuse bytes
			// already downloaded for a permitted legacy analysis, not a second GET.
			const tags=(!track.customArtwork&&!track.embeddedArtwork&&!track.embeddedUrl)||
				!track.autoTitle||!track.autoArtist?await readMP3Metadata(file):null;
			if(signal.aborted)return {state:'cancelled'};
			const input=await file.arrayBuffer();
			if(signal.aborted)return {state:'cancelled'};
			const info=inspectInput(input,duration);
			if(!info)return unavailable('format-or-memory',tags);
			// A fixed offline sample rate makes the output budget predictable.
			// decodeAudioData cannot be aborted; hold the serial slot until it
			// actually settles, even if the player changes track or disappears.
			const buffer=await new Ctx(1,1,L.sampleRate).decodeAudioData(input);
			if(signal.aborted)return {state:'cancelled'};
			const bytes=buffer.length*buffer.numberOfChannels*4;
			if(!Number.isSafeInteger(bytes)||bytes<1||bytes>L.pcmBytes||
				buffer.numberOfChannels>info.channels||
				buffer.length>Math.ceil((info.seconds+L.pcmHeadroomSeconds)*L.sampleRate))
				return unavailable('decoded-limit',tags);
			const peaks=wavePeaks(buffer);
			const eligible=info.seconds<=MAX_SCRATCH_SECONDS&&bytes<=SCRATCH_MAX_BYTES;
			if(eligible)scratch={key:track,buffer,peaks,leases:0,retired:false};
			return {state:'ready',peaks,scratchEligible:eligible,tags};
		});
		return result||{state:signal.aborted?'cancelled':'deferred'};
	} catch {return signal?.aborted?{state:'cancelled'}:unavailable('decode');}
}

/** Release the single live scratch context. An in-progress offline decode
 * retains its queue slot until it completes; its cancelled result is dropped.
 */
export function releaseAnalysis() {
	dropScratch();
	const old=scratchContext;
	scratchContext=null;
	if(old)try {old.close().catch(()=>{});} catch {}
}
