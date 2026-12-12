/**
 * Independent same-origin named window. Transfer is acknowledged only after
 * actual native playback. No opener-owned blob URLs or global callable hooks.
 */
import { safeUrl, clamp, MAX_TRACKS } from './engine-media.js?ver=0.0.7';
import { $, icon } from './engine-view.js?ver=0.0.7';

const CHANNEL='roxyplayer-lite/v1';
const WINDOW_NAME='RoxyPlayerWindow';
const origin=location.origin;
const id=()=>crypto.randomUUID?.()||Array.from(crypto.getRandomValues(new Uint32Array(4)),x=>x.toString(16)).join('-');
const validId=value=>typeof value==='string'&&/^[a-z0-9-]{8,100}$/i.test(value);
const message=event=>event.origin===origin&&event.data?.channel===CHANNEL&&validId(event.data.id)?event.data:null;

function send(target,type,token,data={}) {
	if(!target||target.closed)return false;
	try {target.postMessage({channel:CHANNEL,type,id:token,...data},origin);return true;}
	catch{return false;}
}

/** Stable collection identity for focusing the same launcher without restarting. */
export function sourceKey(player) {
	const strings=[String(player.playlist),String(player.playlistId || 0),player.name,player.cover,...player.tracks.flatMap(track=>[
		track.src,track.file?.name||'',String(track.file?.size||0),String(track.file?.lastModified||0),
		track.titleOverride??'',track.artistOverride??'',track.customArtwork,
	])];
	let hash=2166136261;
	for(const value of strings) {
		for(let i=0;i<value.length;i++)hash=Math.imul(hash^value.charCodeAt(i),16777619);
		hash=Math.imul(hash^255,16777619);
	}
	return (hash>>>0).toString(16)+'-'+player.tracks.length;
}

