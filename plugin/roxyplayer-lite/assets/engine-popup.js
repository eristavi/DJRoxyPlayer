/**
 * Independent same-origin named window. Transfer is acknowledged only after
 * actual native playback. No opener-owned blob URLs or global callable hooks.
 */
import { safeUrl, clamp, MAX_TRACKS, N, normalizeWaveformRef } from './engine-media.js?ver=0.0.28';
import { MAX_METADATA_LENGTH } from './contract.js?ver=0.0.28';

const CHANNEL='roxyplayer-lite/v1';
const WINDOW_NAME='RoxyPlayerWindow';
const origin=location.origin;
const id=()=>crypto.randomUUID?.()||Array.from(crypto.getRandomValues(new Uint32Array(4)),x=>x.toString(16)).join('-');
const validId=value=>typeof value==='string'&&/^[a-z0-9-]{8,100}$/i.test(value);
const message=event=>event.origin===origin&&event.data?.channel===CHANNEL&&validId(event.data.id)?event.data:null;
// Native paused/ended reflects a requested play even before its playing event.
const playbackIntent=player=>player.audio?!player.audio.paused&&!player.audio.ended:!!player.playing;

function send(target,type,token,data={}) {
	if(!target||target.closed)return false;
	try {target.postMessage({channel:CHANNEL,type,id:token,...data},origin);return true;}
	catch{return false;}
}

/** Stable collection identity for focusing the same launcher without restarting. */
export function sourceKey(player) {
	// Typed serialization distinguishes an explicit empty override from automatic.
	// Two independent 32-bit lanes reduce accidental identity collisions.
	const values=[!!player.playlist,player.playlistId || 0,player.name,player.cover,...player.tracks.flatMap(track=>[
		track.src,track.file?.name||'',track.file?.size||0,track.file?.lastModified||0,
		track.titleOverride,track.artistOverride,track.customArtwork,track.embeddedArtwork,
	])];
	let a=2166136261,b=0x9e3779b9;
	for(const value of values) {
		const encoded=JSON.stringify(value ?? null);
		for(let i=0;i<encoded.length;i++) {
			const c=encoded.charCodeAt(i);
			a=Math.imul(a^c,16777619);
			b=Math.imul(b^c,0x85ebca6b);
		}
		a=Math.imul(a^255,16777619);
		b=Math.imul(b^255,0x85ebca6b);
	}
	return (a>>>0).toString(16)+'-'+(b>>>0).toString(16)+'-'+player.tracks.length;
}

