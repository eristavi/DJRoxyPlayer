/**
 * Shared bounded media analysis, ID3 and PCM scratching.
 * ID3 and scratch algorithms adapted from immutable Baseline 01 (MIT).
 * Native HTML audio remains independent of optional byte analysis.
 */
import { WAVEFORM_POINTS, MAX_TRACKS as PLAYLIST_LIMIT, MP3_MAX_TAG_BYTES, REST_NAMESPACE, WAVEFORM_ROUTE } from './contract.js?ver=1.0.11';

import { clamp, safeUrl, canProbeUrl, waveformDurationMatches } from './media-utils.js?ver=1.0.11';
import { cancelBody, createOptionalQueue, withTimeout, validateRange, readBoundedBlob, awaitWithTimeout } from './media-io.js?ver=1.0.11';

// Maintain existing module consumers while lightweight helpers remain
// independently importable by workers and future extracted controllers.
export { clamp, safeUrl, canProbeUrl, waveformDurationMatches, createOptionalQueue };

export const N = WAVEFORM_POINTS;
export const DISC_PERIOD = 2.8;
export const MAX_INPUT = 35 * 1024 * 1024;
// Keep the browser playlist limit aligned with Playlist_Writer::MAX_TRACKS.
export const MAX_TRACKS = PLAYLIST_LIMIT;
export const MAX_WAVE_SECONDS = 900;
export const MAX_SCRATCH_SECONDS = 360;
export const SCRATCH_MAX_BYTES = 128 * 1024 * 1024;

export const DEFAULT_PLAYBACK_VOLUME = .8;

/** Apple mobile browsers can reflect element volume without adjusting output. */
export function usesDeviceMediaVolume(navigator) {
	const { userAgent, platform, maxTouchPoints } = navigator;
	return /\b(?:iPhone|iPad|iPod)\b/i.test(userAgent)
		|| /^(?:iPhone|iPad|iPod)/i.test(platform)
		|| (platform === 'MacIntel' && maxTouchPoints > 1);
}

export function setMediaVolume(audio, volume) {
	try {
		audio.volume = volume;
		// Some native media backends round the stored volume to float precision.
		return Math.fround(audio.volume) === Math.fround(volume);
	} catch {
		return false;
	}
}

// The original bounded ID3 parser is optional. Keep the existing public
// metadata functions and single document-wide admission queue.
const MAX_ID3_BYTES = MP3_MAX_TAG_BYTES;
let metadataParser;
function loadMetadataParser() {
	return metadataParser ||= import('./engine-metadata.js?ver=1.0.11').catch(error => {
		metadataParser = null;
		throw error;
	});
}
export async function readMP3Metadata(file, signal) {
	const empty = { coverBlob: null, metadataTitle: '', metadataArtist: '' };
	if (signal?.aborted) return empty;
	try {
		const parser = await awaitWithTimeout(loadMetadataParser(), 7000, 'Metadata parser unavailable');
		return signal?.aborted ? empty : await parser.readMP3Metadata(file);
	} catch { return empty; }
}

// Negative travel reads PCM samples backwards. Short fades prevent hard clicks.
export class ScratchVoice{
 constructor(ctx){this.ctx=ctx;this.voices=new Set();this.next=0}
 play(buffer,from,to,dt,volume){
  const ctx=this.ctx;if(ctx.state!=='running'||volume<=0||Math.abs(to-from)<0.00015||this.voices.size>=8)return;
  const seconds=clamp(dt,.010,.055),n=Math.max(32,Math.round(seconds*ctx.sampleRate));
  // Do not build an audible backlog on devices with slow event delivery.
  const now=ctx.currentTime;if(this.next>now+.045)this.stop();
  const grain=ctx.createBuffer(Math.min(2,buffer.numberOfChannels),n,ctx.sampleRate);
  for(let ch=0;ch<grain.numberOfChannels;ch++){
   const src=buffer.getChannelData(ch),out=grain.getChannelData(ch);
   for(let i=0;i<n;i++){
    const pos=clamp((from+(to-from)*i/(n-1))*buffer.sampleRate,0,src.length-1),k=Math.floor(pos),f=pos-k;
    const sample=src[k]+(src[Math.min(k+1,src.length-1)]-src[k])*f;
    out[i]=Number.isFinite(sample)?clamp(sample,-1,1):0;
   }
  }
  const source=ctx.createBufferSource(),gain=ctx.createGain();source.buffer=grain;source.connect(gain);gain.connect(ctx.destination);
  const start=Math.max(now+.004,this.next),fade=Math.min(.003,seconds*.25),end=start+n/ctx.sampleRate;
  gain.gain.setValueAtTime(0,start);gain.gain.linearRampToValueAtTime(volume*.85,start+fade);gain.gain.setValueAtTime(volume*.85,end-fade);gain.gain.linearRampToValueAtTime(0,end);
  const voice={source,gain};this.voices.add(voice);
  source.onended=()=>this.release(voice);
  try{source.start(start);this.next=end-fade;}catch(error){this.release(voice);throw error;}
 }
 release(voice){
  this.voices.delete(voice);
  voice.source.onended=null;
  try{voice.source.disconnect()}catch{}
  try{voice.gain.disconnect()}catch{}
 }
 stop(){
  const now=this.ctx.currentTime;
  for(const voice of this.voices){
   try{voice.gain.gain.cancelScheduledValues(now);voice.gain.gain.setValueAtTime(0,now)}catch{}
   try{voice.source.stop(now)}catch{}
   this.release(voice);
  }
  this.next=0;
 }
}

