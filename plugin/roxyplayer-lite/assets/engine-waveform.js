/**
 * Optional compact saved-waveform reader. No audio fetch or decoder.
 * Each request is selected-track only, same-origin and strictly bounded.
 */
import { N, normalizeWaveformRef, createOptionalQueue } from './engine-media.js?ver=0.0.26';
import { WAVEFORM_VERSION } from './contract.js?ver=0.0.26';

const MAX_BYTES=4096, TIMEOUT=5000;
const queue=createOptionalQueue(8);

async function readRecord(ref,signal) {
	const controller=new AbortController();
	const abort=()=>controller.abort();
	if(signal.aborted)return {state:'cancelled'};
	signal.addEventListener('abort',abort,{once:true});
	const timer=setTimeout(abort,TIMEOUT);
	try {
		const response=await fetch(ref.url,{
			signal:controller.signal,mode:'same-origin',redirect:'error',
			cache:'no-store',referrerPolicy:'no-referrer',
			credentials:ref.nonce?'same-origin':'omit',
			headers:ref.nonce?{'X-WP-Nonce':ref.nonce,Accept:'application/json'}:{Accept:'application/json'},
		});
		const length=response.headers.get('content-length');
		if(!response.ok||!response.body||
			(length!==null&&(!/^\d+$/.test(length)||Number(length)>MAX_BYTES))) {
			await response.body?.cancel().catch(()=>{});
			return {state:'unavailable'};
		}
		const bytes=new Uint8Array(MAX_BYTES);
		let used=0;
		const reader=response.body.getReader();
		try {
			while(true) {
				const {done,value}=await reader.read();
				if(done)break;
				if(used+value.byteLength>MAX_BYTES)return {state:'unavailable'};
				bytes.set(value,used);used+=value.byteLength;
			}
		} finally {await reader.cancel().catch(()=>{});}
		if(signal.aborted)return {state:'cancelled'};
		const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,used)));
		if(!data||data.version!==WAVEFORM_VERSION||!Number.isFinite(data.duration)||data.duration<=0||
			!Array.isArray(data.peaks)||data.peaks.length!==N||
			!data.peaks.every(v=>Number.isInteger(v)&&v>=0&&v<=255))return {state:'unavailable'};
		return {state:'ready',duration:data.duration,peaks:data.peaks.map(v=>v/255)};
	} catch {return {state:signal.aborted?'cancelled':'unavailable'};}
	finally {clearTimeout(timer);signal.removeEventListener('abort',abort);}
}

export async function readSavedWaveform(raw,signal) {
	const ref=normalizeWaveformRef(raw);
	if(!ref||!signal)return {state:'unavailable'};
	if(signal.aborted)return {state:'cancelled'};
	try {
		return await queue(signal,()=>readRecord(ref,signal))||
			{state:signal.aborted?'cancelled':'deferred'};
	} catch {return {state:signal.aborted?'cancelled':'unavailable'};}
}
