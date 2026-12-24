/**
 * Shared frontend/editor launcher presentation. All dynamic text and image
 * URLs are assigned through DOM APIs. No audio or hidden deck is created.
 */
import { safeUrl } from './engine-media.js?ver=1.1.3';
import { icon } from './engine-view.js?ver=1.1.3';

const hex = value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value : '';
const choice = (value, options, fallback) => options.includes(value) ? value : fallback;
const text = (value, limit) => typeof value === 'string' ? Array.from(value.trim()).slice(0,limit).join('') : '';

/** Choose black or white by relative luminance, maximizing WCAG contrast. */
export function contrastingInk(color) {
	const rgb = [1,3,5].map(i => parseInt(color.slice(i,i+2),16)/255);
	const [r,g,b] = rgb.map(v => v <= .04045 ? v/12.92 : ((v+.055)/1.055)**2.4);
	return .2126*r + .7152*g + .0722*b >= Math.sqrt(.0525)-.05 ? '#000000' : '#ffffff';
}

/** The rules originate in Blocks::launcher_rules; player radius is not read. */
export function launcherSettings(input, accent) {
	const rules = input.rules, defaults = rules.defaults;
	const size = Number.isInteger(input.artSize) && input.artSize >= rules.artMin &&
		input.artSize <= rules.artMax && (input.artSize-rules.artMin)%rules.artStep === 0 ? input.artSize : defaults.artSize;
	const color = hex(input.color) || accent;
	return {
		type: choice(input.type,rules.types,defaults.type),
		text: text(input.text,rules.textMax) || defaults.text,
		size: choice(input.size,rules.sizes,defaults.size),
		radius: choice(input.radius,rules.radii,defaults.radius),
		artStyle: choice(input.artStyle,rules.artStyles,defaults.artStyle),
		artSize: size,
		position: choice(input.position,rules.positions,defaults.position),
		showStatus: input.showStatus !== false,
		color, ink: contrastingInk(color), accent, accentInk: contrastingInk(accent),
		imageUrl: safeUrl(input.imageUrl), brandUrl: safeUrl(input.brandUrl), labels: rules.labels,
	};
}

export function createLauncherView(root, settings, source, open, signal) {
	const mount = root.querySelector('[data-djroxyplayer-launcher-view]');
	const doc = root.ownerDocument;
	const make = (tag, cls) => {
		const el = doc.createElement(tag); if (cls) el.className = 'djroxyplayer-launcher-'+cls; return el;
	};
	const frame = make('div','frame');
	frame.dataset.position = settings.position;
	const button = make('button',settings.type === 'button' ? 'button' : 'art');
	button.type = 'button';
	button.disabled = !source.available;
	frame.append(button);
	const status = make('p','status');
	status.classList.toggle('djroxyplayer-launcher-status-hidden',!settings.showStatus);
	status.setAttribute('role','status');
	status.setAttribute('aria-live','polite');
	mount.replaceChildren(frame,status);
	button.addEventListener('click', event => { event.stopPropagation(); if (!button.disabled) open(); }, {signal});
	const setMessage = value => { status.textContent = value || ''; };
	const vinyl = settings.artStyle === 'vinyl';
	let face;
	const nameOf = name => text(name,512) || settings.labels.track;
	const setName = name => {
		const label = settings.type === 'button' ? settings.text : '';
		button.setAttribute('aria-label',[label,nameOf(name),settings.labels.open].filter(Boolean).join(' — '));
	};
	if (settings.type === 'button') {
		button.dataset.size = settings.size;
		button.style.setProperty('--djroxyplayer-launcher-bg',settings.color);
		button.style.setProperty('--djroxyplayer-launcher-ink',settings.ink);
		button.style.setProperty('--djroxyplayer-launcher-hover',settings.ink === '#000000' ? 'brightness(1.05)' : 'brightness(.91)');
		button.style.setProperty('--djroxyplayer-launcher-radius',settings.radius+'px');
		const label = make('span','label');
		label.textContent = settings.text;
		button.innerHTML = icon('play',20);
		button.append(label);
		button.insertAdjacentHTML('beforeend',icon('popout',16));
	} else {
		button.dataset.style = settings.artStyle;
		button.style.setProperty('--djroxyplayer-launcher-art-size',settings.artSize+'px');
		button.style.setProperty('--djroxyplayer-launcher-bg',settings.accent);
		button.style.setProperty('--djroxyplayer-launcher-ink',settings.accentInk);
		if (vinyl) {
			const brand = make('img','record');
			brand.alt = ''; brand.decoding = 'async'; brand.src = settings.brandUrl;
			button.append(brand);
		}
		face = make('span',vinyl ? 'record-label' : 'album-face');
		button.append(face);
		const overlay = make('span','play-overlay');
		overlay.innerHTML = icon('play',22);
		button.append(overlay);
	}
	let faceRevision = 0;
	function setSource(name, artwork, previewArtwork = '') {
		setName(name);
		if (!face) return;
		const revision = ++faceRevision;
		// The only allowed blob is an owned preview/metadata object URL passed
		// in memory. Persisted configuration URLs must be HTTP(S).
		const trustedPreview = typeof previewArtwork === 'string' && previewArtwork.startsWith('blob:') ? previewArtwork : safeUrl(previewArtwork);
		const candidates = [...new Set([
			settings.artStyle === 'custom' ? settings.imageUrl : '',
			safeUrl(artwork), trustedPreview,
		].filter(Boolean))];
		const fallback = () => {
			const label = make('span','fallback');
			label.textContent = nameOf(name);
			face.replaceChildren(label);
		};
		fallback();
		const attempt = index => {
			if (signal.aborted || revision !== faceRevision || index >= candidates.length) return;
			const img = make('img','image');
			img.alt = ''; img.decoding = 'async'; img.draggable = false;
			img.addEventListener('load',() => {
				if (!signal.aborted && revision === faceRevision) face.replaceChildren(img);
			},{once:true,signal});
			img.addEventListener('error',() => attempt(index+1),{once:true,signal});
			img.src = candidates[index];
		};
		attempt(0);
	}
	setSource(source.name,source.artwork,source.previewArtwork);
	if (!source.available) setMessage(settings.labels.unavailable);
	return { setMessage, setSource };
}
