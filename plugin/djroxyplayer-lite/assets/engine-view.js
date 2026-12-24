/**
 * Shared presentation from Baseline 01. Static approved markup and SVGs only.
 * Dynamic strings are escaped or set through textContent.
 */
import { t } from './engine-messages.js?ver=1.1.1';
import { N } from './engine-media.js?ver=1.1.1';
export const WAVEFORM_VIEW_WIDTH = 720;
export const cls = name => 'djroxyplayer-' + name;
export const sel = name => '.' + cls(name);
export const $ = (selector, root) => root.querySelector(selector);
export const esc = (x) => String(x ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function fmt(n) {
	if (!Number.isFinite(n)) return '--:--';
	n = Math.max(0, Math.floor(n));
	const h = Math.floor(n/3600), m = Math.floor(n%3600/60), s = n%60;
	return (h ? h+':'+String(m).padStart(2,'0') : m)+':'+String(s).padStart(2,'0');
}
const icons = {
  "logo": "<path d=\"M3 10v4m4-8v12m5-15v18m5-14v10m4-7v4\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.3\" stroke-linecap=\"round\"/>",
  "play": "<path d=\"M8 5.2a1 1 0 0 1 1.5-.85l11 6.8a1 1 0 0 1 0 1.7l-11 6.8A1 1 0 0 1 8 18.8Z\" fill=\"currentColor\" stroke=\"none\"/>",
  "pause": "<rect x=\"6\" y=\"4.5\" width=\"4\" height=\"15\" rx=\"1\" fill=\"currentColor\" stroke=\"none\"/><rect x=\"14\" y=\"4.5\" width=\"4\" height=\"15\" rx=\"1\" fill=\"currentColor\" stroke=\"none\"/>",
  "volume": "<path d=\"M4 9h4l5-4v14l-5-4H4zM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
  "mute": "<path d=\"M4 9h4l5-4v14l-5-4H4zm12 0 5 6m0-6-5 6\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
  "back": "<path d=\"M3 10a9 9 0 1 1 3 8M3 4v6h6\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><text x=\"12.5\" y=\"14.8\" font-family=\"Arial,sans-serif\" font-size=\"7.6\" font-weight=\"bold\" text-anchor=\"middle\" fill=\"currentColor\">10</text>",
  "forward": "<path d=\"M21 10a9 9 0 1 0-3 8m3-14v6h-6\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><text x=\"11.5\" y=\"14.8\" font-family=\"Arial,sans-serif\" font-size=\"7.6\" font-weight=\"bold\" text-anchor=\"middle\" fill=\"currentColor\">10</text>",
  "next": "<path d=\"m5 5 12 7-12 7zm14 0v14\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/>",
  "prev": "<path d=\"m19 5-12 7 12 7zM5 5v14\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/>",
  "repeat": "<path d=\"m17 2 4 4-4 4m4-4H7a4 4 0 0 0-4 4v1m4 11-4-4 4-4m-4 4h14a4 4 0 0 0 4-4v-1\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
  "shuffle": "<path d=\"M3 6h3c5 0 7 12 12 12h3m-4-4 4 4-4 4M3 18h3c1.7 0 3-1.6 4-3.5M14 9.5C15 7.5 16.3 6 18 6h3m-4-4 4 4-4 4\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
  "upload": "<path d=\"M12 16V4m-5 5 5-5 5 5M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
  "check": "<path d=\"m5 12 4 4L19 6\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
  "plus": "<path d=\"M12 5v14M5 12h14\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\"/>",
  "sun": "<circle cx=\"12\" cy=\"12\" r=\"4\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\"/><path d=\"M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2\" stroke=\"currentColor\" fill=\"none\" stroke-width=\"1.6\" stroke-linecap=\"round\"/>",
  "moon": "<path d=\"M20 15.4A9 9 0 0 1 8.6 4a9 9 0 1 0 11.4 11.4Z\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linejoin=\"round\"/>",
  "monitor": "<rect x=\"3\" y=\"4\" width=\"18\" height=\"13\" rx=\"2\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\"/><path d=\"M12 17v4m-4 0h8\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\"/>",
  "sliders": "<path d=\"M4 6h16M4 12h16M4 18h16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\"/><circle cx=\"9\" cy=\"6\" r=\"2\" fill=\"white\" stroke=\"currentColor\" stroke-width=\"1.6\"/><circle cx=\"15\" cy=\"12\" r=\"2\" fill=\"white\" stroke=\"currentColor\" stroke-width=\"1.6\"/><circle cx=\"8\" cy=\"18\" r=\"2\" fill=\"white\" stroke=\"currentColor\" stroke-width=\"1.6\"/>",
  "info": "<circle cx=\"12\" cy=\"12\" r=\"9\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\"/><path d=\"M12 11v5m0-8h.01\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\"/>",
  "file": "<path d=\"M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6M10 15h.01\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
  "popout": "<path d=\"M13 4h7v7m0-7L10 14m8-1v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h6\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>"
};
export const icon = (name,size=18) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${icons[name] || ''}</svg>`;
const button = (name,label,cls='') => `<button class="djroxyplayer-icon-btn${cls?' djroxyplayer-'+cls:''}" type="button" data-djroxyplayer-action="${name}" aria-label="${esc(label)}" title="${esc(label)}">${icon(name)}</button>`;

/** Join exact fragments: no formatting whitespace is added to the DOM. */
export function markup(id, playlist, popup = false) {
	return [
		`<div class="djroxyplayer-player-main">`,
		`<div class="djroxyplayer-track-header">`,
		`<div class="djroxyplayer-art" role="slider" tabindex="0"`,
		` aria-label="${esc(t('jogLabel'))}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" title="${esc(t('jogTitle'))}">`,
		`<svg class="djroxyplayer-vinyl-svg" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><defs>`,
		`<radialGradient id="${id}-vinylCore" cx="50%" cy="50%" r="58%"><stop offset="0%" stop-color="#484d58"/>`,
		`<stop offset="7%" stop-color="#0e1014"/><stop offset="30%" stop-color="#181b22"/>`,
		`<stop offset="58%" stop-color="#06070a"/><stop offset="82%" stop-color="#1b1f26"/><stop offset="100%" stop-color="#0a0b0f"/>`,
		`</radialGradient></defs><circle cx="50" cy="50" r="49" fill="url(#${id}-vinylCore)"/>`,
		`<circle cx="50" cy="50" r="41" fill="none" stroke="#ffffff14" stroke-width="7" stroke-dasharray="1 4"/><circle cx="50" cy="50" r="33" fill="none" stroke="#ffffff12" stroke-width="1.8"/>`,
		`<circle cx="50" cy="50" r="23" fill="none" stroke="#ffffff10" stroke-width="1.5"/><circle cx="50" cy="50" r="7" fill="#d9dbe0"/><circle cx="50" cy="50" r="2.2" fill="#090b0f"/>`,
		`</svg><span class="djroxyplayer-art-disc"></span>`,
		`<span class="djroxyplayer-art-cover"><span class="djroxyplayer-art-label"></span></span><span class="djroxyplayer-art-index"></span></div>`,
		`<div class="djroxyplayer-track-info"><div class="djroxyplayer-track-kicker">${esc(t(playlist?'collectionKicker':'featuredKicker'))}</div>`,
		`<h3 class="djroxyplayer-track-title"></h3><div class="djroxyplayer-track-artist"></div></div>`,
		`<button type="button" class="djroxyplayer-play-primary" data-djroxyplayer-action="play" aria-label="${esc(t('play'))}" title="${esc(t('play'))}">${icon('play',22)}</button></div>`,
		`<div class="djroxyplayer-wave-wrap"><svg class="djroxyplayer-wave-svg" viewBox="0 0 ${WAVEFORM_VIEW_WIDTH} 100" preserveAspectRatio="none" aria-hidden="true"></svg>`,
		`<span class="djroxyplayer-playhead"></span>`,
		`<input class="djroxyplayer-seek" type="range" min="0" max="1000" value="0" step="1" aria-label="${esc(t('position'))}"></div>`,
		`<div class="djroxyplayer-times"><span class="djroxyplayer-elapsed">0:00</span><span class="djroxyplayer-duration">0:00</span></div></div>`,
		`<div class="djroxyplayer-live-message" role="status" aria-live="polite"></div>`,
		`<div class="djroxyplayer-control-bar"><div class="djroxyplayer-control-group">`,
		`${playlist?button('prev',t('previous')):button('back',t('back'),'jump-btn')}${playlist?button('next',t('next')):button('forward',t('forward'),'jump-btn')}`,
		`<span class="djroxyplayer-tiny-divider"></span>`,
		`<div class="djroxyplayer-volume-group">${button('volume',t('mute'))}`,
		`<input class="djroxyplayer-volume" type="range" min="0" max="1" step="0.01" aria-label="${esc(t('volume'))}">`,
		popup ? `<span id="${id}-device-volume" class="djroxyplayer-device-volume-hint" hidden>${esc(t('deviceVolume'))}</span>` : '',
		`</div></div>`,
		`<div class="djroxyplayer-control-group"><span class="djroxyplayer-status"></span>${playlist?button('shuffle',t('shuffle')):''}`,
		`${button('repeat',t('repeat'))}${!popup?button('popout',t('popout'),'popout-icon'):''}`,
		`<span class="djroxyplayer-format"></span><span class="djroxyplayer-credit">${icon('logo',15)} DJRoxy Player</span></div></div>`,
		`${playlist?`<div class="djroxyplayer-playlist-head"><span class="djroxyplayer-collection-record" aria-hidden="true" hidden><img class="djroxyplayer-collection-label" alt="" decoding="async" hidden></span><span class="djroxyplayer-collection-name">${esc(t('playlist'))}</span><span class="djroxyplayer-collection-count"></span></div><div class="djroxyplayer-track-list" aria-label="${esc(t('playlistTracks'))}"></div>`:''}`,
		`<audio preload="metadata"></audio>`,
	].join('');
}

export function rowMarkup(t, i) {
	return [
		`<button type="button" class="djroxyplayer-track-row" data-djroxyplayer-action="track" data-djroxyplayer-index="${i}">`,
		`<span class="djroxyplayer-track-no"></span><span class="djroxyplayer-mini-art" aria-hidden="true">`,
		`<svg class="djroxyplayer-mini-vinyl" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><circle cx="50" cy="50" r="49" fill="#0c0e12"/>`,
		`<circle cx="50" cy="50" r="40" fill="none" stroke="#ffffff15" stroke-width="7" stroke-dasharray="1 4"/>`,
		`<circle cx="50" cy="50" r="23" fill="none" stroke="#ffffff12" stroke-width="1.5"/><circle cx="50" cy="50" r="8" fill="#d9dbe0"/><circle cx="50" cy="50" r="2.3" fill="#090b0f"/>`,
		`</svg><span class="djroxyplayer-mini-cover djroxyplayer-art-local"></span></span>`,
		`<span class="djroxyplayer-list-info"><span class="djroxyplayer-list-title">${esc(t.title)}</span>`,
		`<span class="djroxyplayer-list-artist">${esc(t.artist)}</span></span>`,
		`<span class="djroxyplayer-list-time"></span><span class="djroxyplayer-row-play"></span></button>`,
	].join('');
}

export { paintCover } from './engine-artwork.js?ver=1.1.1';

export function drawWave(wave, t, id, waveStyle) {
	const uid = id + '-clip';
	let base = '', played = '';
	if (!t.peaks) {
		base = `<rect class="djroxyplayer-wave-idle" x="0" y="48" width="${WAVEFORM_VIEW_WIDTH}" height="4" rx="2"/>`;
		played = `<rect class="djroxyplayer-wave-fill" x="0" y="48" width="${WAVEFORM_VIEW_WIDTH}" height="4" rx="2"/>`;
	} else if (waveStyle === 'line') {
		const coords = t.peaks.map((v, i) =>
			`${(i/(N-1)*WAVEFORM_VIEW_WIDTH).toFixed(2)},${(50+(i%2===0?-1:1)*v*43).toFixed(2)}`
		).join(' ');
		base = `<polyline class="djroxyplayer-wave-line" points="${coords}"/>`;
		played = `<polyline class="djroxyplayer-wave-line djroxyplayer-played" points="${coords}"/>`;
	} else {
		const shapes = t.peaks.map((v, i) => {
			const h = Math.max(2, v*92);
			return `<rect x="${i*4+.4}" y="${(50-h/2).toFixed(2)}" width="2.65" height="${h.toFixed(2)}" rx="${waveStyle==='rounded'?1.325:.2}"/>`;
		}).join('');
		base = `<g class="djroxyplayer-wave-idle">${shapes}</g>`;
		played = `<g class="djroxyplayer-wave-fill">${shapes}</g>`;
	}
	wave.innerHTML = [
		`<defs><clipPath id="${uid}">`,
		'<rect class="djroxyplayer-progress-clip" x="0" y="0" width="0" height="100"/>',
		'</clipPath></defs>',
		base,
		`<g clip-path="url(#${uid})">${played}</g>`,
	].join('');
}

export { palettes, defaults, appearanceOverrides, resolveAppearance, appearance, paintAppearance } from './engine-appearance.js?ver=1.1.1';
