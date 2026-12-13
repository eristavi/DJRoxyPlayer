/** Vinyl gesture, native seek handoff and bounded scratch resource lifetime.
 * Existing player behavior; the mounted Player remains the state owner.
 */
import { DISC_PERIOD, MAX_INPUT, MAX_SCRATCH_SECONDS, clamp, ScratchVoice, canAnalyzeDuration, audioContext, hasScratch, acquireScratch, forgetFile } from './engine-media.js?ver=0.0.29';
import { awaitWithTimeout } from './media-io.js?ver=0.0.29';
import { cls } from './engine-view.js?ver=0.0.29';

let rollingProviderPromise;
function loadRollingProvider() {
	return rollingProviderPromise ||= import('./engine-scratch-rolling.js?ver=0.0.29').catch(error=>{rollingProviderPromise=null;throw error;});
}

export function attachScratch(player, gesture) {
	if(player.scratch!==gesture)return false;
	if(gesture.lease)return true;
	const lease=acquireScratch(gesture.track);
	if(!lease)return false;
	if(!Number.isFinite(player.audio.duration)||!Number.isFinite(lease.buffer.duration)||
		Math.abs(lease.buffer.duration-player.audio.duration)>.25) {
		lease.release();
		forgetFile(gesture.track);
		gesture.track.scratchUnavailable=true;
		return false;
	}
	gesture.lease=lease;
	gesture.buffer=lease.buffer;
	return true;
}

export function vinylAngle(player, event) {
	const rect=player.vinyl.getBoundingClientRect(),x=event.clientX-rect.left-rect.width/2,y=event.clientY-rect.top-rect.height/2;
	return Math.hypot(x,y)<Math.min(rect.width,rect.height)*.09?null:Math.atan2(y,x);
}
/** Optional range-only PCM window for MP3s excluded from legacy scratch.
 * Resume Web Audio during the original trusted pointer event. */
export function beginRollingScratch(player, gesture) {
	const duration=player.audio.duration;
	const unavailable=()=>{if(player.scratch===gesture) {
		player.releaseScratchGesture(gesture);
		player.setMessage('Scratch audio unavailable. Vinyl seeking still works.');
	}};
	if(player.audio.readyState<1||!Number.isFinite(duration)||duration<=0) {unavailable();return;}
	gesture.rollingMode=true;
	gesture.rollingDuration=duration;
	try {
		const ctx=audioContext();
		gesture.voice=new ScratchVoice(ctx);
		player.setMessage('Preparing scratch audio...');
		const ready=ctx.state==='running'?Promise.resolve():
			awaitWithTimeout(ctx.resume(),5000,'Audio context unavailable');
		Promise.all([ready,loadRollingProvider()]).then(([,provider])=>{
			if(player.scratch!==gesture||!gesture.voice)return;
			if(ctx.state!=='running'||Math.abs(player.audio.duration-duration)>.25){unavailable();return;}
			gesture.rolling=provider.startRollingScratch(gesture.track,duration,gesture.position,window=>{
				if(player.scratch!==gesture||!gesture.voice)return;
				if(!Number.isFinite(player.audio.duration)||Math.abs(player.audio.duration-duration)>.25){unavailable();return;}
				// Keep exactly one currently usable window. Never clamp a
				// scratch gesture into PCM from a different time interval.
				gesture.rollingWindow=window;
				player.setMessage(gesture.position>=window.start&&gesture.position<=window.end?'':'Preparing scratch audio...');
			},unavailable);
			if(!gesture.rolling)unavailable();
		}).catch(unavailable);
	} catch {unavailable();}
}

