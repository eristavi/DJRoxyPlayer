/**
 * Optional compact saved-waveform reader. No audio fetch or decoder.
 * Each request is selected-track only, same-origin and strictly bounded.
 */
import { normalizeWaveformRef } from './engine-media.js?ver=0.0.38';
import { WAVEFORM_VERSION, WAVEFORM_POINTS as N } from './contract.js?ver=0.0.38';
import { cancelBody, createOptionalQueue, withTimeout, readBoundedBytes } from './media-io.js?ver=0.0.38';

const MAX_BYTES=4096, TIMEOUT=5000;
const queue=createOptionalQueue(8);

async function readRecord(ref,signal) {
	if(signal.aborted)return {state:'cancelled'};
	try {
		return await withTimeout(signal,TIMEOUT,async active=>{
			const response=await fetch(ref.url,{
				signal:active,mode:'same-origin',redirect:'error',
				cache:'no-store',referrerPolicy:'no-referrer',
				credentials:ref.nonce?'same-origin':'omit',
				headers:ref.nonce?{'X-WP-Nonce':ref.nonce,Accept:'application/json'}:{Accept:'application/json'},
			});
			if(!response.ok) {
				await cancelBody(response);
				return {state:'unavailable'};
			}
			const bytes=await readBoundedBytes(response,MAX_BYTES);
			if(signal.aborted)return {state:'cancelled'};
			if(active.aborted)return {state:'unavailable'};
			const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
			if(!data||data.version!==WAVEFORM_VERSION||!Number.isFinite(data.duration)||data.duration<=0||
				!Array.isArray(data.peaks)||data.peaks.length!==N||
				!data.peaks.every(v=>Number.isInteger(v)&&v>=0&&v<=255))return {state:'unavailable'};
			return {state:'ready',duration:data.duration,peaks:data.peaks.map(v=>v/255)};
		});
	} catch {return {state:signal.aborted?'cancelled':'unavailable'};}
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