export class Sender {
	constructor(players) {
		this.players=players;
		this.life=new AbortController();
		window.addEventListener('message',event=>this.receive(event),{signal:this.life.signal});
	}
	open(player) {
		if((!player.audio&&!player.launchOnly)||!player.track?.url||player.disposed)return;
		const target=safeUrl(player.popupUrl);
		if(!target||new URL(target).origin!==origin||new URL(target).searchParams.get('roxyplayer_window')!=='1') {
			player.setMessage('Independent player address is unavailable.');return;
		}
		this.cancel(true);
		const features='popup=yes,width=460,height='+Math.min(player.playlist?930:670,Math.max(350,screen.availHeight-80))+',resizable=yes,scrollbars=yes,toolbar=no,menubar=no,location=no,status=no';
		let popup;
		const path=new URL(target).pathname;
		const name=WINDOW_NAME+(path==='/'?'':':'+encodeURIComponent(path));
		try { popup=window.open('',name,features); } catch {}
		if(!popup) { player.setMessage('Your browser blocked the pop-out. Allow pop-ups and try again.');return; }
		try {
			const existing=popup.location.href;
			if(existing==='about:blank'||existing==='')popup.location.replace(target);
			else {
				const current=new URL(existing);
				const expected=new URL(target);
				if(current.origin!==origin||current.pathname!==expected.pathname||current.searchParams.get('roxyplayer_window')!=='1')throw new Error('Unexpected window');
				// A user-initiated same-origin named window can be adopted by a
				// new launcher. The receiver still verifies the actual opener.
				if(popup.opener!==window)popup.opener=window;
			}
			popup.focus();
		} catch {
			player.setMessage('Could not access the RoxyPlayer window. Close it and try again.');return;
		}
		this.popup=popup;
		const pending={id:id(),player,track:player.track,started:Date.now(),phase:'hello'};
		this.pending=pending;
		player.setMessage(player.launchOnly?'Opening the independent player…':'Opening track in Roxy Player…');
		const tick=()=>{
			if(this.pending!==pending)return;
			if(popup.closed||player.disposed||player.track!==pending.track) {
				this.cancel(true);
				if(popup.closed&&!player.disposed)player.setMessage('The independent window was closed. Open it again to listen.');
				return;
			}
			if(Date.now()-pending.started>(pending.blocked?300000:15000)) {
				this.cancel(true);
				player.setMessage(player.launchOnly?'The independent player did not confirm playback. Open it again or press Play in the window.':'The pop-out did not confirm the transfer. Your original audio is unaffected.');
				return;
			}
			if(pending.phase==='hello')send(popup,'hello',pending.id);
			else if(pending.phase==='received')this.position(pending,'position');
		};
		this.timer=setInterval(tick,250);
		tick();
	}
	position(pending,type) {
		const player=pending.player;
		send(this.popup,type,pending.id,{time:player.time,playing:player.launchOnly||playbackIntent(player),at:Date.now()});
	}
	cancel(notify) {
		clearInterval(this.timer);
		this.timer=null;
		const pending=this.pending;
		this.pending=null;
		if(pending&&notify)send(this.popup,'cancel',pending.id);
	}
	receive(event) {
		const m=message(event);
		if(!m||event.source!==this.popup)return;
		const p=this.pending;
		if(p&&m.id===p.id) {
			const player=p.player;
			if(player.disposed||player.track!==p.track) {this.cancel(true);return;}
			if(m.type==='ready'&&p.phase==='hello') {
				if(m.key===player.key&&!playbackIntent(player)&&!(this.last?.player===player&&this.last.track!==player.track)) {
					p.phase='focus';
					send(this.popup,'focus',m.id,{key:player.key,appearance:player.appearance,display:{showName:player.showName,showCover:player.showCover}});
					return;
				}
				p.phase='transfer';
				send(this.popup,'transfer',p.id,{state:player.snapshot()});
			} else if(m.type==='focused'&&p.phase==='focus') {
				this.last={id:p.id,player,track:p.track};
				this.cancel(false);
				player.setMessage('Opened in Roxy Player. Audio is controlled in the independent window.');
			} else if(m.type==='received'&&p.phase==='transfer') {
				p.phase='received';
				this.position(p,'activate');
				if(!playbackIntent(player)&&!player.launchOnly) {
					this.last={id:p.id,player,track:p.track};
					this.cancel(false);
					player.setMessage('Opened in Roxy Player. Audio is controlled in the independent window.');
				}
			} else if(m.type==='blocked'&&p.phase==='received'&&!p.blocked) {
				p.blocked=true;p.started=Date.now();
				this.position(p,'position');
				player.setMessage(player.launchOnly?'Automatic playback was blocked. Press Play in the independent window.':'Automatic playback was blocked. Press Play in the pop-out to continue; this player stays active until then.');
			} else if(m.type==='playing'&&p.phase==='received') {
				this.last={id:p.id,player,track:p.track};
				this.cancel(false);
				this.players.forEach(item=>item.pause());
				player.setMessage('Opened in Roxy Player. Audio is controlled in the independent window.');
			} else if(m.type==='error') {
				this.cancel(true);
				player.setMessage(player.launchOnly?'Could not open this audio in the independent window. Check the source and try again.':'Could not transfer the audio. Your original player is still available.');
			}
		} else if(m.type==='playing'&&this.last?.id===m.id&&!this.pending) {
			this.players.forEach(item=>item.pause());
		}
	}
	beforePlay(player) {
		// Starting an embedded player again explicitly takes playback control.
		if(this.pending)this.cancel(true);
		if(this.last)send(this.popup,'pause',this.last.id);
	}
	manual(player) {
		if(this.pending?.player===player)this.cancel(true);
	}
	beforeScratch(player) {this.beforePlay(player);}
	trackChanged(player) {
		if(this.pending?.player===player)this.cancel(true);
		// Retain the acknowledged token so a subsequent embedded play can
		// pause the independent window even after the local source changed.
	}
	/** Release a disposed editor/launcher without losing the acknowledged pause token. */
	release(player) {
		this.trackChanged(player);
		if(this.last?.player===player) {
			const studio=player.studioPreview?{studioPreview:true,disposed:true,appearance:player.appearance,showName:player.showName,showCover:player.showCover}:null;
			this.last={id:this.last.id,player:studio,track:null};
		}
	}
	appearance(player) {
		const token=this.last?.player===player?this.last.id:this.pending?.player===player?this.pending.id:null;
		if(token)send(this.popup,'appearance',token,{appearance:player.appearance,display:{showName:player.showName,showCover:player.showCover}});
	}
	dispose() {
		// Do not pause or close a successfully transferred independent player.
		this.cancel(false);
		this.life.abort();
		this.last=null;this.popup=null;
	}
}

