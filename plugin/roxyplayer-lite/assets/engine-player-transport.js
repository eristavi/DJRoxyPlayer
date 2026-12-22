/** Native audio transport, playlist navigation and animation-frame lifetime.
 * Existing player behavior; the mounted Player remains the state owner.
 */
import { playbackErrorCode } from './engine-messages.js?ver=1.0.10';
import { clamp } from './engine-media.js?ver=1.0.10';

export function startFrame(player) {
	if(player.frame) return;
	const tick=()=>{
		player.frame=0;
		if(!player.playing||player.disposed) return;
		player.refreshTime();
		player.frame=requestAnimationFrame(tick);
	};
	player.frame=requestAnimationFrame(tick);
}
export function stopFrame(player) {
	if(player.frame) cancelAnimationFrame(player.frame);
	player.frame=0;
}

export function seek(player, position,manual=false) {
	if (!player.audio || !Number.isFinite(player.duration) || !Number.isFinite(position)) return;
	if(player.scratch) player.finishScratch(false);
	if(manual) player.transport?.manual?.(player);
	try { player.audio.currentTime=clamp(position,0,player.duration); } catch {}
	player.refreshTime();
}

export async function play(player, {handover=false} = {}, pauseOthers) {
	if(player.disposed||!player.audio||!player.track?.url) return false;
	if(player.scratch) player.finishScratch(false);
	pauseOthers(player);
	if(!handover) player.transport?.beforePlay?.(player);
	player.visible=true;
	const track=player.track,revision=++player.playRevision;
	try {
		const playback=player.audio.play();
		// Start native playback first. Optional analysis may fail independently.
		try { player.prepare(); } catch {}
		await playback;
		return player.track===track&&!player.disposed&&revision===player.playRevision&&!player.audio.paused;
	} catch(error) {
		if(player.disposed||player.track!==track||revision!==player.playRevision||error?.name==='AbortError') return false;
		player.playing=false; player.refreshPlay();
		if(error?.name==='NotAllowedError'&&player.transport?.blocked?.(player)) return false;
		player.setMessage(playbackErrorCode(error));
		return false;
	}
}

export function pause(player) {
	++player.playRevision;
	if(player.scratch) player.finishScratch(false);
	player.audio?.pause();
	player.playing=false;
	player.stopFrame();
	player.refreshPlay();
}
export function toggle(player) {
	// Native play() changes paused before its promise or playing event.
	// The next click must be able to cancel buffering/starting playback.
	if(player.playing||(player.audio&&!player.audio.paused)){player.transport?.manual?.(player);player.pause();}
	else player.play();
}

export function select(player, index) {
	if(!Number.isInteger(index)||index<0||index>=player.tracks.length||index===player.index||!player.tracks[index].url) return;
	player.transport?.trackChanged?.(player);
	const old=player.index;
	player.pause();
	player.index=index;
	player.renderTrack();
	player.updateRow(old);
}
/** Skip missing references, retaining the centrally managed list and order. */
export function nextIndex(player, direction, wrap = true) {
	if (player.tracks.length < 2) return -1;
	if (player.shuffle && direction > 0) {
		let count = 0;
		for (let i=0;i<player.tracks.length;i++) if (i!==player.index && player.tracks[i].url) count++;
		if (!count) return -1;
		let choice = Math.floor(Math.random()*count);
		for (let i=0;i<player.tracks.length;i++) {
			if (i!==player.index && player.tracks[i].url && choice--===0) return i;
		}
		return -1;
	}
	const step = direction < 0 ? -1 : 1;
	for (let n = 1; n < player.tracks.length; n++) {
		const candidate = player.index + n*step;
		if (!wrap && (candidate < 0 || candidate >= player.tracks.length)) return -1;
		const index = (candidate + player.tracks.length) % player.tracks.length;
		if (player.tracks[index].url) return index;
	}
	return -1;
}
export function move(player, direction) {
	const index = player.nextIndex(direction);
	if (index < 0) return;
	const was = !!player.audio&&!player.audio.paused&&!player.audio.ended;
	player.select(index);
	if (was) player.play();
}
export function ended(player) {
	if(player.disposed) return;
	player.playing=false; player.stopFrame();
	if(player.loop) { player.seek(0); player.play(); return; }
	const index = player.playlist ? player.nextIndex(1,false) : -1;
	if (index >= 0) { player.select(index); player.play(); }
	else player.refreshPlay();
}

