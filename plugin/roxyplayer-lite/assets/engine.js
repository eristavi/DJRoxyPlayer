/**
 * Shared RoxyPlayer Lite player. Baseline 01 control geometry, transport,
 * waveform and vinyl behavior are preserved. No global mutable API.
 */
import {
	N, DISC_PERIOD, MAX_INPUT, MAX_TRACKS, MAX_SCRATCH_SECONDS, clamp, safeUrl, readLocalMetadata,
	readRemoteMetadata, ScratchVoice, canAnalyzeDuration, audioContext, hasScratch, acquireScratch, forgetFile, releaseAnalysis,
	normalizeWaveformRef, waveformDurationMatches,
} from './engine-media.js?ver=0.0.25';
import { $, fmt, icon, markup, rowMarkup, paintCover, drawWave, appearance, paintAppearance, WAVEFORM_VIEW_WIDTH } from './engine-view.js?ver=0.0.25';
import { Sender, Receiver, sourceKey } from './engine-popup.js?ver=0.0.25';
import { launcherSettings, createLauncherView } from './engine-launcher.js?ver=0.0.25';
import { MAX_METADATA_LENGTH } from './contract.js?ver=0.0.25';

const players = new Set();
const mounted = new WeakMap();
const launchers = new Set();
const launcherMounted = new WeakMap();
const scheme = matchMedia('(prefers-color-scheme: dark)');
const cls = name => 'roxyplayer-' + name;
const sel = name => '.' + cls(name);
const clean = value => typeof value === 'string' ? value.slice(0,MAX_METADATA_LENGTH) : '';
const optional = value => typeof value === 'string' ? clean(value) : null;
const knownDuration = value => typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : NaN;
let sequence = 0;
let waveformProviderPromise;
function loadWaveformProvider() {
	return waveformProviderPromise ||= import('./engine-waveform.js?ver=0.0.25').catch(error=>{waveformProviderPromise=null;throw error;});
}
let legacyProviderPromise;
function loadLegacyProvider() {
	return legacyProviderPromise ||= import('./engine-analysis.js?ver=0.0.25').catch(error=>{legacyProviderPromise=null;throw error;});
}

let rollingProviderPromise;
function loadRollingProvider() {
	return rollingProviderPromise ||= import('./engine-scratch-rolling.js?ver=0.0.25').catch(error=>{rollingProviderPromise=null;throw error;});
}

function displayMetadata(track) {
	track.metadataTitle = track.titleOverride ?? track.autoTitle;
	track.metadataArtist = track.artistOverride ?? track.autoArtist;
	track.title = track.titleOverride ?? (track.autoTitle || track.fallbackTitle || 'Audio recording');
	track.artist = track.artistOverride ?? (track.autoArtist || '');
}

function normalizeTrack(raw) {
	if (!raw || typeof raw !== 'object') raw = {};
	const file = raw.file instanceof File ? raw.file : null;
	const src = file ? '' : safeUrl(raw.src);
	const track = {
		file, src, url: file ? URL.createObjectURL(file) : src,
		demo: !!file && raw.demo === true,
		source: file ? 'local' : raw.source === 'media' ? 'media' : 'url',
		titleOverride: optional(raw.titleOverride),
		artistOverride: optional(raw.artistOverride),
		autoTitle: clean(raw.autoTitle),
		autoArtist: clean(raw.autoArtist),
		fallbackTitle: clean(raw.fallbackTitle) || (file ? file.name.replace(/\.[^.]+$/,'') : src ? 'Audio recording' : 'Audio unavailable'),
		customArtwork: safeUrl(raw.customArtwork),
		embeddedArtwork: safeUrl(raw.embeddedArtwork),
		embeddedUrl: '',
		duration: knownDuration(raw.duration),
		format: clean(raw.format).slice(0,12) || (file ? file.name.split('.').pop().toUpperCase().slice(0,12) : ''),
		peaks: Array.isArray(raw.peaks) && raw.peaks.length === N && raw.peaks.every(v => Number.isFinite(v) && v >= 0 && v <= 1) ? raw.peaks.slice() : null,
		waveformRef: file?null:normalizeWaveformRef(raw.waveformRef),
		waveformChecked:false,savedWaveformDuration:null,
		metadataChecked: false, metadataPending: false, legacyUnavailable: false, scratchUnavailable: false,
	};
	displayMetadata(track);
	return track;
}

/** Release only object URLs owned by this player, never HTTP media URLs. */
function releaseTrack(track) {
	if (track.file) URL.revokeObjectURL(track.url);
	if (track.embeddedUrl) URL.revokeObjectURL(track.embeddedUrl);
	forgetFile(track);
}

/** Return a bounded, structured-clone-safe transfer, with no object URLs. */
function transferTrack(track) {
	return {
		file: track.file, src: track.src, source: track.source, demo: track.demo,
		titleOverride: track.titleOverride, artistOverride: track.artistOverride,
		autoTitle: track.autoTitle, autoArtist: track.autoArtist,
		fallbackTitle: track.fallbackTitle, customArtwork: track.customArtwork,
		embeddedArtwork: track.embeddedArtwork,
		duration: Number.isFinite(track.duration) ? track.duration : null,
		format: track.format, waveformRef: track.waveformRef,
		// Saved peaks are revalidated in a new receiving window. Keep legacy
		// and demo peak transfer exactly as before.
		peaks: track.savedWaveformDuration===null?track.peaks:null,
	};
}

export function localTrack(file) {
	return { file, source: 'local', fallbackTitle: file.name.replace(/\.[^.]+$/,''), format: file.name.split('.').pop().toUpperCase() };
}