/** Reject malformed snapshots before allocating players or object URLs. */
function validState(state) {
	const bounded=(v,max)=>typeof v==='string'&&v.length<=max;
	const optionalText=v=>v===null||bounded(v,MAX_METADATA_LENGTH);
	const url=v=>typeof v==='string'&&(v===''||!!safeUrl(v));
	if(!state||typeof state!=='object'||!Array.isArray(state.tracks)||state.tracks.length<1||state.tracks.length>MAX_TRACKS||
		!Number.isInteger(state.index)||state.index<0||state.index>=state.tracks.length||
		!bounded(state.key,100)||!Number.isFinite(state.time)||state.time<0||
		typeof state.playlist!=='boolean'||!Number.isSafeInteger(state.playlistId)||state.playlistId<0||
		!bounded(state.name,MAX_METADATA_LENGTH)||!url(state.cover)||
		typeof state.playing!=='boolean'||(state.launchOnly!==undefined&&typeof state.launchOnly!=='boolean')||
		!Number.isFinite(state.volume)||state.volume<0||state.volume>1)return false;
	return state.tracks.every(track=>track&&typeof track==='object'&&
		(track.file===null||track.file instanceof File)&&url(track.src)&&
		['media','url','local'].includes(track.source)&&
		optionalText(track.titleOverride)&&optionalText(track.artistOverride)&&
		bounded(track.autoTitle,MAX_METADATA_LENGTH)&&bounded(track.autoArtist,MAX_METADATA_LENGTH)&&bounded(track.fallbackTitle,MAX_METADATA_LENGTH)&&
		bounded(track.format,12)&&url(track.customArtwork)&&url(track.embeddedArtwork)&&
		(track.duration===null||Number.isFinite(track.duration)&&track.duration>=0)&&
		(track.waveformRef===undefined||track.waveformRef===null||!!normalizeWaveformRef(track.waveformRef))&&
		(track.peaks===null||Array.isArray(track.peaks)&&track.peaks.length===N&&track.peaks.every(v=>Number.isFinite(v)&&v>=0&&v<=1))
	)&&!!(state.tracks[state.index].file||state.tracks[state.index].src);
}

