/**
 * Shared DJRoxy Player Lite player. Baseline 01 control geometry, transport,
 * waveform and vinyl behavior are preserved. No global mutable API.
 */
import { t } from './engine-messages.js?ver=1.1.1';
import { MAX_TRACKS, clamp, safeUrl, releaseAnalysis, DEFAULT_PLAYBACK_VOLUME, setMediaVolume, usesDeviceMediaVolume } from './engine-media.js?ver=1.1.1';
import { $, markup, appearance, paintAppearance, cls, sel } from './engine-view.js?ver=1.1.1';
import { Sender, Receiver, sourceKey } from './engine-popup.js?ver=1.1.1';
import { Launcher } from './engine-launcher-controller.js?ver=1.1.1';
import { clean, normalizeTrack, releaseTrack, transferTrack } from './engine-tracks.js?ver=1.1.1';
import * as events from './engine-player-events.js?ver=1.1.1';
import * as render from './engine-player-render.js?ver=1.1.1';
import * as transport from './engine-player-transport.js?ver=1.1.1';
import * as analysis from './engine-player-analysis.js?ver=1.1.1';
import * as scratch from './engine-player-scratch.js?ver=1.1.1';
export { localTrack } from './engine-tracks.js?ver=1.1.1';
export { probeLauncherMetadata } from './engine-launcher-controller.js?ver=1.1.1';

