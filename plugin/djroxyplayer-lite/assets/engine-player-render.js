/** Deck rendering, presentation state and editor updates.
 * Existing player behavior; the mounted Player remains the state owner.
 */
import { t, phrase, trackCount, statusText, messageText } from './engine-messages.js?ver=1.1.1';
import { clamp, safeUrl } from './engine-media.js?ver=1.1.1';
import { $, fmt, icon, rowMarkup, paintCover, drawWave, appearance, paintAppearance, WAVEFORM_VIEW_WIDTH, cls, sel } from './engine-view.js?ver=1.1.1';
import { optional, displayMetadata } from './engine-tracks.js?ver=1.1.1';
import { sourceKey } from './engine-popup.js?ver=1.1.1';

export function setAppearance(player, value, sync, scheme) {
	player.appearance = appearance(value);
	paintAppearance(player.root,player.el,player.appearance,scheme,player.popup);
	if (player.track && player.wave) player.redraw();
	if (sync) player.transport?.appearance?.(player);
}

/** The independent window identifies its collection, not the player brand.
 * The Settings window preview uses the same label. The in-player
 * show-name flag still controls only the separate playlist list heading.
 */
export function updateWindowCaption(player) {
	if (!player.popup && !player.windowPreview) return;
	const caption = $('[data-djroxyplayer-caption]',player.root);
	if (!caption) return;
	const label = player.playlist
		? player.name.trim() || caption.dataset.djroxyplayerPlaylistLabel
		: player.track?.title?.trim() || player.track?.fallbackTitle || caption.dataset.djroxyplayerTrackLabel;
	caption.textContent = label;
	caption.title = label;
}

/** Editor-only consumers may observe automatic metadata without persisting it. */
export function notifyMetadata(player) {
	const t = player.track;
	if (!t || !player.onMetadata || player.disposed) return;
	player.onMetadata({
		autoTitle: t.autoTitle, autoArtist: t.autoArtist, fallbackTitle: t.fallbackTitle,
		artwork: t.embeddedUrl || t.embeddedArtwork || '',
	});
}

/** Update a single preview in place, preserving native transport and time. */
export function setTrackOverrides(player, values = {}) {
	const t = player.track;
	if (!t || !player.audio || player.disposed) return;
	const title = optional(values.titleOverride), artist = optional(values.artistOverride);
	const artwork = safeUrl(values.customArtwork);
	if (t.titleOverride === title && t.artistOverride === artist && t.customArtwork === artwork) return;
	const skipped = t.customArtwork && t.titleOverride !== null && t.artistOverride !== null;
	t.titleOverride = title;
	t.artistOverride = artist;
	t.customArtwork = artwork;
	displayMetadata(t);
	player.title.textContent = t.title;
	player.artist.textContent = t.artist;
	player.updateWindowCaption();
	paintCover(player.coverHolder,t);
	player.updateRow(player.index);
	player.key = sourceKey(player);
	if (skipped && !(artwork && title !== null && artist !== null)) {
		t.metadataChecked = false;
		if (player.visible) player.readMetadata(t);
	}
}

export function setMessage(player, code) {
	player.messageCode = code;
	if (player.message) {
		const value = messageText(code);
		if (player.message.textContent !== value) player.message.textContent = value;
	}
}
export function setStatus(player, code) {
	player.statusCode = code;
	if (player.status) {
		const value = statusText(code);
		if (player.status.textContent !== value) player.status.textContent = value;
	}
}
export function toggleButton(player, name,on) {
	const button=$('[data-djroxyplayer-action="'+name+'"]',player.el);
	if (button) { button.classList.toggle(cls('active'),on); button.setAttribute('aria-pressed',String(on)); }
}
export function updateVolume(player) {
	const button=$('[data-djroxyplayer-action="volume"]',player.el);
	const volume = player.audio.volume;
	const muted = player.audio.muted || (!player.deviceVolumeOnly && volume === 0);
	if (player.deviceVolumeOnly) {
		const restoreFocus = player.el.ownerDocument.activeElement === player.volumeInput;
		player.volumeInput.hidden = true;
		button.setAttribute('aria-describedby',player.deviceVolumeHint.id);
		if (restoreFocus) button.focus();
	}
	const label=t(muted?'unmute':'mute');
	if(player.volumeMuted !== muted || button.getAttribute('aria-label')!==label) {
		player.volumeMuted = muted;
		button.innerHTML=icon(muted?'mute':'volume');
		button.setAttribute('aria-label',label);
	}
	button.title = player.deviceVolumeOnly ? label + ' — ' + t('deviceVolume') : label;
	if(Number(player.volumeInput.value)!==volume)player.volumeInput.value=String(volume);
	const description=phrase(player.audio.muted?'mutedPercent':'volumePercent',Math.round(volume*100));
	if(player.volumeInput.getAttribute('aria-valuetext')!==description)player.volumeInput.setAttribute('aria-valuetext',description);
}