export class Receiver {
	constructor(mount) {
		this.mount=mount;
		this.life=new AbortController();
		const signal=this.life.signal;
		window.addEventListener('message',event=>this.receive(event),{signal});
	}
	receive(event) {
		const m=message(event);
		if(!m||!window.opener||event.source!==window.opener)return;
		if(m.type==='hello') {
			if(m.id===this.active&&event.source===this.activeSource)return;
			this.challenge=m.id;
			this.challengeSource=event.source;
			this.challengeAt=Date.now();
			send(event.source,'ready',m.id,{key:this.player?.key||''});
			return;
		}
		const challenged=m.id===this.challenge&&event.source===this.challengeSource&&Date.now()-this.challengeAt<=15000;
		const active=m.id===this.active&&event.source===this.activeSource;
		if(!challenged&&!active)return;
		if(m.type==='focus'&&challenged) {
			this.challenge=null;this.challengeSource=null;
			if(!this.player||m.key!==this.player.key) {send(event.source,'error',m.id);return;}
			this.active=m.id;this.activeSource=event.source;this.pending=null;
			this.player.setAppearance(m.appearance,false);
			this.player.setPlaylistDisplay(m.display,false);
			send(event.source,'focused',m.id);
		} else if(m.type==='transfer'&&challenged) {
			this.challenge=null;this.challengeSource=null;
			if(!validState(m.state)) {send(event.source,'error',m.id);return;}
			try {
				this.pending=null;
				this.active=m.id;this.activeSource=event.source;
				this.player=this.mount(m.state,this);
				const player=this.player;
				if(!player.track?.url) {send(event.source,'error',m.id);return;}
				const pending={id:m.id,source:event.source,player,state:m.state,received:false,activated:false,manual:false};
				this.pending=pending;
				const ready=()=>{
					if(this.pending!==pending||player.disposed||pending.received)return;
					pending.received=true;
					// A listener may already have used the receiver controls
					// while metadata was loading. Do not overwrite that intent.
					if(!pending.manual||pending.seekOnReady)player.seek(this.latest(pending));
					pending.seekOnReady=false;
					send(pending.source,'received',m.id);
				};
				if(player.audio.readyState>=1)ready();
				else player.audio.addEventListener('loadedmetadata',ready,{once:true,signal:player.lifetime.signal});
			} catch {send(event.source,'error',m.id);}
		} else if((m.type==='activate'||m.type==='position')&&active&&this.pending?.id===m.id) {
			const p=this.pending;
			if(p.manual||!p.received||p.player.playing||!Number.isFinite(m.time)||m.time<0||!Number.isFinite(m.at)||typeof m.playing!=='boolean')return;
			p.position={time:m.time,playing:m.playing,at:m.at};
			if(m.type==='activate'&&!p.activated) {
				p.activated=true;
				p.player.seek(this.latest(p));
				if(m.playing)p.player.play({handover:true});
				else this.pending=null;
			}
		} else if(m.type==='appearance'&&active) {
			this.player?.setAppearance(m.appearance,false);
			this.player?.setPlaylistDisplay(m.display,false);
		} else if(m.type==='pause'&&active) {
			this.pending=null;this.player?.pause();
		} else if(m.type==='cancel'&&active&&this.pending?.id===m.id) {
			this.pending=null;this.player?.pause();
		}
	}
	latest(p) {
		const position=p.position;
		if(p.state.launchOnly)return 0;
		if(!position)return p.state.time;
		return Math.max(0,position.time+(position.playing?clamp((Date.now()-position.at)/1000,0,2):0));
	}
	beforePlay(player) {
		if(this.pending?.player===player) {
			const p=this.pending;
			// First manual Play after autoplay rejection follows the most
			// recent sender position; a prior manual seek/jog wins thereafter.
			if(!p.manual) {
				if(Number.isFinite(player.duration)&&player.duration>0)player.seek(this.latest(p));
				else p.seekOnReady=true;
			}
			p.manual=true;
		}
	}
	manual(player) {
		if(this.pending?.player===player) {
			this.pending.manual=true;
			this.pending.seekOnReady=false;
		}
	}
	trackChanged(player) {
		if(this.pending?.player===player)this.pending=null;
	}
	blocked(player) {
		const p=this.pending;
		if(!p||p.player!==player)return false;
		player.setMessage(p.state.launchOnly?'Press Play to start listening here.':'Press Play to continue here. The original player will keep playing until then.');
		send(p.source,'blocked',p.id);
		return true;
	}
	playing(player) {
		if(player!==this.player||!this.active||player.disposed||player.audio?.paused)return;
		this.pending=null;
		player.setMessage('');
		send(this.activeSource,'playing',this.active);
	}
	failed(player) {
		if(player!==this.player||!this.pending)return;
		send(this.pending.source,'error',this.pending.id);
		this.pending=null;
	}
	dispose(){this.life.abort();this.pending=null;this.activeSource=null;this.challengeSource=null;}
}