export function beginScratch(player, event, pauseOthers) {
	if(player.scratch||event.isPrimary===false||event.button!==0||!player.track?.url||!Number.isFinite(player.duration)||player.duration<=0) return;
	event.preventDefault();
	player.transport?.manual?.(player);
	player.transport?.beforeScratch?.(player);
	const resume=!player.audio.paused&&!player.audio.ended,position=player.time,track=player.track;
	player.pause();
	pauseOthers(player);
	const gesture={pointer:event.pointerId,resume,position,track,angle:player.vinylAngle(event),last:performance.now(),rotation:0,buffer:null,voice:null,lease:null};
	player.scratch=gesture; player.el.classList.add(cls('is-scratching'));
	const doc=player.vinyl.ownerDocument,view=doc.defaultView||window;
	// Own fallback listeners only for this gesture. A release outside the
	// deck must not leave the audio paused if capture is denied/unavailable.
	gesture.events=new AbortController();
	const signal=gesture.events.signal;
	try {player.vinyl.setPointerCapture(event.pointerId);} catch {}
	gesture.captureFallback=!player.vinyl.hasPointerCapture?.(event.pointerId);
	if(gesture.captureFallback)view.addEventListener('pointermove',ev=>player.moveScratch(ev),{capture:true,passive:false,signal});
	const finish=ev=>{if(player.scratch===gesture&&ev.pointerId===gesture.pointer)player.finishScratch(true);};
	view.addEventListener('pointerup',finish,{capture:true,signal});
	view.addEventListener('pointercancel',finish,{capture:true,signal});
	view.addEventListener('blur',()=>{if(player.scratch===gesture)player.finishScratch(true);},{signal});
	doc.addEventListener('visibilitychange',()=>{
		// A hidden document is an interrupted gesture, not a new play action.
		if(doc.hidden&&player.scratch===gesture)player.finishScratch(false);
	},{signal});
	view.getComputedStyle(player.vinyl).animationPlayState;
	gesture.animation=player.vinyl.getAnimations?.().find(a=>a.animationName==='roxyplayer-spin');
	if(gesture.animation) gesture.animationTime=Number(gesture.animation.currentTime)||0;
	if(track.demo) return; // Silent illustrative recordings support native seek and jog only.
	if(player.duration>MAX_SCRATCH_SECONDS||!canAnalyzeDuration(player.duration)||(track.file&&track.file.size>MAX_INPUT)||
		track.legacyUnavailable||track.scratchUnavailable) {
		player.beginRollingScratch(gesture);return;
	}
	if(player.audio.readyState<1||!canAnalyzeDuration(player.audio.duration)||player.audio.duration>MAX_SCRATCH_SECONDS) {
		player.setMessage('Scratch audio unavailable. Vinyl seeking still works.'); return;
	}
	try {
		const ctx=audioContext();
		gesture.voice=new ScratchVoice(ctx);
		if(ctx.state==='running'&&player.attachScratch(gesture)) { player.setMessage(''); return; }
		player.setMessage('Preparing scratch audio...');
		// Resume in the trusted pointer event, but do not declare audible
		// scratching ready until both the context and decoded PCM are ready.
		// A blocked resume must leave the approved silent jog available.
		const ready=ctx.state==='running'?Promise.resolve():
			awaitWithTimeout(ctx.resume(),5000,'Audio context unavailable');
		player.visible=true;
		const task=hasScratch(track)?Promise.resolve():player.prepare(true);
		Promise.all([ready,task]).then(()=>{
			if(player.scratch!==gesture||!gesture.voice) return;
			if(ctx.state!=='running'||!player.attachScratch(gesture)) {
				// When legacy analysis declines a source, use the existing
				// experimental range provider within the same active gesture.
				// It has its own strict MP3, origin and resource admission.
				if(ctx.state==='running'&&(track.legacyUnavailable||track.scratchUnavailable)) {
					player.releaseScratchGesture(gesture);
					player.beginRollingScratch(gesture);
				} else {
					player.releaseScratchGesture(gesture);
					player.setMessage('Scratch audio unavailable. Vinyl seeking still works.');
				}
				return;
			}
			player.setMessage('');
		}).catch(()=>{if(player.scratch===gesture)player.setMessage('Scratch audio unavailable. Vinyl seeking still works.');});
	} catch { player.setMessage('Scratch audio unavailable in this browser. Vinyl seeking still works.'); }
}
export function moveScratch(player, event) {
	const g=player.scratch;
	if(!g||g.pointer!==event.pointerId||!Number.isFinite(player.duration)||player.duration<=0) return;
	event.preventDefault();
	const angle=player.vinylAngle(event),now=performance.now();
	if(angle===null||g.angle===null) {g.angle=angle;g.last=now;return;}
	let delta=angle-g.angle;
	if(delta>Math.PI)delta-=2*Math.PI;
	if(delta< -Math.PI)delta+=2*Math.PI;
	if(Math.abs(delta)<.002)return;
	const from=g.position,to=clamp(from+delta/(2*Math.PI)*DISC_PERIOD,0,player.duration),dt=(now-g.last)/1000;
	g.angle=angle;g.last=now;g.position=to;g.rotation+=delta*180/Math.PI;
	if(g.animation) {
		const period=DISC_PERIOD*1000;
		g.animationTime=((g.animationTime+delta/(2*Math.PI)*period)%period+period)%period;
		g.animation.currentTime=g.animationTime;
	} else player.vinyl.style.transform='rotate('+g.rotation+'deg)';
	if(g.buffer&&g.voice) {
		try {g.voice.play(g.buffer,from,to,dt,player.audio.muted?0:player.audio.volume);}
		catch {player.releaseScratchGesture(g);player.setMessage('Scratch audio unavailable. Vinyl seeking still works.');}
	} else if(g.rolling&&g.voice) {
		const w=g.rollingWindow;
		try {
			const covered=w&&Math.min(from,to)>=w.start&&Math.max(from,to)<=w.end;
			if(covered) {
				g.voice.play(w.buffer,from-w.start,to-w.start,dt,player.audio.muted?0:player.audio.volume);
				if(player.message?.textContent==='Preparing scratch audio...')player.setMessage('');
			}
			else g.voice.stop();
			// Refill in the direction of travel before reaching a window
			// boundary. At most one outstanding worker request.
			const nearEdge=w&&(to>from?(w.end-to<2&&w.end<g.rollingDuration-.25):(to-w.start<2&&w.start>.25));
			if(!covered||nearEdge) {
				if(g.rolling.request(to)&&!covered)player.setMessage('Preparing scratch audio...');
			}
		} catch {player.releaseScratchGesture(g);player.setMessage('Scratch audio unavailable. Vinyl seeking still works.');}
	}
	player.refreshTime();
}
export function releaseScratchGesture(player, g) {
	try {g.voice?.stop();} catch {}
	g.lease?.release();
	g.rolling?.release();
	g.rolling=null;g.rollingWindow=null;
	g.lease=null;g.buffer=null;g.voice=null;
}
export function finishScratch(player, resume) {
	const g=player.scratch;
	if(!g)return;
	player.scratch=null;g.events?.abort();player.releaseScratchGesture(g);player.el.classList.remove(cls('is-scratching'));
	if(player.message?.textContent==='Preparing scratch audio...')player.setMessage('');
	if(player.vinyl.hasPointerCapture?.(g.pointer))try{player.vinyl.releasePointerCapture(g.pointer);}catch{}
	if(player.track===g.track) {player.seek(g.position);if(resume&&g.resume)player.play();}
}