/** Update the collection header without replacing the track rows or audio. */
export function renderCollection(player) {
	if (!player.list) return;
	const name = $(sel('collection-name'),player.el);
	name.textContent = player.name || t('playlist');
	name.hidden = !player.showName;
	const record = $(sel('collection-record'),player.el);
	record.hidden = !player.showCover;
	const label = $(sel('collection-label'),record);
	label.hidden = !player.cover;
	if (player.showCover && player.cover) {
		if (label.getAttribute('src') !== player.cover) {
			label.onerror = () => { label.hidden = true; };
			label.onload = () => { label.hidden = !player.showCover || !player.cover; };
			label.src = player.cover;
		}
		if (label.complete && label.naturalWidth === 0) label.hidden = true;
	} else {
		label.removeAttribute('src');
		label.hidden = true;
	}
	$(sel('collection-count'),player.el).textContent = trackCount(player.tracks.length);
}

export function setPlaylistDisplay(player, values = {}, sync = true) {
	if (!player.playlist || !values || typeof values !== 'object' || player.disposed) return;
	if (typeof values.showName === 'boolean') player.showName = values.showName;
	if (typeof values.showCover === 'boolean') player.showCover = values.showCover;
	if (typeof values.shuffle === 'boolean') {
		player.shuffle = values.shuffle;
		player.toggleButton('shuffle',player.shuffle);
	}
	player.renderCollection();
	if (sync) player.transport?.appearance?.(player);
}

export function renderList(player) {
	if (!player.list) return;
	player.renderCollection();
	player.list.innerHTML=player.tracks.map(rowMarkup).join('');
	player.rows=Array.from(player.list.children);
	player.rowArtworkReady = new WeakSet();
	// Cache references to the original row nodes; never replace the rows on
	// a play/pause, metadata update or track change.
	player.rowViews = player.rows.map(row => ({
		number: $(sel('track-no'),row),
		title: $(sel('list-title'),row),
		artist: $(sel('list-artist'),row),
		time: $(sel('list-time'),row),
		play: $(sel('row-play'),row),
		cover: $(sel('mini-cover'),row),
		playing: null,
	}));
	player.rows.forEach((_,i)=>player.updateRow(i));
}

export function updateRow(player, index) {
	const row=player.rows?.[index], t=player.tracks[index], view=player.rowViews?.[index];
	if (!row || !t || !view) return;
	const selected=index===player.index, playing=selected&&player.playing;
	row.classList.toggle(cls('selected'),selected);
	row.classList.toggle(cls('is-playing'),playing);
	if(selected) row.setAttribute('aria-current','true');
	else row.removeAttribute('aria-current');
	row.disabled = !t.url;
	const label=phrase(!t.url?'rowUnavailable':playing?'rowPause':'rowPlay',t.title||t.fallbackTitle);
	const accessible = [label,t.artist,Number.isFinite(t.duration)&&t.duration>0?fmt(t.duration):''].filter(Boolean).join(', ');
	if (row.getAttribute('aria-label') !== accessible) row.setAttribute('aria-label',accessible);
	if (view.playing !== playing) {
		view.number.innerHTML=playing?icon('logo',15):String(index+1).padStart(2,'0');
		view.play.innerHTML=icon(playing?'pause':'play',15);
		view.playing=playing;
	}
	if (view.title.textContent !== t.title) view.title.textContent=t.title;
	if (view.artist.textContent !== t.artist) view.artist.textContent=t.artist;
	const duration = fmt(t.duration);
	if (view.time.textContent !== duration) view.time.textContent=duration;
	// Keep the full accessible row geometry. An unvisited off-screen row
	// needs neither an image node nor SVG label measurement. Selected and
	// previously revealed rows are updated immediately.
	if (!player.deferRowArtwork || selected || player.rowArtworkReady.has(row)) {
		player.rowArtworkReady.add(row);
		paintCover(view.cover,t);
	}
}