const players = new Set();
const pauseOthers = current => players.forEach(player => { if (player !== current) player.pause(); });
const mounted = new WeakMap();
const launchers = new Set();
const launcherMounted = new WeakMap();
const scheme = matchMedia('(prefers-color-scheme: dark)');
let sequence = 0;
class Player {
	constructor(root, config, options = {}) {
		this.root = root;
		this.el = $('[data-djroxyplayer-deck]',root);
		this.popup = !!options.popup;
		this.studioPreview = !!options.studioPreview;
		this.windowPreview = !!options.windowPreview;
		this.transport = options.transport;
		this.onMetadata = typeof options.onMetadata === 'function' ? options.onMetadata : null;
		this.id = 'djroxyplayer-deck-' + (++sequence) + '-' + Math.random().toString(36).slice(2,10);
		this.lifetime = new AbortController();
		this.tracks = (Array.isArray(config.tracks) ? config.tracks : []).slice(0,MAX_TRACKS).map(normalizeTrack);
		this.trackIndices = new Map(this.tracks.map((track,index)=>[track,index]));
		this.playlist = !!config.playlist;
		this.name = clean(config.name);
		this.cover = safeUrl(config.cover);
		this.showName = config.showName !== false;
		this.showCover = config.showCover === true;
		this.playlistId = Number.isSafeInteger(config.playlistId) && config.playlistId > 0 ? config.playlistId : 0;
		this.popupUrl = safeUrl(config.popupUrl);
		this.appearance = appearance(config.appearance);
		this.index = Number.isInteger(config.index) ? clamp(config.index,0,Math.max(0,this.tracks.length-1)) : 0;
		if (this.playlist && !this.tracks[this.index]?.url) {
			const first = this.tracks.findIndex(track => !!track.url);
			if (first >= 0) this.index = first;
		}
		this.loop = !!config.loop;
		this.shuffle = !!config.shuffle;
		this.playing = false;
		this.statusCode = 'statusUnavailable';
		this.messageCode = '';
		this.playRevision = 0;
		this.disposed = false;
		this.scratch = null;
		this.coverCache = new Map();
		this.coverBytes = 0;
		this.key = sourceKey(this);
		this.el.classList.toggle(cls('playlist'),this.playlist);
		this.el.classList.toggle(cls('popup-player'),this.popup);
		if (!this.tracks.length) {
			this.el.replaceChildren();
			const message = document.createElement('p');
			message.className = cls('waiting');
			message.setAttribute('role','status');
			message.textContent = this.playlist ? t('playlistUnavailable') : t('audioUnavailable');
			this.el.append(message);
			paintAppearance(root,this.el,this.appearance,scheme,this.popup);
			this.updateWindowCaption();
			return;
		}
		const popoutDeck = this.popup || this.windowPreview;
		const view = this.el.ownerDocument.defaultView || window;
		this.el.innerHTML = markup(this.id,this.playlist,popoutDeck);
		this.audio = $('audio',this.el);
		const volume = Number.isFinite(config.volume) ? clamp(config.volume,0,1) : DEFAULT_PLAYBACK_VOLUME;
		// Probe a distinct value if the transfer already matches native volume.
		// There is no source attached while the probe and initialization run.
		const platformUsesDeviceVolume = popoutDeck && usesDeviceMediaVolume(view.navigator);
		const needsProbe = popoutDeck && !platformUsesDeviceVolume && this.audio.volume === volume;
		const probeVolume = volume === DEFAULT_PLAYBACK_VOLUME ? 1 : DEFAULT_PLAYBACK_VOLUME;
		const volumeWritable = !needsProbe || setMediaVolume(this.audio,probeVolume);
		const volumeApplied = !platformUsesDeviceVolume && setMediaVolume(this.audio,volume);
		this.deviceVolumeOnly = popoutDeck && (!volumeWritable || !volumeApplied);
		this.audio.muted = !!config.muted;
		this.wave = $(sel('wave-svg'),this.el);
		this.vinyl = $(sel('art'),this.el);
		this.seekInput = $(sel('seek'),this.el);
		this.status = $(sel('status'),this.el);
		this.message = $(sel('live-message'),this.el);
		this.elapsed = $(sel('elapsed'),this.el);
		this.total = $(sel('duration'),this.el);
		this.playhead = $(sel('playhead'),this.el);
		this.title = $(sel('track-title'),this.el);
		this.artist = $(sel('track-artist'),this.el);
		this.coverHolder = $(sel('art-cover'),this.el);
		this.coverHolder.classList.add(cls('art-local'));
		this.playButton = $('[data-djroxyplayer-action="play"]',this.el);
		this.volumeInput = $(sel('volume'),this.el);
		this.deviceVolumeHint = $(sel('device-volume-hint'),this.el);
		this.list = $(sel('track-list'),this.el);
		this.deferRowArtwork = 'IntersectionObserver' in view;
		this.visible = this.popup || !this.deferRowArtwork;
		this.bind();
		this.renderList();
		this.setAppearance(this.appearance,false);
		this.toggleButton('repeat',this.loop);
		this.toggleButton('shuffle',this.shuffle);
		this.updateVolume();
		this.renderTrack();
		if ('IntersectionObserver' in view) {
			this.observer = new view.IntersectionObserver(entries => {
				if (this.disposed) return;
				for (const entry of entries) {
					if (entry.target === this.el) {
						this.visible = entry.isIntersecting;
						if (this.visible) {
							this.audio.preload='metadata';
							if(this.audio.readyState===0&&this.audio.paused&&this.audio.networkState!==this.audio.NETWORK_LOADING&&this.track?.url)this.audio.load();
							this.prepare();
							this.preloadScratch();
						} else if (!this.scratch) {
							this.cancelScratchPreload();
							if (!this.playing && this.analysisTask)this.cancelAnalysis();
						}
					} else if (entry.isIntersecting) {
						const index = Number(entry.target.dataset.djroxyplayerIndex);
						const track = this.tracks[index];
						if (track) {
							this.rowArtworkReady.add(entry.target);
							this.updateRow(index);
							this.readMetadata(track);
						}
						this.observer?.unobserve(entry.target);
					}
				}
			}, { rootMargin: '80px' });
			this.observer.observe(this.el);
			for (const row of this.rows || []) this.observer.observe(row);
		}
	}

	get track() { return this.tracks[this.index]; }
	get duration() { return this.track?.duration ?? NaN; }
	get time() { return this.scratch ? this.scratch.position : this.audio?.currentTime || 0; }