class Player {
	constructor(root, config, options = {}) {
		this.root = root;
		this.el = $('[data-roxyplayer-deck]',root);
		this.popup = !!options.popup;
		this.studioPreview = !!options.studioPreview;
		this.windowPreview = !!options.windowPreview;
		this.transport = options.transport;
		this.onMetadata = typeof options.onMetadata === 'function' ? options.onMetadata : null;
		this.id = 'roxyplayer-deck-' + (++sequence) + '-' + Math.random().toString(36).slice(2,10);
		this.lifetime = new AbortController();
		this.tracks = (Array.isArray(config.tracks) ? config.tracks : []).slice(0,MAX_TRACKS).map(normalizeTrack);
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
			message.textContent = this.playlist ? 'Playlist unavailable or empty.' : 'Audio unavailable.';
			this.el.append(message);
			paintAppearance(root,this.el,this.appearance,scheme,this.popup);
			this.updateWindowCaption();
			return;
		}
		this.el.innerHTML = markup(this.id,this.playlist,this.popup || this.windowPreview);
		this.audio = $('audio',this.el);
		// Some mobile browsers expose volume but restrict programmatic changes.
		try {this.audio.volume = Number.isFinite(config.volume) ? clamp(config.volume,0,1) : .8;} catch {}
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
		this.playButton = $('[data-roxyplayer-action="play"]',this.el);
		this.volumeInput = $(sel('volume'),this.el);
		this.volumeInput.value = this.audio.volume;
		this.list = $(sel('track-list'),this.el);
		const view = this.el.ownerDocument.defaultView || window;
		this.visible = this.popup || !('IntersectionObserver' in view);
		this.bind();
		this.renderList();
		this.setAppearance(this.appearance,false);
		this.toggleButton('repeat',this.loop);
		this.toggleButton('shuffle',this.shuffle);
		this.updateVolume();
		this.renderTrack();
		if ('IntersectionObserver' in view) {
			this.observer = new view.IntersectionObserver(entries => {
				for (const entry of entries) {
					if (entry.target === this.el) {
						this.visible = entry.isIntersecting;
						if (this.visible) {
							this.audio.preload='metadata';
							if(this.audio.readyState===0&&this.audio.paused&&this.audio.networkState!==this.audio.NETWORK_LOADING&&this.track?.url)this.audio.load();
							this.prepare();
						} else if (!this.playing && !this.scratch && this.analysisTask) {
							this.cancelAnalysis();
						}
					} else if (entry.isIntersecting) {
						const track = this.tracks[Number(entry.target.dataset.roxyplayerIndex)];
						if (track) this.readMetadata(track);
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

	bind() {
		this.on(this.el,'click',event => {
			const button = event.target.closest('button[data-roxyplayer-action]');
			if (!button || !this.el.contains(button) || button.disabled) return;
			const action = button.dataset.roxyplayerAction;
			if (action === 'track') {
				const index = Number(button.dataset.roxyplayerIndex);
				if (index === this.index) this.toggle();
				else { this.select(index); this.play(); }
			} else if (action === 'play') this.toggle();
			else if (action === 'popout') this.transport?.open(this);
			else if (action === 'back') this.seek(this.time-10,true);
			else if (action === 'forward') this.seek(this.time+10,true);
			else if (action === 'prev') this.move(-1);
			else if (action === 'next') this.move(1);
			else if (action === 'volume') {
				if (this.audio.volume === 0) {
					try {this.audio.volume=.8;} catch {}
					this.audio.muted=false;
					if(this.audio.volume===0)this.setMessage('Use your device volume controls to adjust the sound.');
				} else this.audio.muted=!this.audio.muted;
				this.updateVolume();
			} else if (action === 'repeat') {
				this.loop=!this.loop; this.toggleButton('repeat',this.loop);
			} else if (action === 'shuffle') {
				this.shuffle=!this.shuffle; this.toggleButton('shuffle',this.shuffle);
			}
		});
		this.on(this.seekInput,'input',()=>this.seek(this.duration*Number(this.seekInput.value)/1000,true));
		this.on(this.volumeInput,'input',()=>{
			const requested=Number(this.volumeInput.value);
			if(!Number.isFinite(requested))return;
			try {this.audio.volume=clamp(requested,0,1);} catch {}
			this.audio.muted=false;
			if(Math.abs(this.audio.volume-requested)>.011)
				this.setMessage('Use your device volume controls to adjust the sound.');
			this.updateVolume();
		});
		this.on(this.audio,'volumechange',()=>{if(!this.disposed)this.updateVolume();});
		const syncDuration=()=>{
			if(this.disposed||!this.track?.url||this.audio.readyState<1)return;
			const duration=knownDuration(this.audio.duration),track=this.track;
			const previous=track.duration;
			track.duration=duration;
			// A browser can refine duration after loading additional media.
			// Invalidate older legacy peaks/PCM only for a material change.
			if(!track.demo&&Number.isFinite(previous)&&previous>0&&!waveformDurationMatches(previous,duration)) {
				this.cancelAnalysis();
				forgetFile(track);
				track.legacyUnavailable=false;
				track.scratchUnavailable=false;
				if(track.savedWaveformDuration===null&&track.peaks) {
					track.peaks=null;
					this.status.textContent='Progress only';
					this.redraw();
				}
			}
			const gesture=this.scratch;
			if(gesture) {
				if(Number.isFinite(duration))gesture.position=clamp(gesture.position,0,duration);
				const scratchDuration=gesture.rollingMode?gesture.rollingDuration:gesture.buffer?.duration;
				if(!Number.isFinite(duration)||(Number.isFinite(scratchDuration)&&Math.abs(duration-scratchDuration)>.25)) {
					this.releaseScratchGesture(gesture);
					forgetFile(track);
					this.setMessage('Scratch audio unavailable. Vinyl seeking still works.');
				}
			}
			if(this.analysisTask&&!waveformDurationMatches(this.analysisDuration,duration))this.cancelAnalysis();
			if(track.savedWaveformDuration!==null&&!waveformDurationMatches(track.savedWaveformDuration,duration)) {
				track.savedWaveformDuration=null;
				track.peaks=null;
				track.waveformChecked=true;
				this.analysisComplete=false;
				this.status.textContent='Progress only';
				this.redraw();
			}
			this.updateRow(this.index);
			this.refreshTime();
			this.prepare();
		};
		this.on(this.audio,'loadedmetadata',syncDuration);
		this.on(this.audio,'durationchange',syncDuration);
		this.on(this.audio,'timeupdate',()=>this.refreshTime());
		this.on(this.audio,'play',()=>{
			if(this.disposed||this.audio.paused)return;
			this.playing=true; this.refreshPlay(); this.startFrame();
		});
		this.on(this.audio,'playing',()=>{
			if(this.disposed||this.audio.paused||this.audio.readyState<2)return;
			this.playing=true; this.refreshPlay(); this.startFrame(); this.transport?.playing?.(this);
		});
		this.on(this.audio,'pause',()=>{
			// A queued pause event must not undo a subsequent play request.
			if(this.disposed||!this.audio.paused)return;
			this.playing=false; this.stopFrame(); this.refreshPlay();
		});
		this.on(this.audio,'ended',()=>this.ended());
		this.on(this.audio,'error',()=>{
			if(this.disposed||!this.audio.error)return;
			++this.playRevision;
			this.finishScratch(false);
			this.cancelAnalysis();
			this.playing=false; this.stopFrame(); this.refreshPlay();
			if (this.track?.url) this.setMessage('This audio file cannot be played by your browser. Try MP3 or WAV.');
			this.transport?.failed?.(this);
		});
		this.on(this.vinyl,'pointerdown',event=>this.beginScratch(event));
		this.on(this.vinyl,'pointermove',event=>{if(!this.scratch?.captureFallback)this.moveScratch(event);});
		for (const name of ['pointerup','pointercancel','lostpointercapture']) {
			this.on(this.vinyl,name,event=>{ if(this.scratch?.pointer===event.pointerId) this.finishScratch(true); });
		}
		this.on(this.vinyl,'keydown',event=>{
			if(event.key===' '||event.key==='Enter') {
				event.preventDefault();
				if(!event.repeat&&this.vinyl.getAttribute('aria-disabled')!=='true')this.toggle();
			} else if(['ArrowLeft','ArrowDown','ArrowRight','ArrowUp','Home','End','PageUp','PageDown'].includes(event.key)) {
				event.preventDefault();
				if(this.vinyl.getAttribute('aria-disabled')==='true')return;
				const step=event.shiftKey||event.key.startsWith('Page')?5:.25;
				this.seek(event.key==='Home'?0:event.key==='End'?this.duration:this.time+(['ArrowLeft','ArrowDown','PageDown'].includes(event.key)?-step:step),true);
			}
		});
		this.on(this.vinyl,'dragstart',event=>event.preventDefault());
		// Older implementations of MediaQueryList expose addListener only.
		const changeScheme=()=>{if(this.appearance.theme==='auto'&&!this.disposed)this.setAppearance(this.appearance,false);};
		if(typeof scheme.addEventListener==='function')this.on(scheme,'change',changeScheme);
		else if(typeof scheme.addListener==='function') {
			scheme.addListener(changeScheme);
			this.lifetime.signal.addEventListener('abort',()=>scheme.removeListener(changeScheme),{once:true});
		}
	}

	setAppearance(value, sync = true) {
		this.appearance = appearance(value);
		paintAppearance(this.root,this.el,this.appearance,scheme,this.popup);
		if (this.track && this.wave) this.redraw();
		if (sync) this.transport?.appearance?.(this);
	}

	/** The independent window identifies its collection, not the player brand.
	 * The Settings window preview uses the same label. The in-player
	 * show-name flag still controls only the separate playlist list heading.
	 */
	updateWindowCaption() {
		if (!this.popup && !this.windowPreview) return;
		const caption = $('[data-roxyplayer-caption]',this.root);
		if (!caption) return;
		const label = this.playlist
			? this.name.trim() || caption.dataset.roxyplayerPlaylistLabel
			: this.track?.title?.trim() || this.track?.fallbackTitle || caption.dataset.roxyplayerTrackLabel;
		caption.textContent = label;
		caption.title = label;
	}

	/** Editor-only consumers may observe automatic metadata without persisting it. */
	notifyMetadata() {
		const t = this.track;
		if (!t || !this.onMetadata || this.disposed) return;
		this.onMetadata({
			autoTitle: t.autoTitle, autoArtist: t.autoArtist, fallbackTitle: t.fallbackTitle,
			artwork: t.embeddedUrl || t.embeddedArtwork || '',
		});
	}

	/** Update a single preview in place, preserving native transport and time. */
	setTrackOverrides(values = {}) {
		const t = this.track;
		if (!t || !this.audio || this.disposed) return;
		const title = optional(values.titleOverride), artist = optional(values.artistOverride);
		const artwork = safeUrl(values.customArtwork);
		if (t.titleOverride === title && t.artistOverride === artist && t.customArtwork === artwork) return;
		const skipped = t.customArtwork && t.titleOverride !== null && t.artistOverride !== null;
		t.titleOverride = title;
		t.artistOverride = artist;
		t.customArtwork = artwork;
		displayMetadata(t);
		this.title.textContent = t.title;
		this.artist.textContent = t.artist;
		this.updateWindowCaption();
		paintCover(this.coverHolder,t);
		this.updateRow(this.index);
		this.key = sourceKey(this);
		if (skipped && !(artwork && title !== null && artist !== null)) {
			t.metadataChecked = false;
			if (this.visible) this.readMetadata(t);
		}
	}

	setMessage(value) { if (this.message) this.message.textContent=value; }
	toggleButton(name,on) {
		const button=$('[data-roxyplayer-action="'+name+'"]',this.el);
		if (button) { button.classList.toggle(cls('active'),on); button.setAttribute('aria-pressed',String(on)); }
	}
	updateVolume() {
		const button=$('[data-roxyplayer-action="volume"]',this.el);
		const volume=this.audio.volume,muted=this.audio.muted||volume===0;
		const label=muted?'Unmute':'Mute';
		if(button.getAttribute('aria-label')!==label) {
			button.innerHTML=icon(muted?'mute':'volume');
			button.setAttribute('aria-label',label);
			button.title=label;
		}
		if(Number(this.volumeInput.value)!==volume)this.volumeInput.value=String(volume);
		const description=(this.audio.muted?'Muted, ':'')+Math.round(volume*100)+' percent';
		if(this.volumeInput.getAttribute('aria-valuetext')!==description)this.volumeInput.setAttribute('aria-valuetext',description);
	}

	/** Update the collection header without replacing the track rows or audio. */
	renderCollection() {
		if (!this.list) return;
		const name = $(sel('collection-name'),this.el);
		name.textContent = this.name || 'Playlist';
		name.hidden = !this.showName;
		const record = $(sel('collection-record'),this.el);
		record.hidden = !this.showCover;
		const label = $(sel('collection-label'),record);
		label.hidden = !this.cover;
		if (this.showCover && this.cover) {
			if (label.getAttribute('src') !== this.cover) {
				label.onerror = () => { label.hidden = true; };
				label.onload = () => { label.hidden = !this.showCover || !this.cover; };
				label.src = this.cover;
			}
			if (label.complete && label.naturalWidth === 0) label.hidden = true;
		} else {
			label.removeAttribute('src');
			label.hidden = true;
		}
		$(sel('collection-count'),this.el).textContent = this.tracks.length+' '+(this.tracks.length===1?'track':'tracks');
	}

	setPlaylistDisplay(values = {}, sync = true) {
		if (!this.playlist || !values || typeof values !== 'object' || this.disposed) return;
		if (typeof values.showName === 'boolean') this.showName = values.showName;
		if (typeof values.showCover === 'boolean') this.showCover = values.showCover;
		if (typeof values.shuffle === 'boolean') {
			this.shuffle = values.shuffle;
			this.toggleButton('shuffle',this.shuffle);
		}
		this.renderCollection();
		if (sync) this.transport?.appearance?.(this);
	}

	renderList() {
		if (!this.list) return;
		this.renderCollection();
		this.list.innerHTML=this.tracks.map(rowMarkup).join('');
		this.rows=Array.from(this.list.children);
		this.rows.forEach((_,i)=>this.updateRow(i));
	}

	updateRow(index) {
		const row=this.rows?.[index], t=this.tracks[index];
		if (!row || !t) return;
		const selected=index===this.index, playing=selected&&this.playing;
		row.classList.toggle(cls('selected'),selected);
		row.classList.toggle(cls('is-playing'),playing);
		if(selected) row.setAttribute('aria-current','true');
		else row.removeAttribute('aria-current');
		row.disabled = !t.url;
		const label=(!t.url ? 'Unavailable: ' : playing ? 'Pause ' : 'Play ')+(t.title||t.fallbackTitle);
		row.setAttribute('aria-label',[label,t.artist,Number.isFinite(t.duration)&&t.duration>0?fmt(t.duration):''].filter(Boolean).join(', '));
		$(sel('track-no'),row).innerHTML=playing?icon('logo',15):String(index+1).padStart(2,'0');
		$(sel('list-title'),row).textContent=t.title;
		$(sel('list-artist'),row).textContent=t.artist;
		$(sel('list-time'),row).textContent=fmt(t.duration);
		$(sel('row-play'),row).innerHTML=icon(playing?'pause':'play',15);
		paintCover($(sel('mini-cover'),row),t);
	}

	renderTrack() {
		const t=this.track;
		this.cancelAnalysis();
		this.title.textContent=t.title;
		this.artist.textContent=t.artist;
		this.updateWindowCaption();
		paintCover(this.coverHolder,t);
		$(sel('format'),this.el).textContent=t.format;
		this.status.textContent=t.demo ? 'Demo' : t.url ? (t.peaks?'Audio':'Progress only') : 'Unavailable';
		this.setMessage(t.url?'':'This audio source is unavailable.');
		this.playButton.disabled=!t.url;
		this.audio.pause();
		this.audio.preload=this.visible||this.popup?'metadata':'none';
		if(t.url) this.audio.src=t.url;
		else this.audio.removeAttribute('src');
		this.audio.load();
		this.redraw();
		this.refreshPlay();
		this.updateRow(this.index);
		this.notifyMetadata();
		if (this.visible) this.readMetadata(t);
	}

	redraw() {
		// Theme, accent, height and corner adjustments use CSS. Rebuild the
		// waveform SVG only when its actual geometry or signal data changes.
		const peaks=this.track.peaks,style=this.appearance.waveStyle;
		if(!this.progressClip||this.drawnPeaks!==peaks||this.drawnWaveStyle!==style) {
			drawWave(this.wave,this.track,this.id,style);
			this.progressClip=$(sel('progress-clip'),this.wave);
			this.drawnPeaks=peaks;this.drawnWaveStyle=style;
			this.lastProgress=null;
		}
		this.refreshTime();
	}

	refreshTime() {
		if (!this.audio || this.disposed) return;
		const dur=this.duration,pos=this.time,pct=Number.isFinite(dur)&&dur>0?clamp(pos/dur,0,1):0;
		const seekable=Number.isFinite(dur)&&dur>0&&!!this.track.url;
		const elapsed=fmt(pos),total=fmt(dur),description=seekable?elapsed+' of '+total:'Playback position unavailable';
		if(this.elapsed.textContent!==elapsed) this.elapsed.textContent=elapsed;
		if(this.total.textContent!==total) this.total.textContent=total;
		const percent=String(Math.round(pct*100));
		if(this.vinyl.getAttribute('aria-valuenow')!==percent)this.vinyl.setAttribute('aria-valuenow',percent);
		const unavailable=String(!seekable);
		if(this.vinyl.getAttribute('aria-disabled')!==unavailable)this.vinyl.setAttribute('aria-disabled',unavailable);
		if(this.vinyl.getAttribute('aria-valuetext')!==description) this.vinyl.setAttribute('aria-valuetext',description);
		const seekValue=String(Math.round(pct*1000));
		if(this.seekInput.value!==seekValue)this.seekInput.value=seekValue;
		this.seekInput.disabled=!seekable;
		if(this.seekInput.getAttribute('aria-valuetext')!==description) this.seekInput.setAttribute('aria-valuetext',description);
		if(this.lastProgress!==pct) {
			this.progressClip?.setAttribute('width',String(pct*WAVEFORM_VIEW_WIDTH));
			this.playhead.style.left=(pct*100)+'%';
			this.lastProgress=pct;
		}
	}

	refreshPlay() {
		if (!this.audio || this.disposed) return;
		const value=this.playing?'Pause':'Play';
		this.el.classList.toggle(cls('is-playing'),this.playing);
		if(this.playButton.getAttribute('aria-label')!==value) {
			this.playButton.innerHTML=icon(this.playing?'pause':'play',22);
			this.playButton.setAttribute('aria-label',value);
			this.playButton.title=value;
		}
		this.updateRow(this.index);
	}
	startFrame() {
		if(this.frame) return;
		const tick=()=>{
			this.frame=0;
			if(!this.playing||this.disposed) return;
			this.refreshTime();
			this.frame=requestAnimationFrame(tick);
		};
		this.frame=requestAnimationFrame(tick);
	}
	stopFrame() {
		if(this.frame) cancelAnimationFrame(this.frame);
		this.frame=0;
	}

	seek(position,manual=false) {
		if (!this.audio || !Number.isFinite(this.duration) || !Number.isFinite(position)) return;
		if(this.scratch) this.finishScratch(false);
		if(manual) this.transport?.manual?.(this);
		try { this.audio.currentTime=clamp(position,0,this.duration); } catch {}
		this.refreshTime();
	}

	async play({handover=false} = {}) {
		if(this.disposed||!this.audio||!this.track?.url) return false;
		if(this.scratch) this.finishScratch(false);
		players.forEach(player=>{ if(player!==this) player.pause(); });
		if(!handover) this.transport?.beforePlay?.(this);
		this.visible=true;
		const track=this.track,revision=++this.playRevision;
		try {
			const playback=this.audio.play();
			// Start native playback first. Optional analysis may fail independently.
			try { this.prepare(); } catch {}
			await playback;
			return this.track===track&&!this.disposed&&revision===this.playRevision&&!this.audio.paused;
		} catch(error) {
			if(this.disposed||this.track!==track||revision!==this.playRevision||error?.name==='AbortError') return false;
			this.playing=false; this.refreshPlay();
			if(error?.name==='NotAllowedError'&&this.transport?.blocked?.(this)) return false;
			this.setMessage('Playback could not start. Try pressing Play again or choose another audio file.');
			return false;
		}
	}

	pause() {
		++this.playRevision;
		if(this.scratch) this.finishScratch(false);
		this.audio?.pause();
		this.playing=false;
		this.stopFrame();
		this.refreshPlay();
	}
	toggle() {
		// Native play() changes paused before its promise or playing event.
		// The next click must be able to cancel buffering/starting playback.
		if(this.playing||(this.audio&&!this.audio.paused)){this.transport?.manual?.(this);this.pause();}
		else this.play();
	}

	select(index) {
		if(!Number.isInteger(index)||index<0||index>=this.tracks.length||index===this.index||!this.tracks[index].url) return;
		this.transport?.trackChanged?.(this);
		const old=this.index;
		this.pause();
		this.index=index;
		this.renderTrack();
		this.updateRow(old);
	}
	/** Skip missing references, retaining the centrally managed list and order. */
	nextIndex(direction, wrap = true) {
		if (this.tracks.length < 2) return -1;
		if (this.shuffle && direction > 0) {
			const choices = this.tracks.map((t,i) => t.url && i !== this.index ? i : -1).filter(i => i >= 0);
			return choices.length ? choices[Math.floor(Math.random()*choices.length)] : -1;
		}
		const step = direction < 0 ? -1 : 1;
		for (let n = 1; n < this.tracks.length; n++) {
			const candidate = this.index + n*step;
			if (!wrap && (candidate < 0 || candidate >= this.tracks.length)) return -1;
			const index = (candidate + this.tracks.length) % this.tracks.length;
			if (this.tracks[index].url) return index;
		}
		return -1;
	}
	move(direction) {
		const index = this.nextIndex(direction);
		if (index < 0) return;
		const was = !!this.audio&&!this.audio.paused&&!this.audio.ended;
		this.select(index);
		if (was) this.play();
	}
	ended() {
		if(this.disposed) return;
		this.playing=false; this.stopFrame();
		if(this.loop) { this.seek(0); this.play(); return; }
		const index = this.playlist ? this.nextIndex(1,false) : -1;
		if (index >= 0) { this.select(index); this.play(); }
		else this.refreshPlay();
	}

	readMetadata(track) {
		if(!track?.url||track.demo||track.metadataChecked||track.metadataPending||this.disposed) return;
		// Native metadata may already supply everything needed. Otherwise read
		// bounded ID3 ranges for the selected or visible track, not all files.
		if(track.customArtwork&&track.titleOverride!==null&&track.artistOverride!==null) {
			track.metadataChecked=true; return;
		}
		track.metadataPending=true;
		const signal=this.lifetime.signal;
		Promise.resolve().then(async()=>{
			if(signal.aborted) return;
			const tags=track.file?await readLocalMetadata(track.file,signal):await readRemoteMetadata(track.src,signal);
			if(!signal.aborted&&!tags.deferred) { track.metadataChecked=true; this.applyTags(track,tags); }
		}).catch(()=>{}).finally(()=>{ track.metadataPending=false; });
	}

	applyTags(track,tags) {
		if(this.disposed) return;
		if(tags.metadataTitle) track.autoTitle=clean(tags.metadataTitle);
		if(tags.metadataArtist) track.autoArtist=clean(tags.metadataArtist);
		displayMetadata(track);
		if(tags.coverBlob&&!track.embeddedUrl) {
			// Limit retained embedded cover bytes across a long playlist.
			const limit=16*1024*1024;
			while(this.coverBytes+tags.coverBlob.size>limit) {
				const victim=[...this.coverCache.keys()].find(item=>item!==this.track);
				if(!victim) break;
				const entry=this.coverCache.get(victim);
				URL.revokeObjectURL(victim.embeddedUrl);
				victim.embeddedUrl='';
				victim.metadataChecked=false;
				this.coverBytes-=entry;
				this.coverCache.delete(victim);
				this.updateRow(this.tracks.indexOf(victim));
			}
			if(this.coverBytes+tags.coverBlob.size<=limit) {
				track.embeddedUrl=URL.createObjectURL(tags.coverBlob);
				this.coverCache.set(track,tags.coverBlob.size);
				this.coverBytes+=tags.coverBlob.size;
			}
		}
		if(this.track===track) {
			this.title.textContent=track.title;
			this.artist.textContent=track.artist;
			this.updateWindowCaption();
			paintCover(this.coverHolder,track);
		}
		this.updateRow(this.tracks.indexOf(track));
		if (this.track === track) this.notifyMetadata();
	}

	cancelAnalysis() {
		this.analysisController?.abort();
		if(this.analysisTrack)forgetFile(this.analysisTrack);
		this.analysisController=null;
		this.analysisTrack=null;
		this.analysisDuration=null;
		this.analysisComplete=false;
		this.analysisWantsScratch=false;
		this.analysisTask=null;
		if(this.status?.textContent==='Analyzing…')this.status.textContent=this.track?.peaks?'Audio':'Progress only';
	}

	legacyEligible(track,duration,forceScratch) {
		if(!canAnalyzeDuration(duration)||track.legacyUnavailable||
			(track.file&&track.file.size>MAX_INPUT))return false;
		if(forceScratch) {
			if(track.scratchUnavailable||duration>MAX_SCRATCH_SECONDS)return false;
		} else if(this.analysisComplete||track.savedWaveformDuration!==null||
			(track.peaks&&duration>MAX_SCRATCH_SECONDS))return false;
		return !(hasScratch(track)&&track.peaks);
	}

	prepare(forceScratch=false) {
		const track=this.track;
		if(this.disposed||!track?.url||track.demo||!this.visible)return null;
		this.readMetadata(track);
		// Native metadata is authoritative, but saved peaks do not need the
		// legacy PCM duration/size admission. Long recordings remain eligible.
		const duration=this.audio?.duration;
		if(this.audio?.readyState<1||!Number.isFinite(duration)||duration<=0)return null;
		if(this.analysisTask) {
			if(forceScratch)this.analysisWantsScratch=true;
			return this.analysisTask;
		}
		const wantsSaved=!!track.waveformRef&&!track.waveformChecked;
		if(!wantsSaved&&!this.legacyEligible(track,duration,forceScratch))return null;
		const controller=new AbortController(),signal=controller.signal;
		this.analysisController=controller;
		this.analysisTrack=track;
		this.analysisDuration=duration;
		this.analysisWantsScratch=forceScratch;
		const current=()=>!signal.aborted&&!this.disposed&&this.track===track&&this.analysisController===controller;
		if(!track.peaks)this.status.textContent='Analyzing…';
		this.analysisTask=Promise.resolve().then(async()=>{
			if(!current())return {state:'cancelled'};
			if(wantsSaved) {
				let saved;
				try {
					const provider=await loadWaveformProvider();
					saved=current()?await provider.readSavedWaveform(track.waveformRef,signal):{state:'cancelled'};
				} catch {saved={state:'unavailable'};}
				if(!current())return {state:'cancelled'};
				if(saved.state==='deferred'||saved.state==='cancelled')return saved;
				track.waveformChecked=true;
				if(saved.state==='ready'&&waveformDurationMatches(saved.duration,this.audio.duration)) {
					track.peaks=saved.peaks;
					track.savedWaveformDuration=saved.duration;
					this.status.textContent='Audio';
					this.redraw();
					// No automatic full-file decoding just to prewarm scratching.
					// An explicit vinyl gesture may still request eligible PCM.
					if(!this.analysisWantsScratch)return {state:'saved'};
				}
			}
			if(!current())return {state:'cancelled'};
			const actual=this.audio.duration;
			if(!this.legacyEligible(track,actual,this.analysisWantsScratch))return {state:'skipped'};
			try {
				const provider=await loadLegacyProvider();
				return current()?await provider.analyzeTrack(track,signal,actual):{state:'cancelled'};
			} catch {return {state:'unavailable',reason:'decoder'};}
		}).then(result=>{
			if(!current())return;
			if(result.tags)this.applyTags(track,result.tags);
			if(result.state==='ready') {
				// Keep an authoritative saved waveform even when explicit scratch
				// preparation also computes legacy peaks from decoded PCM.
				if(track.savedWaveformDuration===null)track.peaks=result.peaks;
				track.scratchUnavailable=!result.scratchEligible;
				this.analysisComplete=true;
				this.status.textContent='Audio';
				this.redraw();
			} else if(result.state!=='saved') {
				if(result.state==='unavailable') {
					track.legacyUnavailable=true;
					this.analysisComplete=true;
				}
				if(!track.peaks) {
					this.status.textContent='Progress only';
					if(result.state==='unavailable'&&!this.message?.textContent)
						this.setMessage('Waveform unavailable for this file. Playback is still supported.');
				}
			}
		}).catch(()=>{
			if(current()&&!track.peaks)this.status.textContent='Progress only';
		}).finally(()=>{
			if(this.analysisController===controller) {
				this.analysisTask=null;
				this.analysisWantsScratch=false;
			}
		});
		return this.analysisTask;
	}

	attachScratch(gesture) {
		if(this.scratch!==gesture)return false;
		if(gesture.lease)return true;
		const lease=acquireScratch(gesture.track);
		if(!lease)return false;
		if(!Number.isFinite(this.audio.duration)||!Number.isFinite(lease.buffer.duration)||
			Math.abs(lease.buffer.duration-this.audio.duration)>.25) {
			lease.release();
			forgetFile(gesture.track);
			gesture.track.scratchUnavailable=true;
			return false;
		}
		gesture.lease=lease;
		gesture.buffer=lease.buffer;
		return true;
	}

	vinylAngle(event) {
		const rect=this.vinyl.getBoundingClientRect(),x=event.clientX-rect.left-rect.width/2,y=event.clientY-rect.top-rect.height/2;
		return Math.hypot(x,y)<Math.min(rect.width,rect.height)*.09?null:Math.atan2(y,x);
	}
	/** Optional range-only PCM window for MP3s excluded from legacy scratch.
	 * Resume Web Audio during the original trusted pointer event. */
	beginRollingScratch(gesture) {
		const duration=this.audio.duration;
		const unavailable=()=>{if(this.scratch===gesture) {
			this.releaseScratchGesture(gesture);
			this.setMessage('Scratch audio unavailable. Vinyl seeking still works.');
		}};
		if(this.audio.readyState<1||!Number.isFinite(duration)||duration<=0) {unavailable();return;}
		gesture.rollingMode=true;
		gesture.rollingDuration=duration;
		try {
			const ctx=audioContext();
			gesture.voice=new ScratchVoice(ctx);
			this.setMessage('Preparing scratch audio...');
			let timer;
			const ready=ctx.state==='running'?Promise.resolve():Promise.race([
				ctx.resume(),
				new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('Audio context unavailable')),5000);}),
			]).finally(()=>clearTimeout(timer));
			Promise.all([ready,loadRollingProvider()]).then(([,provider])=>{
				if(this.scratch!==gesture||!gesture.voice)return;
				if(ctx.state!=='running'||Math.abs(this.audio.duration-duration)>.25){unavailable();return;}
				gesture.rolling=provider.startRollingScratch(gesture.track,duration,gesture.position,window=>{
					if(this.scratch!==gesture||!gesture.voice)return;
					if(!Number.isFinite(this.audio.duration)||Math.abs(this.audio.duration-duration)>.25){unavailable();return;}
					// Keep exactly one currently usable window. Never clamp a
					// scratch gesture into PCM from a different time interval.
					gesture.rollingWindow=window;
					this.setMessage(gesture.position>=window.start&&gesture.position<=window.end?'':'Preparing scratch audio...');
				},unavailable);
				if(!gesture.rolling)unavailable();
			}).catch(unavailable);
		} catch {unavailable();}
	}

	beginScratch(event) {
		if(this.scratch||event.isPrimary===false||event.button!==0||!this.track?.url||!Number.isFinite(this.duration)||this.duration<=0) return;
		event.preventDefault();
		this.transport?.manual?.(this);
		this.transport?.beforeScratch?.(this);
		const resume=!this.audio.paused&&!this.audio.ended,position=this.time,track=this.track;
		this.pause();
		players.forEach(player=>{if(player!==this)player.pause();});
		const gesture={pointer:event.pointerId,resume,position,track,angle:this.vinylAngle(event),last:performance.now(),rotation:0,buffer:null,voice:null,lease:null};
		this.scratch=gesture; this.el.classList.add(cls('is-scratching'));
		const doc=this.vinyl.ownerDocument,view=doc.defaultView||window;
		// Own fallback listeners only for this gesture. A release outside the
		// deck must not leave the audio paused if capture is denied/unavailable.
		gesture.events=new AbortController();
		const signal=gesture.events.signal;
		try {this.vinyl.setPointerCapture(event.pointerId);} catch {}
		gesture.captureFallback=!this.vinyl.hasPointerCapture?.(event.pointerId);
		if(gesture.captureFallback)view.addEventListener('pointermove',ev=>this.moveScratch(ev),{capture:true,passive:false,signal});
		const finish=ev=>{if(this.scratch===gesture&&ev.pointerId===gesture.pointer)this.finishScratch(true);};
		view.addEventListener('pointerup',finish,{capture:true,signal});
		view.addEventListener('pointercancel',finish,{capture:true,signal});
		view.addEventListener('blur',()=>{if(this.scratch===gesture)this.finishScratch(true);},{signal});
		doc.addEventListener('visibilitychange',()=>{
			// A hidden document is an interrupted gesture, not a new play action.
			if(doc.hidden&&this.scratch===gesture)this.finishScratch(false);
		},{signal});
		view.getComputedStyle(this.vinyl).animationPlayState;
		gesture.animation=this.vinyl.getAnimations?.().find(a=>a.animationName==='roxyplayer-spin');
		if(gesture.animation) gesture.animationTime=Number(gesture.animation.currentTime)||0;
		if(track.demo) return; // Silent illustrative recordings support native seek and jog only.
		if(this.duration>MAX_SCRATCH_SECONDS||!canAnalyzeDuration(this.duration)||(track.file&&track.file.size>MAX_INPUT)||
			track.legacyUnavailable||track.scratchUnavailable) {
			this.beginRollingScratch(gesture);return;
		}
		if(this.audio.readyState<1||!canAnalyzeDuration(this.audio.duration)||this.audio.duration>MAX_SCRATCH_SECONDS) {
			this.setMessage('Scratch audio unavailable. Vinyl seeking still works.'); return;
		}
		try {
			const ctx=audioContext();
			gesture.voice=new ScratchVoice(ctx);
			if(ctx.state==='running'&&this.attachScratch(gesture)) { this.setMessage(''); return; }
			this.setMessage('Preparing scratch audio...');
			// Resume in the trusted pointer event, but do not declare audible
			// scratching ready until both the context and decoded PCM are ready.
			// A blocked resume must leave the approved silent jog available.
			let timer;
			const ready=ctx.state==='running'?Promise.resolve():Promise.race([
				ctx.resume(),
				new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('Audio context unavailable')),5000);}),
			]).finally(()=>clearTimeout(timer));
			this.visible=true;
			const task=hasScratch(track)?Promise.resolve():this.prepare(true);
			Promise.all([ready,task]).then(()=>{
				if(this.scratch!==gesture||!gesture.voice) return;
				if(ctx.state!=='running'||!this.attachScratch(gesture)) {
					// When legacy analysis declines a source, use the existing
					// experimental range provider within the same active gesture.
					// It has its own strict MP3, origin and resource admission.
					if(ctx.state==='running'&&(track.legacyUnavailable||track.scratchUnavailable)) {
						this.releaseScratchGesture(gesture);
						this.beginRollingScratch(gesture);
					} else {
						this.releaseScratchGesture(gesture);
						this.setMessage('Scratch audio unavailable. Vinyl seeking still works.');
					}
					return;
				}
				this.setMessage('');
			}).catch(()=>{if(this.scratch===gesture)this.setMessage('Scratch audio unavailable. Vinyl seeking still works.');});
		} catch { this.setMessage('Scratch audio unavailable in this browser. Vinyl seeking still works.'); }
	}
	moveScratch(event) {
		const g=this.scratch;
		if(!g||g.pointer!==event.pointerId||!Number.isFinite(this.duration)||this.duration<=0) return;
		event.preventDefault();
		const angle=this.vinylAngle(event),now=performance.now();
		if(angle===null||g.angle===null) {g.angle=angle;g.last=now;return;}
		let delta=angle-g.angle;
		if(delta>Math.PI)delta-=2*Math.PI;
		if(delta< -Math.PI)delta+=2*Math.PI;
		if(Math.abs(delta)<.002)return;
		const from=g.position,to=clamp(from+delta/(2*Math.PI)*DISC_PERIOD,0,this.duration),dt=(now-g.last)/1000;
		g.angle=angle;g.last=now;g.position=to;g.rotation+=delta*180/Math.PI;
		if(g.animation) {
			const period=DISC_PERIOD*1000;
			g.animationTime=((g.animationTime+delta/(2*Math.PI)*period)%period+period)%period;
			g.animation.currentTime=g.animationTime;
		} else this.vinyl.style.transform='rotate('+g.rotation+'deg)';
		if(g.buffer&&g.voice) {
			try {g.voice.play(g.buffer,from,to,dt,this.audio.muted?0:this.audio.volume);}
			catch {this.releaseScratchGesture(g);this.setMessage('Scratch audio unavailable. Vinyl seeking still works.');}
		} else if(g.rolling&&g.voice) {
			const w=g.rollingWindow;
			try {
				const covered=w&&Math.min(from,to)>=w.start&&Math.max(from,to)<=w.end;
				if(covered) {
					g.voice.play(w.buffer,from-w.start,to-w.start,dt,this.audio.muted?0:this.audio.volume);
					if(this.message?.textContent==='Preparing scratch audio...')this.setMessage('');
				}
				else g.voice.stop();
				// Refill in the direction of travel before reaching a window
				// boundary. At most one outstanding worker request.
				const nearEdge=w&&(to>from?(w.end-to<2&&w.end<g.rollingDuration-.25):(to-w.start<2&&w.start>.25));
				if(!covered||nearEdge) {
					if(g.rolling.request(to)&&!covered)this.setMessage('Preparing scratch audio...');
				}
			} catch {this.releaseScratchGesture(g);this.setMessage('Scratch audio unavailable. Vinyl seeking still works.');}
		}
		this.refreshTime();
	}
	releaseScratchGesture(g) {
		try {g.voice?.stop();} catch {}
		g.lease?.release();
		g.rolling?.release();
		g.rolling=null;g.rollingWindow=null;
		g.lease=null;g.buffer=null;g.voice=null;
	}
	finishScratch(resume) {
		const g=this.scratch;
		if(!g)return;
		this.scratch=null;g.events?.abort();this.releaseScratchGesture(g);this.el.classList.remove(cls('is-scratching'));
		if(this.message?.textContent==='Preparing scratch audio...')this.setMessage('');
		if(this.vinyl.hasPointerCapture?.(g.pointer))try{this.vinyl.releasePointerCapture(g.pointer);}catch{}
		if(this.track===g.track) {this.seek(g.position);if(resume&&g.resume)this.play();}
	}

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
		this.cancelAnalysis();
		// Detach native playback before revoking its owned object URL.
		if(this.audio) {this.audio.removeAttribute('src');this.audio.load();}
		this.tracks.forEach(releaseTrack);
		this.coverCache.clear();
		this.coverBytes=0;
		this.drawnPeaks=null;this.progressClip=null;
		this.el.replaceChildren();
		players.delete(this);
		mounted.delete(this.root);
		if(!players.size)releaseAnalysis();
	}
}