export function renderTrack(player) {
	const t=player.track;
	player.cancelScratchPreload();
	player.cancelAnalysis();
	player.title.textContent=t.title;
	player.artist.textContent=t.artist;
	player.updateWindowCaption();
	paintCover(player.coverHolder,t);
	$(sel('format'),player.el).textContent=t.format;
	player.setStatus(t.demo?'statusDemo':t.url?(t.peaks?'statusAudio':'statusProgress'):'statusUnavailable');
	player.setMessage(t.url?'':'sourceUnavailable');
	player.playButton.disabled=!t.url;
	player.audio.pause();
	player.audio.preload=player.visible||player.popup?'metadata':'none';
	if(t.url) player.audio.src=t.url;
	else player.audio.removeAttribute('src');
	player.audio.load();
	player.redraw();
	player.refreshPlay();
	player.notifyMetadata();
	if (player.visible) player.readMetadata(t);
}

export function redraw(player) {
	// Theme, accent, height and corner adjustments use CSS. Rebuild the
	// waveform SVG only when its actual geometry or signal data changes.
	const peaks=player.track.peaks,style=player.appearance.waveStyle;
	if(!player.progressClip||player.drawnPeaks!==peaks||player.drawnWaveStyle!==style) {
		drawWave(player.wave,player.track,player.id,style);
		player.progressClip=$(sel('progress-clip'),player.wave);
		player.drawnPeaks=peaks;player.drawnWaveStyle=style;
		player.lastProgress=null;
	}
	player.refreshTime();
}

export function refreshTime(player) {
	if (!player.audio || player.disposed) return;
	const dur=player.duration,pos=player.time,pct=Number.isFinite(dur)&&dur>0?clamp(pos/dur,0,1):0;
	const seekable=Number.isFinite(dur)&&dur>0&&!!player.track.url;
	// Native time and smooth progress are still sampled each frame. Only
	// rebuild formatted clock/ARIA phrases when a displayed second changes.
	const elapsedSecond = Number.isFinite(pos) ? Math.max(0,Math.floor(pos)) : null;
	const totalSecond = Number.isFinite(dur) ? Math.max(0,Math.floor(dur)) : null;
	let labels = player.timeLabels;
	if (!labels || labels.elapsedSecond !== elapsedSecond || labels.totalSecond !== totalSecond || labels.seekable !== seekable) {
		const elapsed = fmt(pos), total = fmt(dur);
		labels = player.timeLabels = {elapsedSecond,totalSecond,seekable,elapsed,total,
			description:seekable?phrase('timePosition',elapsed,total):t('positionUnavailable')};
	}
	const {elapsed,total,description} = labels;
	if(player.elapsed.textContent!==elapsed) player.elapsed.textContent=elapsed;
	if(player.total.textContent!==total) player.total.textContent=total;
	const percent=String(Math.round(pct*100));
	if(player.vinyl.getAttribute('aria-valuenow')!==percent)player.vinyl.setAttribute('aria-valuenow',percent);
	const unavailable=String(!seekable);
	if(player.vinyl.getAttribute('aria-disabled')!==unavailable)player.vinyl.setAttribute('aria-disabled',unavailable);
	if(player.vinyl.getAttribute('aria-valuetext')!==description) player.vinyl.setAttribute('aria-valuetext',description);
	const seekValue=String(Math.round(pct*1000));
	if(player.seekInput.value!==seekValue)player.seekInput.value=seekValue;
	if (player.seekInput.disabled === seekable) player.seekInput.disabled=!seekable;
	if(player.seekInput.getAttribute('aria-valuetext')!==description) player.seekInput.setAttribute('aria-valuetext',description);
	if(player.lastProgress!==pct) {
		player.progressClip?.setAttribute('width',String(pct*WAVEFORM_VIEW_WIDTH));
		player.playhead.style.left=(pct*100)+'%';
		player.lastProgress=pct;
	}
}

export function refreshPlay(player) {
	if (!player.audio || player.disposed) return;
	const value=t(player.playing?'pause':'play');
	player.el.classList.toggle(cls('is-playing'),player.playing);
	if(player.renderedPlaying !== player.playing || player.playButton.getAttribute('aria-label')!==value) {
		player.renderedPlaying = player.playing;
		player.playButton.innerHTML=icon(player.playing?'pause':'play',22);
		player.playButton.setAttribute('aria-label',value);
		player.playButton.title=value;
	}
	player.updateRow(player.index);
}
