/** Native audio, control, keyboard and lifetime-scoped event bindings.
 * Existing player behavior; the mounted Player remains the state owner.
 */
import { mediaErrorCode } from './engine-messages.js?ver=1.1.1';
import { clamp, forgetFile, waveformDurationMatches, DEFAULT_PLAYBACK_VOLUME, setMediaVolume } from './engine-media.js?ver=1.1.1';
import { knownDuration } from './engine-tracks.js?ver=1.1.1';

export function bind(player, scheme) {
	if (player.list && player.deferRowArtwork) {
		player.on(player.list,'focusin',event => {
			const row = event.target.closest('[data-djroxyplayer-index]');
			if (!row || !player.list.contains(row)) return;
			player.rowArtworkReady.add(row);
			player.updateRow(Number(row.dataset.djroxyplayerIndex));
		});
	}
	player.on(player.el,'click',event => {
		const button = event.target.closest('button[data-djroxyplayer-action]');
		if (!button || !player.el.contains(button) || button.disabled) return;
		const action = button.dataset.djroxyplayerAction;
		if (action === 'track') {
			const index = Number(button.dataset.djroxyplayerIndex);
			if (index === player.index) player.toggle();
			else { player.select(index); player.play(); }
		} else if (action === 'play') {
			if (event.isTrusted && player.audio.paused)player.unlockScratchAudio();
			player.toggle();
		}
		else if (action === 'popout') player.transport?.open(player);
		else if (action === 'back') player.seek(player.time-10,true);
		else if (action === 'forward') player.seek(player.time+10,true);
		else if (action === 'prev') player.move(-1);
		else if (action === 'next') player.move(1);
		else if (action === 'volume') {
			if (!player.deviceVolumeOnly && player.audio.volume === 0) {
				const restored = setMediaVolume(player.audio,DEFAULT_PLAYBACK_VOLUME);
				player.audio.muted = false;
				if (!restored) {
					if (player.deviceVolumeHint) player.deviceVolumeOnly = true;
					else player.setMessage('deviceVolume');
				}
			} else player.audio.muted = !player.audio.muted;
			player.updateVolume();
		} else if (action === 'repeat') {
			player.loop=!player.loop; player.toggleButton('repeat',player.loop);
		} else if (action === 'shuffle') {
			player.shuffle=!player.shuffle; player.toggleButton('shuffle',player.shuffle);
		}
	});
	player.on(player.seekInput,'input',()=>player.seek(player.duration*Number(player.seekInput.value)/1000,true));
	player.on(player.volumeInput,'input',()=>{
		if (player.deviceVolumeOnly) return;
		const requested = player.volumeInput.valueAsNumber;
		if (!Number.isFinite(requested)) return;
		if (setMediaVolume(player.audio,requested)) player.audio.muted = false;
		else if (player.deviceVolumeHint) player.deviceVolumeOnly = true;
		else player.setMessage('deviceVolume');
		player.updateVolume();
	});
	player.on(player.audio,'volumechange',()=>{if(!player.disposed)player.updateVolume();});
	const syncDuration=()=>{
		if(player.disposed||!player.track?.url||player.audio.readyState<1)return;
		const duration=knownDuration(player.audio.duration),track=player.track;
		const previous=track.duration;
		track.duration=duration;
		// A browser can refine duration after loading additional media.
		// Invalidate older legacy peaks/PCM only for a material change.
		if(!track.demo&&Number.isFinite(previous)&&previous>0&&!waveformDurationMatches(previous,duration)) {
			player.cancelAnalysis();
			forgetFile(track);
			track.legacyUnavailable=false;
			track.scratchUnavailable=false;
			if(track.savedWaveformDuration===null&&track.peaks) {
				track.peaks=null;
				player.setStatus('statusProgress');
				player.redraw();
			}
		}
		const gesture=player.scratch;
		if(gesture) {
			if(Number.isFinite(duration))gesture.position=clamp(gesture.position,0,duration);
			const scratchDuration=gesture.rollingMode?gesture.rollingDuration:gesture.buffer?.duration;
			if(!Number.isFinite(duration)||(Number.isFinite(scratchDuration)&&Math.abs(duration-scratchDuration)>.25)) {
				player.releaseScratchGesture(gesture);
				forgetFile(track);
				player.setMessage('scratchUnavailable');
			}
		}
		if(player.analysisTask&&!waveformDurationMatches(player.analysisDuration,duration))player.cancelAnalysis();
		if(track.savedWaveformDuration!==null&&!waveformDurationMatches(track.savedWaveformDuration,duration)) {
			track.savedWaveformDuration=null;
			track.peaks=null;
			track.waveformChecked=true;
			player.analysisComplete=false;
			player.setStatus('statusProgress');
			player.redraw();
		}
		player.updateRow(player.index);
		player.refreshTime();
		player.prepare();
		player.preloadScratch();
	};
	player.on(player.audio,'loadedmetadata',syncDuration);
	player.on(player.audio,'durationchange',syncDuration);
	player.on(player.audio,'timeupdate',()=>{player.refreshTime();player.preloadScratch();});
	player.on(player.audio,'seeked',()=>player.preloadScratch(true));
	player.on(player.el.ownerDocument,'visibilitychange',()=>{
		if (player.el.ownerDocument.hidden)player.cancelScratchPreload();
		else player.preloadScratch();
	});
	player.on(player.audio,'play',()=>{
		if(player.disposed||player.audio.paused)return;
		player.playing=true; player.refreshPlay(); player.startFrame();
	});
	player.on(player.audio,'playing',()=>{
		if(player.disposed||player.audio.paused||player.audio.readyState<2)return;
		player.playing=true; player.refreshPlay(); player.startFrame(); player.preloadScratch(); player.transport?.playing?.(player);
	});
	player.on(player.audio,'pause',()=>{
		// A queued pause event must not undo a subsequent play request.
		if(player.disposed||!player.audio.paused)return;
		player.playing=false; player.stopFrame(); player.refreshPlay();
	});
	player.on(player.audio,'ended',()=>player.ended());
	player.on(player.audio,'error',()=>{
		if(player.disposed||!player.audio.error)return;
		++player.playRevision;
		player.finishScratch(false);
		player.cancelScratchPreload();
		player.cancelAnalysis();
		player.playing=false; player.stopFrame(); player.refreshPlay();
		if (player.track?.url) player.setMessage(mediaErrorCode(player.audio.error));
		player.transport?.failed?.(player);
	});
	player.on(player.vinyl,'pointerdown',event=>player.beginScratch(event));
	player.on(player.vinyl,'pointermove',event=>{if(!player.scratch?.captureFallback)player.moveScratch(event);});
	for (const name of ['pointerup','pointercancel','lostpointercapture']) {
		player.on(player.vinyl,name,event=>{ if(player.scratch?.pointer===event.pointerId) player.finishScratch(true); });
	}
	player.on(player.vinyl,'keydown',event=>{
		if(event.key===' '||event.key==='Enter') {
			event.preventDefault();
			if(!event.repeat&&player.vinyl.getAttribute('aria-disabled')!=='true')player.toggle();
		} else if(['ArrowLeft','ArrowDown','ArrowRight','ArrowUp','Home','End','PageUp','PageDown'].includes(event.key)) {
			event.preventDefault();
			if(player.vinyl.getAttribute('aria-disabled')==='true')return;
			const step=event.shiftKey||event.key.startsWith('Page')?5:.25;
			player.seek(event.key==='Home'?0:event.key==='End'?player.duration:player.time+(['ArrowLeft','ArrowDown','PageDown'].includes(event.key)?-step:step),true);
		}
	});
	player.on(player.vinyl,'dragstart',event=>event.preventDefault());
	// Older implementations of MediaQueryList expose addListener only.
	const changeScheme=()=>{if(player.appearance.theme==='auto'&&!player.disposed)player.setAppearance(player.appearance,false);};
	if(typeof scheme.addEventListener==='function')player.on(scheme,'change',changeScheme);
	else if(typeof scheme.addListener==='function') {
		scheme.addListener(changeScheme);
		player.lifetime.signal.addEventListener('abort',()=>scheme.removeListener(changeScheme),{once:true});
	}
}