let sender=null, receiver=null;

/** Reuse the bounded metadata queue without creating an audio element. */
export async function probeLauncherMetadata(track, signal) {
	const empty = { coverBlob: null, metadataTitle: '', metadataArtist: '' };
	try {
		if (signal?.aborted || !track || track.demo) return empty;
		const url = safeUrl(track.src);
		const tags = track.file instanceof File ? await readLocalMetadata(track.file,signal) :
			url ? await readRemoteMetadata(url, signal) : empty;
		return signal?.aborted ? empty : tags;
	} catch { return empty; }
}

/** A launcher is a transport source, never an embedded or hidden audio player. */
class Launcher {
	constructor(root, config, options = {}) {
		this.root = root;
		this.launchOnly = true;
		this.disposed = false;
		this.playing = false;
		this.time = 0;
		this.life = new AbortController();
		this.transport = sender ||= new Sender(players);
		this.playlist = !!config.playlist;
		this.playlistId = Number.isSafeInteger(config.playlistId) && config.playlistId > 0 ? config.playlistId : 0;
		this.name = clean(config.name);
		this.cover = safeUrl(config.cover);
		this.tracks = (Array.isArray(config.tracks) ? config.tracks : []).slice(0,MAX_TRACKS).map(normalizeTrack);
		this.index = this.tracks.findIndex(track => !!track.url);
		this.appearance = appearance(config.appearance);
		this.showName = config.showName !== false;
		this.showCover = config.showCover !== false;
		this.popupUrl = safeUrl(config.popupUrl);
		this.key = sourceKey(this);
		this.settings = launcherSettings(config.launcher, this.appearance.accent);
		this.view = createLauncherView(root, this.settings, {
			name: this.sourceName(),
			artwork: this.sourceArtwork(),
			previewArtwork: options.previewArtwork,
			available: !!this.track?.url,
		}, () => this.transport.open(this), this.life.signal);
		if (!options.editor && !this.playlist && this.track?.src &&
			this.settings.type === 'artwork' && !this.sourceArtwork() &&
			!(this.settings.artStyle === 'custom' && this.settings.imageUrl)) {
			const signal = this.life.signal;
			const probe = () => {
				probeLauncherMetadata(this.track,signal).then(tags => {
					if (signal.aborted || this.disposed) return;
					if (tags.metadataTitle) this.track.autoTitle = clean(tags.metadataTitle);
					if (tags.metadataArtist) this.track.autoArtist = clean(tags.metadataArtist);
					displayMetadata(this.track);
					if (tags.coverBlob) this.track.embeddedUrl = URL.createObjectURL(tags.coverBlob);
					this.view.setSource(this.sourceName(),this.sourceArtwork(),this.track.embeddedUrl);
				});
			};
			const win = root.ownerDocument.defaultView || window;
			if ('IntersectionObserver' in win) {
				this.observer = new win.IntersectionObserver(entries => {
					if (entries.some(entry => entry.isIntersecting)) {
						this.observer.disconnect(); probe();
					}
				});
				this.observer.observe(root);
			} else probe();
		}
	}
	get track() { return this.tracks[this.index]; }
	sourceName() {
		return this.playlist ? this.name || this.settings.labels.playlist : this.track?.title || this.track?.fallbackTitle || this.settings.labels.track;
	}
	sourceArtwork() {
		return this.playlist ? this.cover : this.track?.customArtwork || this.track?.embeddedArtwork || '';
	}
	setMessage(value) { this.view.setMessage(value); }
	snapshot() {
		return {
			key:this.key, playlist:this.playlist, playlistId:this.playlistId, name:this.name,
			cover:this.cover, showName:this.showName, showCover:this.showCover,
			tracks:this.tracks.map(transferTrack), index:this.index, time:0,
			playing:true, launchOnly:true, volume:.8, muted:false, loop:false, shuffle:false,
			appearance:this.appearance,
		};
	}
	dispose() {
		if (this.disposed) return;
		this.disposed = true;
		this.transport.release(this);
		this.life.abort();
		this.observer?.disconnect();
		this.tracks.forEach(releaseTrack);
		this.root.querySelector('[data-roxyplayer-launcher-view]')?.replaceChildren();
		launchers.delete(this);
		launcherMounted.delete(this.root);
	}
}