/** Same-origin, signed, read-only waveform references only. The nonce never
 * becomes a URL parameter and is only accepted for editor-scoped references. */
export function normalizeWaveformRef(raw) {
	if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;
	const safe=safeUrl(raw.url);
	if(!safe||typeof raw.nonce!=='string')return null;
	try {
		const url=new URL(safe);
		if(url.origin!==location.origin||url.hash||url.searchParams.getAll('token').length!==1)return null;
		const route=url.searchParams.get('rest_route');
		if(route!==null) {
			if(route!=='/'+REST_NAMESPACE+WAVEFORM_ROUTE||url.searchParams.getAll('rest_route').length!==1||
				!/(?:\/|\/index\.php)$/.test(url.pathname))return null;
		} else if(!url.pathname.replace(/\/$/,'').endsWith('/'+REST_NAMESPACE+WAVEFORM_ROUTE))return null;
		const token=url.searchParams.get('token')||'';
		if(!/^(?:a\.[1-9][0-9]{0,15}|u\.[a-f0-9]{64})\.[a-f0-9]{64}\.(?:p|e[1-9][0-9]{0,15})\.[a-f0-9]{64}$/.test(token))return null;
		const scoped=token.split('.')[3]!=='p';
		if(scoped?!/^[A-Za-z0-9_-]{1,64}$/.test(raw.nonce):raw.nonce!=='')return null;
		return {url:url.href,nonce:raw.nonce};
	} catch {return null;}
}

async function request(url, signal, range = null) {
	if (!canProbeUrl(url)) throw new Error('Optional audio probe refused');
	const same = new URL(url).origin === location.origin;
	return fetch(url, {
		signal, mode: 'cors', credentials: same ? 'same-origin' : 'omit',
		redirect: 'error', referrerPolicy: 'no-referrer',
		headers: range ? { Range: range } : {},
	});
}

async function rangeBytes(url, start, end, signal) {
	const response = await request(url, signal, 'bytes=' + start + '-' + end);
	try {
		const { total, size, etag, modified } = validateRange(response, start, end, MAX_ID3_BYTES);
		const data = await readBoundedBlob(response, size, { exact: true });
		// Metadata reads intentionally allow an absent validator. Do not
		// confuse this best-effort tag probe with strict decoder admission.
		const validator = etag && etag.length <= 256 && /^"[^"\r\n]*"$/.test(etag) ? 'etag:' + etag :
			modified && modified.length <= 128 && Number.isFinite(Date.parse(modified)) ? 'modified:' + modified : null;
		return { data, total, type: data.type, validator };
	} catch (error) {
		await cancelBody(response);
		throw error;
	}
}

const metadataQueue = createOptionalQueue(16);

/** Local File metadata shares the same optional queue; no concurrent
 * unbounded tag reads when a playlist contains many local preview files. */
export async function readLocalMetadata(file,signal) {
	const empty={coverBlob:null,metadataTitle:'',metadataArtist:''};
	if(!file||!signal||signal.aborted)return empty;
	try {
		return await metadataQueue(signal,async()=>{
			const result=await readMP3Metadata(file,signal);
			return signal.aborted?empty:result;
		})||{...empty,deferred:true};
	} catch {return empty;}
}

/** One remote metadata reader per document, with a bounded waiting queue. */
export async function readRemoteMetadata(url, signal) {
	const empty = { coverBlob: null, metadataTitle: '', metadataArtist: '' };
	if (!signal || signal.aborted || !canProbeUrl(url)) return empty;
	try {
		return await metadataQueue(signal, () => readRemoteMetadataNow(url, signal)) ||
			{ ...empty, deferred: true };
	} catch { return empty; }
}

