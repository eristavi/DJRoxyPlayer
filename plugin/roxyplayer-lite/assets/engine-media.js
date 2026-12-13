/**
 * Shared bounded media analysis, ID3 and PCM scratching.
 * ID3 and scratch algorithms adapted from immutable Baseline 01 (MIT).
 * Native HTML audio remains independent of optional byte analysis.
 */
import { WAVEFORM_POINTS, MAX_TRACKS as PLAYLIST_LIMIT, MAX_URL_LENGTH, MAX_METADATA_LENGTH, MP3_MAX_TAG_BYTES, REST_NAMESPACE, WAVEFORM_ROUTE, DURATION_TOLERANCE_MIN, DURATION_TOLERANCE_MAX, DURATION_TOLERANCE_FRACTION } from './contract.js?ver=0.0.25';

export const N = WAVEFORM_POINTS;
export const DISC_PERIOD = 2.8;
export const MAX_INPUT = 35 * 1024 * 1024;
// Keep the browser playlist limit aligned with Playlist_Writer::MAX_TRACKS.
export const MAX_TRACKS = PLAYLIST_LIMIT;
export const MAX_WAVE_SECONDS = 900;
export const MAX_SCRATCH_SECONDS = 360;
export const SCRATCH_MAX_BYTES = 128 * 1024 * 1024;
export const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