export function mountLauncher(root, config, options = {}) {
	if (!root?.querySelector('[data-roxyplayer-launcher-view]')) throw new Error('Missing RoxyPlayer launcher');
	launcherMounted.get(root)?.dispose();
	const launcher = new Launcher(root,config,options);
	launcherMounted.set(root,launcher);
	launchers.add(launcher);
	return launcher;
}
export function unmountLauncher(root) { launcherMounted.get(root)?.dispose(); }


export function mountPlayer(root,config,options={}) {
	if(!root||!$('[data-roxyplayer-deck]',root))throw new Error('Missing RoxyPlayer deck');
	mounted.get(root)?.dispose();
	const transport=options.popup?options.transport:(sender||=new Sender(players));
	const player=new Player(root,config,{...options,transport});
	mounted.set(root,player);
	players.add(player);
	return player;
}

export function unmountPlayer(root) { mounted.get(root)?.dispose(); }

export { appearanceOverrides, resolveAppearance } from './engine-view.js?ver=0.0.25';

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
	const windowRoot=document.querySelector('[data-roxyplayer-window]');
	if(windowRoot) {
		if(!receiver)receiver=new Receiver((config,transport)=>mountPlayer(windowRoot,config,{popup:true,transport}));
		return;
	}
	for (const root of document.querySelectorAll('[data-roxyplayer-launcher]')) {
		if (launcherMounted.has(root)) continue;
		try {
			const config = JSON.parse($('[data-roxyplayer-launcher-config]',root).textContent);
			mountLauncher(root,config);
		} catch {
			const view = $('[data-roxyplayer-launcher-view]',root);
			if (view) view.textContent = 'Audio unavailable.';
		}
	}
	for(const root of document.querySelectorAll('[data-roxyplayer-engine]')) {
		if(mounted.has(root))continue;
		try {
			const config=JSON.parse($('[data-roxyplayer-config]',root).textContent);
			mountPlayer(root,config);
		} catch {
			const deck=$('[data-roxyplayer-deck]',root);
			if(deck)deck.textContent='Audio unavailable.';
		}
	}
}
bootstrap();
window.addEventListener('pagehide',event=>{
	// A navigation never sends a pause command to the independent window.
	if(event.persisted) {
		sender?.cancel(false);
		players.forEach(player=>{player.pause();player.cancelAnalysis();});
		return;
	}
	sender?.dispose();
	receiver?.dispose();
	for(const player of [...players])player.dispose();
	for(const launcher of [...launchers])launcher.dispose();
});
window.addEventListener('pageshow',event=>{if(event.persisted)bootstrap();});
