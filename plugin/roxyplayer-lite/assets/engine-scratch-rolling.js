/**
 * RP-08.7 experimental range-only scratch provider. No prefetch during
 * playback, no host dependency and no change to the legacy scratch cache.
 */
import { safeUrl } from './media-utils.js?ver=0.0.30';
import { MP3_SAMPLE_RATES } from './mp3-layout.js?ver=0.0.30';

import { ROLLING_WINDOW_SECONDS, ROLLING_SESSION_MS, ROLLING_MAX_SECONDS, ROLLING_MAX_WINDOWS } from './contract.js?ver=0.0.30';

const WINDOW_SECONDS=ROLLING_WINDOW_SECONDS;
const WINDOW_TIMEOUT=20000;
const SESSION_TIMEOUT=ROLLING_SESSION_MS;
const MAX_SECONDS=ROLLING_MAX_SECONDS;
const MAX_WINDOWS=ROLLING_MAX_WINDOWS;
let active=null;

export function startRollingScratch(track,duration,position,onWindow,onError) {
	if(active||!window.isSecureContext||typeof Worker!=='function'||
		!Number.isFinite(duration)||duration<=0||duration>MAX_SECONDS||track.file||track.demo)return null;
	const url=safeUrl(track.url);
	if(!url)return null;
	const parsed=new URL(url);
	if(parsed.origin!==location.origin||parsed.hash||
		!(/\.mp3$/i.test(parsed.pathname)||/^(mp3|mpeg|audio\/mpeg)$/i.test(track.format||'')))return null;

	let worker;
	try {worker=new Worker(new URL('./engine-scratch-worker.js?ver=0.0.30',import.meta.url),{type:'module'});}
	catch {return null;}
	let live=true,busy=false,sequence=0,lastPosition=null,requestTimer,sessionTimer;
	const release=()=>{
		if(!live)return;
		live=false;clearTimeout(requestTimer);clearTimeout(sessionTimer);
		worker.onmessage=null;worker.onerror=null;worker.onmessageerror=null;
		worker.terminate();
		if(active===session)active=null;
	};
	const fail=()=>{if(live){release();onError();}};
	const send=(value,initial=false)=>{
		if(!live||busy||!Number.isFinite(value)||value<0||value>duration)return false;
		if(!initial&&Math.abs(value-lastPosition)<1)return false;
		if(sequence>=MAX_WINDOWS){fail();return false;}
		lastPosition=value;busy=true;sequence++;
		try {
			worker.postMessage(initial?{type:'start',url,duration,position:value,id:sequence}:{type:'window',position:value,id:sequence});
			requestTimer=setTimeout(fail,WINDOW_TIMEOUT);
			return true;
		} catch {fail();return false;}
	};
	const session={request:value=>send(value),release};
	active=session;
	worker.onerror=fail;
	worker.onmessageerror=fail;
	worker.onmessage=({data})=>{
		if(!live||!busy)return;
		clearTimeout(requestTimer);
		busy=false;
		if(data?.type!=='window'||data.id!==sequence){fail();return;}
		const {rate,start,frames,planes}=data;
		if(!MP3_SAMPLE_RATES.includes(rate)||
			!Number.isSafeInteger(start)||start<0||!Number.isSafeInteger(frames)||frames<1||frames>WINDOW_SECONDS*rate+1||
			(start+frames)/rate>duration+.001||!Array.isArray(planes)||![1,2].includes(planes.length)||
			planes.some(plane=>!(plane instanceof Float32Array)||plane.length!==frames||plane.buffer.byteLength>(WINDOW_SECONDS*rate+1)*4)) {
			fail();return;
		}
		// ScratchVoice reads channel arrays; no second full AudioBuffer copy.
		const buffer={sampleRate:rate,numberOfChannels:planes.length,getChannelData:channel=>planes[channel]};
		try {onWindow({start:start/rate,end:(start+frames)/rate,buffer});}
		catch {fail();}
	};
	sessionTimer=setTimeout(fail,SESSION_TIMEOUT);
	// A send failure before returning must not leave the caller with a live session.
	if(!send(position,true))return null;
	return session;
}
