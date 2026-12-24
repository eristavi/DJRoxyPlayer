/** Validated appearance and existing color/contrast calculations.
 * Values, property names and geometry are preserved from the approved deck.
 */
import { APPEARANCE_DEFAULTS, THEMES, WAVE_STYLES, PLAYER_RADII, WAVE_HEIGHT_MIN, WAVE_HEIGHT_MAX, WAVE_HEIGHT_STEP } from './contract.js?ver=1.1.3';

// BEGIN GENERATED DJROXYPLAYER PLAYER PALETTES
export const palettes = {
  "dark": {
    "player-bg": "#17191d",
    "player-deep": "#111317",
    "player-surface": "#22252a",
    "player-line": "#34373f",
    "player-text": "#f8f8fa",
    "player-muted": "#a8abb5",
    "wave-idle": "#555963",
    "player-hover": "#2b2e34"
  },
  "light": {
    "player-bg": "#ffffff",
    "player-deep": "#f7f7f8",
    "player-surface": "#ededf0",
    "player-line": "#dfe0e4",
    "player-text": "#191b20",
    "player-muted": "#60636e",
    "wave-idle": "#c3c6cd",
    "player-hover": "#e9eaed"
  }
};
// END GENERATED DJROXYPLAYER PLAYER PALETTES
function rgb(hex) {
	return [parseInt(hex.slice(1,3),16), parseInt(hex.slice(3,5),16), parseInt(hex.slice(5,7),16)];
}
function luminance(a) {
	return a.map(v => {
		v /= 255;
		return v<=.04045 ? v/12.92 : ((v+.055)/1.055)**2.4;
	}).reduce((n,v,i) => n+v*[.2126,.7152,.0722][i],0);
}
function adaptWave(hex, light) {
	const color = rgb(hex), bg = rgb(palettes[light ? 'light' : 'dark']['player-bg']), L = luminance(bg);
	let c = color;
	for (let i=0; i<30; i++) {
		const l = luminance(c), r = (Math.max(l,L)+.05)/(Math.min(l,L)+.05);
		if (r>=4.5) break;
		c = c.map(v => Math.round(light ? v*.90 : v+(255-v)*.12));
	}
	return '#'+c.map(v=>v.toString(16).padStart(2,'0')).join('');
}

export const defaults = Object.freeze({
	...APPEARANCE_DEFAULTS, accent: APPEARANCE_DEFAULTS.accent.toLowerCase(),
});

/** Keep sparse, typed overrides; an invalid property inherits rather than
 * replacing another valid setting. This mirrors Settings::sanitize_overrides. */
export function appearanceOverrides(input = {}) {
	const a = input && typeof input === 'object' && !Array.isArray(input) ? { ...input } : {};
	const out = {};
	if (THEMES.includes(a.theme)) out.theme = a.theme;
	if (typeof a.accent === 'string' && /^#[\da-f]{6}$/i.test(a.accent) && a.accent.length === 7) out.accent = a.accent.toLowerCase();
	if (WAVE_STYLES.includes(a.waveStyle)) out.waveStyle = a.waveStyle;
	if (Number.isInteger(a.waveHeight) && a.waveHeight >= WAVE_HEIGHT_MIN && a.waveHeight <= WAVE_HEIGHT_MAX && a.waveHeight % WAVE_HEIGHT_STEP === 0) out.waveHeight = a.waveHeight;
	if (PLAYER_RADII.includes(a.cornerRadius)) out.cornerRadius = a.cornerRadius;
	if (typeof a.showArtwork === 'boolean') out.showArtwork = a.showArtwork;
	if (typeof a.showBranding === 'boolean') out.showBranding = a.showBranding;
	return out;
}

/** Shared precedence for previews: individual property, global, default. */
export function resolveAppearance(global = {}, overrides = {}) {
	return { ...defaults, ...appearanceOverrides(global), ...appearanceOverrides(overrides) };
}

export function appearance(input = {}) {
	return resolveAppearance(input);
}

export function paintAppearance(root, deck, a, media, popup) {
	const effective = a.theme === 'auto' ? (media.matches ? 'dark' : 'light') : a.theme;
	for (const [k,v] of Object.entries(palettes[effective])) root.style.setProperty('--djroxyplayer-'+k,v);
	root.style.setProperty('--djroxyplayer-accent',a.accent);
	const ink=luminance(rgb(a.accent))>=Math.sqrt(.0525)-.05?'#000000':'#ffffff';
	root.style.setProperty('--djroxyplayer-accent-ink',ink);
	root.style.setProperty('--djroxyplayer-accent-hover',ink==='#000000'?'brightness(1.05)':'brightness(.91)');
	root.style.setProperty('--djroxyplayer-wave-fill',adaptWave(a.accent,effective==='light'));
	root.style.setProperty('--djroxyplayer-wave-height',a.waveHeight+'px');
	root.style.setProperty('--djroxyplayer-radius',a.cornerRadius+'px');
	deck.classList.toggle('djroxyplayer-light',effective==='light');
	deck.classList.toggle('djroxyplayer-hide-art',!a.showArtwork);
	deck.classList.toggle('djroxyplayer-show-brand',a.showBranding);
	if (popup) {
		root.style.colorScheme=effective;
		const theme = root.ownerDocument.querySelector('meta[name="theme-color"]');
		const scheme = root.ownerDocument.querySelector('meta[name="color-scheme"]');
		if (theme) theme.content=palettes[effective]['player-bg'];
		if (scheme) scheme.content=effective;
	}
}