	on(target, name, fn, options = {}) {
		target.addEventListener(name,fn,{...options,signal:this.lifetime.signal});
	}

	// The façade retains the existing Player methods used by editor previews,
	// pop-out transport and event callbacks. Controllers operate on this same
	// object; none owns a second copy of playback or analysis state.
	bind() { return events.bind(this, scheme); }

	// Presentation and preview updates.

	setAppearance(value, sync = true) { return render.setAppearance(this, value, sync, scheme); }
	updateWindowCaption() { return render.updateWindowCaption(this); }
	notifyMetadata() { return render.notifyMetadata(this); }
	setTrackOverrides(values = {}) { return render.setTrackOverrides(this, values); }
	setMessage(code) { return render.setMessage(this, code); }
	setStatus(code) { return render.setStatus(this, code); }
	toggleButton(name,on) { return render.toggleButton(this, name, on); }
	updateVolume() { return render.updateVolume(this); }
	renderCollection() { return render.renderCollection(this); }
	setPlaylistDisplay(values = {}, sync = true) { return render.setPlaylistDisplay(this, values, sync); }
	renderList() { return render.renderList(this); }
	updateRow(index) { return render.updateRow(this, index); }
	renderTrack() { return render.renderTrack(this); }
	redraw() { return render.redraw(this); }
	refreshTime() { return render.refreshTime(this); }
	refreshPlay() { return render.refreshPlay(this); }

	// Native transport and playlist navigation.
	startFrame() { return transport.startFrame(this); }
	stopFrame() { return transport.stopFrame(this); }
	seek(position,manual=false) { return transport.seek(this, position, manual); }
	play(options = {}) { return transport.play(this, options, pauseOthers); }
	pause() { return transport.pause(this); }
	toggle() { return transport.toggle(this); }
	select(index) { return transport.select(this, index); }
	nextIndex(direction, wrap = true) { return transport.nextIndex(this, direction, wrap); }
	move(direction) { return transport.move(this, direction); }
	ended() { return transport.ended(this); }

	// Optional metadata, waveform and legacy preparation.
	readMetadata(track) { return analysis.readMetadata(this, track); }
	applyTags(track,tags) { return analysis.applyTags(this, track, tags); }
	cancelAnalysis() { return analysis.cancelAnalysis(this); }
	legacyEligible(track,duration,forceScratch) { return analysis.legacyEligible(this, track, duration, forceScratch); }
	prepare(forceScratch=false) { return analysis.prepare(this, forceScratch); }

	// Vinyl gestures and their borrowed resources.
	preloadScratch(recenter = false) { return scratch.preloadScratch(this,recenter); }
	cancelScratchPreload() { return scratch.cancelScratchPreload(this); }
	unlockScratchAudio() { return scratch.unlockScratchAudio(this); }
	attachScratch(gesture) { return scratch.attachScratch(this, gesture); }
	vinylAngle(event) { return scratch.vinylAngle(this, event); }
	beginRollingScratch(gesture) { return scratch.beginRollingScratch(this, gesture); }
	beginScratch(event) { return scratch.beginScratch(this, event, pauseOthers); }
	moveScratch(event) { return scratch.moveScratch(this, event); }
	releaseScratchGesture(g) { return scratch.releaseScratchGesture(this, g); }
	finishScratch(resume) { return scratch.finishScratch(this, resume); }

