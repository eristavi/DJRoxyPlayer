/** Independent launcher controller. No hidden audio element or player mount.
 * The composition root supplies the existing shared Sender and owns registration.
 */
import { messageText } from './engine-messages.js?ver=1.0.11';
import { MAX_TRACKS, safeUrl, readLocalMetadata, readRemoteMetadata, DEFAULT_PLAYBACK_VOLUME } from './engine-media.js?ver=1.0.11';
import { appearance } from './engine-view.js?ver=1.0.11';
import { sourceKey } from './engine-popup.js?ver=1.0.11';
import { launcherSettings, createLauncherView } from './engine-launcher.js?ver=1.0.11';
import { clean, displayMetadata, normalizeTrack, releaseTrack, transferTrack } from './engine-tracks.js?ver=1.0.11';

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
export class Launcher {
	constructor(root, config, options, getTransport, unregister) {
		this.root = root;
		this.launchOnly = true;
		this.disposed = false;
		this.playing = false;
		this.time = 0;
		this.life = new AbortController();
		this.transport = getTransport();
		this.unregister = unregister;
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
	setMessage(code) { this.view.setMessage(messageText(code)); }
	snapshot() {
		return {
			key:this.key, playlist:this.playlist, playlistId:this.playlistId, name:this.name,
			cover:this.cover, showName:this.showName, showCover:this.showCover,
			tracks:this.tracks.map(transferTrack), index:this.index, time:0,
			playing:true, launchOnly:true, volume:DEFAULT_PLAYBACK_VOLUME, muted:false, loop:false, shuffle:false,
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
		this.unregister(this);
	}
}