// Read only the ID3 tag, independently of waveform analysis and file length.
// Supports the usual embedded picture frames in ID3v2.2, v2.3 and v2.4.
const MAX_ID3_BYTES=MP3_MAX_TAG_BYTES, MAX_COVER_BYTES=8*1024*1024;
const MAX_ID3_FRAMES=16384, MAX_TAG_TEXT_BYTES=16*1024;
const syncSafe=(b,o)=>{if(o+4>b.length||((b[o]|b[o+1]|b[o+2]|b[o+3])&128))return -1;return b[o]*2097152+b[o+1]*16384+b[o+2]*128+b[o+3]};
const bigEndian=(b,o,n)=>{let v=0;for(let i=0;i<n;i++)v=v*256+b[o+i];return v};
const ascii=(b,o,n)=>String.fromCharCode(...b.subarray(o,o+n));
function deunsync(b){const out=new Uint8Array(b.length);let j=0;for(let i=0;i<b.length;i++){out[j++]=b[i];if(b[i]===255&&b[i+1]===0)i++}return out.subarray(0,j)}
function pictureType(b){
 if(b.length>=3&&b[0]===255&&b[1]===216&&b[2]===255)return 'image/jpeg';
 if(b.length>=8&&b[0]===137&&ascii(b,1,3)==='PNG'&&b[4]===13&&b[5]===10&&b[6]===26&&b[7]===10)return 'image/png';
 if(b.length>=6&&['GIF87a','GIF89a'].includes(ascii(b,0,6)))return 'image/gif';
 if(b.length>=12&&ascii(b,0,4)==='RIFF'&&ascii(b,8,4)==='WEBP')return 'image/webp';
 if(b.length>=14&&ascii(b,0,2)==='BM')return 'image/bmp';
 return null;
}
function parsePicture(b,version){
 if(b.length<6)return null;
 const encoding=b[0];if(encoding>3)return null;
 let pos=1;
 if(version===2){if(ascii(b,pos,3)==='-->')return null;pos+=3}
 else{const mimeEnd=b.indexOf(0,pos);if(mimeEnd<0||ascii(b,pos,Math.min(mimeEnd-pos,3))==='-->')return null;pos=mimeEnd+1}
 if(pos>=b.length)return null;
 const kind=b[pos++];let found=false;
 if(encoding===1||encoding===2){for(;pos+1<b.length;pos+=2){if(b[pos]===0&&b[pos+1]===0){pos+=2;found=true;break}}}
 else{const end=b.indexOf(0,pos);if(end>=0){pos=end+1;found=true}}
 if(!found||pos>=b.length||b.length-pos>MAX_COVER_BYTES)return null;
 const bytes=b.subarray(pos),mime=pictureType(bytes);if(!mime)return null;
 return {kind,blob:new Blob([bytes],{type:mime})};
}
// Extract the embedded title and cover together; never use the filename as an artwork title.
function decodeTagText(data){
 if(data.length<2)return '';
 const enc=data[0];let bytes=data.subarray(1,1+MAX_TAG_TEXT_BYTES),codec;
 if(enc===0)codec='iso-8859-1';else if(enc===3)codec='utf-8';else if(enc===2)codec='utf-16be';else if(enc===1){codec=bytes[0]===254&&bytes[1]===255?'utf-16be':'utf-16le';if((bytes[0]===254&&bytes[1]===255)||(bytes[0]===255&&bytes[1]===254))bytes=bytes.subarray(2)}else return '';
 try{return new TextDecoder(codec).decode(bytes).split('\0').map(x=>x.replace(/[\x00-\x1f\x7f]/g,' ').trim()).find(Boolean)?.slice(0,MAX_METADATA_LENGTH)||''}catch(e){return ''}
}
export async function readMP3Metadata(file){
 let title='',artist='',coverBlob=null;
 try{
  const h=new Uint8Array(await file.slice(0,10).arrayBuffer());
  if(h.length===10&&ascii(h,0,3)==='ID3'){
   const version=h[3],flags=h[5],size=syncSafe(h,6);
   if(version>=2&&version<=4&&size>0&&size<=MAX_ID3_BYTES&&size+10<=file.size&&!(version===2&&(flags&64))){
    let b=new Uint8Array(await file.slice(10,10+size).arrayBuffer());
    if(version<4&&(flags&128))b=deunsync(b);
    let pos=0,score=-1,frames=0;
    if(version>2&&(flags&64)){const length=b.length>=4?(version===3?4+bigEndian(b,0,4):syncSafe(b,0)):-1;pos=length>=4&&length<=b.length?length:b.length}
    const headerSize=version===2?6:10,idSize=version===2?3:4;
    while(pos+headerSize<=b.length&&frames++<MAX_ID3_FRAMES){
     const id=ascii(b,pos,idSize);if(!/^[A-Z0-9]+$/.test(id))break;
     const length=version===2?bigEndian(b,pos+3,3):version===3?bigEndian(b,pos+4,4):syncSafe(b,pos+4);
     const frameFlags=version===2?0:b[pos+9];pos+=headerSize;
     if(length<=0||length>b.length-pos)break;
     let data=b.subarray(pos,pos+length);pos+=length;
     const isTitle=id===(version===2?'TT2':'TIT2'),isArtist=id===(version===2?'TP1':'TPE1'),isPicture=id===(version===2?'PIC':'APIC');
     if(!isTitle&&!isArtist&&!isPicture)continue;
     if(version===3){if(frameFlags&192)continue;if(frameFlags&32)data=data.subarray(1)}
     if(version===4){if(frameFlags&12)continue;if((flags&128)||(frameFlags&2))data=deunsync(data);if(frameFlags&64)data=data.subarray(1);if(frameFlags&1)data=data.subarray(4)}
     if(isTitle){if(!title)title=decodeTagText(data);continue}
     if(isArtist){if(!artist)artist=decodeTagText(data);continue}
     const picture=parsePicture(data,version);if(!picture)continue;
     const priority=picture.kind===3?3:picture.kind===0?2:1;
     if(priority>score){coverBlob=picture.blob;score=priority}
    }
   }
  }
  // Older MP3s may have a title only in their 128-byte ID3v1 footer.
  if((!title||!artist)&&file.size>=128&&(/\.mp3$/i.test(file.name||'')||file.type==='audio/mpeg')){
   const tail=new Uint8Array(await file.slice(-128).arrayBuffer());
   if(ascii(tail,0,3)==='TAG'){const field=(a,b)=>new TextDecoder('iso-8859-1').decode(tail.subarray(a,b)).split('\0')[0].replace(/[\x00-\x1f\x7f]/g,' ').trim();if(!title)title=field(3,33);if(!artist)artist=field(33,63)}
  }
 }catch(e){}
 return {coverBlob,metadataTitle:title,metadataArtist:artist};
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

/**
 * HTTP(S) resources only. Same-origin WordPress media may use an authenticated
 * session. External analysis omits credentials and refuses redirects.
 */
export function safeUrl(value) {
	if (typeof value !== 'string' || value.length > MAX_URL_LENGTH || /[\x00-\x20\\]/.test(value)) return '';
	try {
		const url = new URL(value);
		return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.href : '';
	} catch { return ''; }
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

export function waveformDurationMatches(expected,actual) {
	return Number.isFinite(expected)&&expected>0&&Number.isFinite(actual)&&actual>0&&
		Math.abs(expected-actual)<=Math.max(DURATION_TOLERANCE_MIN,Math.min(DURATION_TOLERANCE_MAX,actual*DURATION_TOLERANCE_FRACTION));
}

/** Refuse obvious private-network literals for cross-origin optional probes. */
export function canProbeUrl(value) {
	const normalized=safeUrl(value);
	if(!normalized)return false;
	const url = new URL(normalized);
	if(location.protocol==='https:'&&url.protocol!=='https:')return false;
	if (url.origin === location.origin) return true;
	const host = url.hostname.toLowerCase().replace(/\.$/, '');
	if (!host.includes('.') || host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal') || host.endsWith('.test')) return false;
	if (host.startsWith('[')) return false;
	const ip = host.split('.').map(Number);
	if (ip.length === 4 && ip.every(Number.isInteger)) {
		const [a, b] = ip;
		if (a === 0 || a === 10 || a === 127 || a >= 224 || (a === 169 && b === 254) ||
			(a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) ||
			(a === 100 && b >= 64 && b <= 127) || (a === 198 && (b === 18 || b === 19))) return false;
	}
	return true;
}

async function boundedBody(response, limit) {
	const declared = response.headers.get('content-length');
	if (declared !== null && (!/^\d+$/.test(declared) || Number(declared) > limit)) {
		await response.body?.cancel();
		throw new Error('Audio response exceeds limit');
	}
	if (!response.body) throw new Error('Streaming response unavailable');
	const reader = response.body.getReader();
	const chunks = [];
	let size = 0;
	try {
		while (true) {
			const { value, done } = await reader.read();
			if (done) break;
			size += value.length;
			if (size > limit) throw new Error('Audio response exceeds limit');
			chunks.push(value);
		}
	} finally { await reader.cancel().catch(() => {}); }
	return new Blob(chunks, { type: (response.headers.get('content-type') || '').split(';')[0] });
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

async function withTimeout(signal, milliseconds, fn) {
	const controller = new AbortController();
	const abort = () => controller.abort();
	if (signal.aborted) abort();
	else signal.addEventListener('abort', abort, { once: true });
	const timer = setTimeout(abort, milliseconds);
	try { return await fn(controller.signal); }
	finally { clearTimeout(timer); controller.abort(); signal.removeEventListener('abort', abort); }
}

async function rangeBytes(url, start, end, signal) {
	const response = await request(url, signal, 'bytes=' + start + '-' + end);
	const match = /^bytes (\d+)-(\d+)\/(\d+)$/.exec(response.headers.get('content-range') || '');
	const encoding=response.headers.get('content-encoding');
	if (response.status !== 206 || (encoding&&encoding.toLowerCase()!=='identity') || !match || Number(match[1]) !== start ||
		Number(match[2]) !== Math.min(end, Number(match[3]) - 1) || !Number.isSafeInteger(Number(match[3]))) {
		await response.body?.cancel();
		throw new Error('Bounded byte range unavailable');
	}
	const size = Number(match[2]) - start + 1;
	if (size < 1 || size > MAX_ID3_BYTES) {
		await response.body?.cancel();
		throw new Error('Invalid byte range');
	}
	const data = await boundedBody(response, size);
	if (data.size !== size) throw new Error('Incomplete audio range');
	const etag=response.headers.get('etag'),modified=response.headers.get('last-modified');
	const validator=etag&&etag.length<=256&&/^"[^"\r\n]*"$/.test(etag)?'etag:'+etag:
		modified&&modified.length<=128&&Number.isFinite(Date.parse(modified))?'modified:'+modified:null;
	return { data, total: Number(match[3]), type: data.type, validator };
}

/**
 * Bounded, cancellable waiting queue for optional work. Aborting a running
 * operation does not free its slot until the underlying operation settles.
 * A null result means the job was not admitted, not that playback failed.
 */
export function createOptionalQueue(maxWaiting) {
	let active = false;
	const waiting = [];
	function pump() {
		if (active || !waiting.length) return;
		const item = waiting.shift();
		item.signal?.removeEventListener('abort', item.cancel);
		if (item.signal?.aborted) { item.resolve(null); pump(); return; }
		active = true;
		Promise.resolve().then(() => item.signal?.aborted ? null : item.work())
			.then(item.resolve, item.reject).finally(() => { active = false; pump(); });
	}
	return (signal, work) => new Promise((resolve, reject) => {
		if (signal?.aborted || (active && waiting.length >= maxWaiting)) { resolve(null); return; }
		const item = { signal, work, resolve, reject, cancel: null };
		item.cancel = () => {
			const index = waiting.indexOf(item);
			if (index < 0) return;
			waiting.splice(index, 1);
			signal?.removeEventListener('abort', item.cancel);
			resolve(null);
		};
		waiting.push(item);
		signal?.addEventListener('abort', item.cancel, { once: true });
		pump();
	});
}

const metadataQueue = createOptionalQueue(16);

/** Local File metadata shares the same optional queue; no concurrent
 * unbounded tag reads when a playlist contains many local preview files. */
export async function readLocalMetadata(file,signal) {
	const empty={coverBlob:null,metadataTitle:'',metadataArtist:''};
	if(!file||!signal||signal.aborted)return empty;
	try {
		return await metadataQueue(signal,async()=>{
			const result=await readMP3Metadata(file);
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
			const tags=await readMP3Metadata(file);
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
				await response.body?.cancel();
				return null;
			}
			const blob = await boundedBody(response, MAX_INPUT);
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