	snapshot() {
		return {
			key:this.key, playlist:this.playlist,playlistId:this.playlistId,name:this.name,cover:this.cover,showName:this.showName,showCover:this.showCover,
			tracks:this.tracks.map(transferTrack),index:this.index,time:this.time,playing:!this.audio.paused&&!this.audio.ended,
			volume:this.audio.volume,muted:this.audio.muted,loop:this.loop,shuffle:this.shuffle,
			appearance:this.appearance,
		};
	}
	dispose() {
		if(this.disposed)return;
		if(this.transport?.release)this.transport.release(this);
		else this.transport?.trackChanged?.(this);
		this.pause();
		this.disposed=true;
		this.lifetime.abort();
		this.observer?.disconnect();
		this.cancelScratchPreload();
		this.cancelAnalysis();
		// Detach native playback before revoking its owned object URL.
		if(this.audio) {this.audio.removeAttribute('src');this.audio.load();}
		this.tracks.forEach(releaseTrack);
		this.coverCache.clear();
		this.trackIndices.clear();
		this.rows = null;
		this.rowViews = null;
		this.rowArtworkReady = null;
		this.timeLabels = null;
		this.coverBytes=0;
		this.drawnPeaks=null;this.progressClip=null;
		this.el.replaceChildren();
		players.delete(this);
		mounted.delete(this.root);
		if(!players.size)releaseAnalysis();
	}
}

let sender=null, receiver=null;

export function mountLauncher(root, config, options = {}) {
	if (!root?.querySelector('[data-djroxyplayer-launcher-view]')) throw new Error('Missing DJRoxy Player launcher');
	launcherMounted.get(root)?.dispose();
	const launcher = new Launcher(
		root, config, options,
		() => sender ||= new Sender(players),
		current => {
			launchers.delete(current);
			launcherMounted.delete(current.root);
		},
	);
	launcherMounted.set(root,launcher);
	launchers.add(launcher);
	return launcher;
}
export function unmountLauncher(root) { launcherMounted.get(root)?.dispose(); }


export function mountPlayer(root,config,options={}) {
	if(!root||!$('[data-djroxyplayer-deck]',root))throw new Error('Missing DJRoxy Player deck');
	mounted.get(root)?.dispose();
	const transport=options.popup?options.transport:(sender||=new Sender(players));
	const player=new Player(root,config,{...options,transport});
	mounted.set(root,player);
	players.add(player);
	return player;
}

export function unmountPlayer(root) { mounted.get(root)?.dispose(); }

export { appearanceOverrides, resolveAppearance } from './engine-view.js?ver=1.1.1';

/** Update only the Settings Studio previews and their acknowledged window. */
export function updateStudioAppearance(value) {
	const resolved = appearance(value);
	for (const player of players) {
		if (player.studioPreview) player.setAppearance(resolved);
	}
	const previous = sender?.last?.player;
	if (previous?.studioPreview && previous.disposed) {
		previous.appearance = resolved;
		sender.appearance(previous);
	}
}

function bootstrap() {
	const windowRoot=document.querySelector('[data-djroxyplayer-window]');
	if(windowRoot) {
		if(!receiver)receiver=new Receiver((config,transport)=>mountPlayer(windowRoot,config,{popup:true,transport}));
		return;
	}
	for (const root of document.querySelectorAll('[data-djroxyplayer-launcher]')) {
		if (launcherMounted.has(root)) continue;
		try {
			const config = JSON.parse($('[data-djroxyplayer-launcher-config]',root).textContent);
			mountLauncher(root,config);
		} catch {
			const view = $('[data-djroxyplayer-launcher-view]',root);
			if (view) view.textContent = t('audioUnavailable');
		}
	}
	for(const root of document.querySelectorAll('[data-djroxyplayer-engine]')) {
		if(mounted.has(root))continue;
		try {
			const config=JSON.parse($('[data-djroxyplayer-config]',root).textContent);
			mountPlayer(root,config);
		} catch {
			const deck=$('[data-djroxyplayer-deck]',root);
			if(deck)deck.textContent=t('audioUnavailable');
		}
	}
}
bootstrap();
window.addEventListener('pagehide',event=>{
	// A navigation never sends a pause command to the independent window.
	if(event.persisted) {
		sender?.cancel(false);
		players.forEach(player=>{player.pause();player.cancelScratchPreload();player.cancelAnalysis();});
		return;
	}
	sender?.dispose();
	receiver?.dispose();
	for(const player of [...players])player.dispose();
	for(const launcher of [...launchers])launcher.dispose();
});
window.addEventListener('pageshow',event=>{if(event.persisted)bootstrap();});