export class Sender {
	constructor(players) {
		this.players=players;
		this.life=new AbortController();
		window.addEventListener('message',event=>this.receive(event),{signal:this.life.signal});
	}
	open(player) {
		if(!player.audio||!player.track?.url)return;
		const target=safeUrl(player.popupUrl);
		if(!target||new URL(target).origin!==origin||new URL(target).searchParams.get('roxyplayer_window')!=='1') {
			player.setMessage('Independent player address is unavailable.');return;
		}
		this.cancel(true);
		const features='popup=yes,width=460,height='+Math.min(player.playlist?930:670,Math.max(350,screen.availHeight-80))+',resizable=yes,scrollbars=yes,toolbar=no,menubar=no,location=no,status=no';
		let popup;
		try { popup=window.open('',WINDOW_NAME,features); } catch {}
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
		player.setMessage('Opening track in Roxy Player…');
		const tick=()=>{
			if(this.pending!==pending)return;
			if(popup.closed||player.disposed||player.track!==pending.track) {this.cancel(true);return;}
			if(Date.now()-pending.started>(pending.blocked?300000:15000)) {
				this.cancel(true);
				player.setMessage('The pop-out did not confirm the transfer. Your original audio is unaffected.');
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
		send(this.popup,type,pending.id,{time:player.time,playing:player.playing,at:Date.now()});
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
				if(m.key===player.key&&!player.playing&&!(this.last?.player===player&&this.last.track!==player.track)) {
					this.last={id:m.id,player,track:player.track};
					send(this.popup,'focus',m.id,{appearance:player.appearance,display:{showName:player.showName,showCover:player.showCover}});
					this.cancel(false);
					player.setMessage('Opened in Roxy Player. Audio is controlled in the independent window.');
					return;
				}
				p.phase='transfer';
				send(this.popup,'transfer',p.id,{state:player.snapshot()});
			} else if(m.type==='received'&&p.phase==='transfer') {
				p.phase='received';
				this.position(p,'activate');
				if(!player.playing) {
					this.last={id:p.id,player,track:p.track};
					this.cancel(false);
					player.setMessage('Opened in Roxy Player. Audio is controlled in the independent window.');
				}
			} else if(m.type==='blocked'&&p.phase==='received'&&!p.blocked) {
				p.blocked=true;p.started=Date.now();
				this.position(p,'position');
				player.setMessage('Automatic playback was blocked. Press Play in the pop-out to continue; this player stays active until then.');
			} else if(m.type==='playing'&&p.phase==='received') {
				this.last={id:p.id,player,track:p.track};
				this.cancel(false);
				this.players.forEach(item=>item.pause());
				player.setMessage('Opened in Roxy Player. Audio is controlled in the independent window.');
			} else if(m.type==='error') {
				this.cancel(true);
				player.setMessage('Could not transfer the audio. Your original player is still available.');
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
	appearance(player) {
		const token=this.last?.player===player?this.last.id:this.pending?.player===player?this.pending.id:null;
		if(token)send(this.popup,'appearance',token,{appearance:player.appearance,display:{showName:player.showName,showCover:player.showCover}});
	}
	dispose() {
		// Do not pause or close a successfully transferred independent player.
		this.cancel(false);
		this.life.abort();
	}
}

function validState(state) {
	if(!state||typeof state!=='object'||!Array.isArray(state.tracks)||state.tracks.length<1||state.tracks.length>MAX_TRACKS||
		!Number.isInteger(state.index)||state.index<0||state.index>=state.tracks.length||
		typeof state.key!=='string'||state.key.length>100||!Number.isFinite(state.time)||state.time<0||
		typeof state.playing!=='boolean'||!Number.isFinite(state.volume)||state.volume<0||state.volume>1)return false;
	return state.tracks.every(track=>track&&typeof track==='object'&&(
		track.file instanceof File||typeof track.src==='string'&&(track.src===''||safeUrl(track.src))
	));
}

export class Receiver {
	constructor(root,mount,localTrack) {
		this.root=root;this.mount=mount;this.localTrack=localTrack;
		this.life=new AbortController();
		const signal=this.life.signal;
		window.addEventListener('message',event=>this.receive(event),{signal});
		const load=$('[data-roxyplayer-load]',root),files=$('[data-roxyplayer-files]',root);
		load.innerHTML=icon('upload',14)+' Load audio';
		load.addEventListener('click',()=>files.click(),{signal});
		files.addEventListener('change',()=>{
			const selected=Array.from(files.files).slice(0,MAX_TRACKS);
			if(!selected.length)return;
			this.pending=null;this.active=null;
			this.player=this.mount({
				tracks:selected.map(localTrack),playlist:selected.length>1,name:'Local playlist',
				appearance:this.player?.appearance,volume:this.player?.audio?.volume,
			},this);
			files.value='';
		},{signal});
	}
	receive(event) {
		const m=message(event);
		if(!m||!window.opener||event.source!==window.opener)return;
		if(m.type==='hello') {
			this.challenge=m.id;
			send(event.source,'ready',m.id,{key:this.player?.key||''});
			return;
		}
		if(m.id!==this.challenge&&m.id!==this.active)return;
		if(m.type==='focus'&&m.id===this.challenge&&this.player) {
			this.active=m.id;this.pending=null;
			this.player.setAppearance(m.appearance,false);
			this.player.setPlaylistDisplay(m.display,false);
		} else if(m.type==='transfer'&&m.id===this.challenge) {
			if(!validState(m.state)) {send(event.source,'error',m.id);return;}
			try {
				this.pending=null;
				this.active=m.id;
				this.player=this.mount(m.state,this);
				const player=this.player;
				if(!player.track?.url) {send(event.source,'error',m.id);return;}
				const pending={id:m.id,player,state:m.state,received:false,activated:false,manual:false};
				this.pending=pending;
				const ready=()=>{
					if(this.pending!==pending||player.disposed||pending.received)return;
					pending.received=true;
					player.seek(m.state.time);
					send(window.opener,'received',m.id);
				};
				if(player.audio.readyState>=1)ready();
				else player.audio.addEventListener('loadedmetadata',ready,{once:true,signal:player.lifetime.signal});
			} catch {send(event.source,'error',m.id);}
		} else if((m.type==='activate'||m.type==='position')&&this.pending?.id===m.id) {
			const p=this.pending;
			if(p.manual||!p.received||p.player.playing||!Number.isFinite(m.time)||!Number.isFinite(m.at)||typeof m.playing!=='boolean')return;
			p.position={time:m.time,playing:m.playing,at:m.at};
			if(m.type==='activate'&&!p.activated) {
				p.activated=true;
				p.player.seek(this.latest(p));
				if(m.playing)p.player.play({handover:true});
				else this.pending=null;
			}
		} else if(m.type==='appearance'&&m.id===this.active) {
			this.player?.setAppearance(m.appearance,false);
			this.player?.setPlaylistDisplay(m.display,false);
		} else if(m.type==='pause'&&m.id===this.active) {
			this.pending=null;this.player?.pause();
		} else if(m.type==='cancel'&&this.pending?.id===m.id) {
			this.pending=null;this.player?.pause();
		}
	}
	latest(p) {
		const position=p.position;
		if(!position)return p.state.time;
		return Math.max(0,position.time+(position.playing?clamp((Date.now()-position.at)/1000,0,2):0));
	}
	beforePlay(player) {
		if(this.pending?.player===player) {
			const p=this.pending;
			player.seek(this.latest(p));
			p.manual=true;
		}
	}
	manual(player) {
		if(this.pending?.player===player)this.pending.manual=true;
	}
	trackChanged(player) {
		if(this.pending?.player===player)this.pending=null;
	}
	blocked(player) {
		const p=this.pending;
		if(!p||p.player!==player)return false;
		player.setMessage('Press Play to continue here. The original player will keep playing until then.');
		send(window.opener,'blocked',p.id);
		return true;
	}
	playing(player) {
		if(player!==this.player||!this.active)return;
		this.pending=null;
		player.setMessage('');
		send(window.opener,'playing',this.active);
	}
	failed(player) {
		if(player!==this.player||!this.pending)return;
		send(window.opener,'error',this.pending.id);
		this.pending=null;
	}
	dispose(){this.life.abort();this.pending=null;}
}