/** The baseline parser reads a virtual file backed by strictly bounded ranges. */
async function readRemoteMetadataNow(url, signal) {
	const empty = { coverBlob: null, metadataTitle: '', metadataArtist: '' };
	try {
		return await withTimeout(signal, 7000, async (active) => {
			const first = await rangeBytes(url, 0, 9, active);
			let changed=false;
			const file = {
				size: first.total,
				name: new URL(url).pathname,
				type: first.type,
				slice(start, end = first.total) {
					const from = start < 0 ? Math.max(0, first.total + start) : start;
					const to = Math.min(end, first.total);
					return {
						async arrayBuffer() {
							if (from === 0 && to === 10) return first.data.arrayBuffer();
							if (to <= from) return new ArrayBuffer(0);
							const result = await rangeBytes(url, from, to - 1, active);
							if (result.total !== first.total || (first.validator&&result.validator!==first.validator)) {
									changed=true;
									throw new Error('Audio changed during metadata read');
								}
							return result.data.arrayBuffer();
						},
					};
				},
			};
			const tags=await readMP3Metadata(file,active);
			return changed?empty:tags;
		});
	} catch { return empty; }
}

/** Fetch a complete eligible selected recording only for waveform/PCM analysis. */
export async function analysisFile(track, signal, duration) {
	if (track.file) return track.file.size <= MAX_INPUT ? track.file : null;
	if (!track.src || !canAnalyzeDuration(duration)) return null;
	try {
		return await withTimeout(signal, 15000, async (active) => {
			const response = await request(track.src, active);
			if (!response.ok || response.status !== 200) {
				await cancelBody(response);
				return null;
			}
			const blob = await readBoundedBlob(response, MAX_INPUT);
			return new File([blob], new URL(track.src).pathname.split('/').pop() || 'audio', { type: blob.type });
		});
	} catch { return null; }
}

/** 180 normalized peak bins, using the original baseline sampling algorithm. */
export function wavePeaks(buffer) {
	const peaks = new Array(N).fill(0);
	const block = Math.max(1, Math.floor(buffer.length / N));
	const count = Math.min(buffer.numberOfChannels, 2);
	for (let c = 0; c < count; c++) {
		const data = buffer.getChannelData(c);
		for (let i = 0; i < N; i++) {
			const start = i * block, end = Math.min(data.length, (i + 1) * block);
			let peak = 0;
			const step = Math.max(1, Math.floor((end - start) / 2048));
			for (let j = start; j < end; j += step) {
				const sample=data[j];
				if(Number.isFinite(sample))peak=Math.max(peak,Math.abs(sample));
			}
			peaks[i] = Math.max(peaks[i], peak);
		}
	}
	const max = Math.max(...peaks, .001);
	return peaks.map(p => Math.max(.015, p / max));
}

/* Shared admission policy and scratch ownership remain available even if
 * the optional decoder module cannot load. Native playback has no dependency
 * on that module. */
export const ANALYSIS_LIMITS = Object.freeze({
	sampleRate: 44100,
	pcmBytes: SCRATCH_MAX_BYTES,
	pcmHeadroomSeconds: 1,
	waitingJobs: 8,
	maxWavChunks: 4096,
	maxSourceRate: 192000,
});
const L = ANALYSIS_LIMITS;

export const pcmBytes = (seconds, rate, channels) =>
	Math.ceil((seconds + L.pcmHeadroomSeconds) * rate) * channels * 4;
export const finiteDuration = seconds => Number.isFinite(seconds) && seconds > 0 && seconds <= MAX_WAVE_SECONDS;

/** Refuse clearly oversized work before making an optional full-file request.
 * Unknown channel count is conservatively treated as stereo.
 */
export function canAnalyzeDuration(seconds) {
	return finiteDuration(seconds) && pcmBytes(seconds,L.sampleRate,2) <= L.pcmBytes;
}

let scratchContext = null;
let scratch = null;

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

/** Read only compact cached peaks, without borrowing PCM. */
export function cachedPeaks(key) {
	return hasScratch(key)?scratch.peaks:null;
}

/** Called only by the serial optional decoder. A live lease blocks admission. */
export function reserveLegacyDecode() {
	if(scratch?.leases)return false;
	dropScratch();
	return true;
}

/** Admit decoded PCM to the single cache only after the actual-byte check. */
export function retainScratch(key,buffer,peaks) {
	const bytes=buffer.length*buffer.numberOfChannels*4;
	if(scratch?.leases||!Number.isSafeInteger(bytes)||bytes<1||bytes>SCRATCH_MAX_BYTES)return false;
	scratch={key,buffer,peaks,leases:0,retired:false};
	return true;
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
