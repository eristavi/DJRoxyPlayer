/**
 * Settings-only Design Studio. All transports, waveforms, vinyl and popup
 * behavior use the existing shared player engine.
 */
import { mountPlayer, localTrack, updateStudioAppearance } from './engine.js?ver=0.0.5';
import { resolveAppearance } from './engine-view.js?ver=0.0.5';
import { N, MAX_TRACKS } from './engine-media.js?ver=0.0.5';

const studio = document.querySelector('[data-roxyplayer-studio]');

if (studio) {
	const form = studio.querySelector('[data-roxyplayer-settings-form]');
	const config = JSON.parse(studio.querySelector('[data-roxyplayer-studio-config]').textContent);
	const fields = Array.from(form.querySelectorAll('[data-roxyplayer-field]'));
	const players = {};
	let mode = 'single';
	let draft = resolveAppearance(config.appearance);

	// Generate tiny, silent PCM recordings in the browser, not in the database
	// or Media Library. The illustrative peaks are marked demo-only. Native
	// transport and seeking still operate on the actual local silent files.
	function silentFile(title, seconds) {
		const rate = 8000, size = rate * seconds * 2;
		const buffer = new ArrayBuffer(44 + size);
		const bytes = new DataView(buffer);
		function chars(offset, value) {
			for (let i = 0; i < value.length; i++) bytes.setUint8(offset + i, value.charCodeAt(i));
		}
		chars(0, 'RIFF'); bytes.setUint32(4, 36 + size, true);
		chars(8, 'WAVE'); chars(12, 'fmt '); bytes.setUint32(16, 16, true);
		bytes.setUint16(20, 1, true); bytes.setUint16(22, 1, true);
		bytes.setUint32(24, rate, true); bytes.setUint32(28, rate * 2, true);
		bytes.setUint16(32, 2, true); bytes.setUint16(34, 16, true);
		chars(36, 'data'); bytes.setUint32(40, size, true);
		return new File([buffer], title + '.wav', { type: 'audio/wav', lastModified: 0 });
	}

	function demoPeaks(seed) {
		return Array.from({ length: N }, (_, i) => {
			const envelope = .46 + .30 * Math.sin(i * .041 + seed) + .12 * Math.cos(i * .16 + seed);
			const detail = .25 + .75 * Math.abs(Math.sin(i * 1.41 + seed) * Math.cos(i * .31 + seed * .5));
			return Math.max(.07, Math.min(1, (.17 + Math.abs(envelope)) * detail));
		});
	}

	const samples = ['Sunset Sessions, Vol. 01', 'After Hours', 'Coastal Frequencies', 'The Vinyl Selection'].map((title, index) => {
		const duration = 16 + index * 4;
		return {
			...localTrack(silentFile(title, duration)), demo: true, duration,
			autoTitle: title, autoArtist: 'DJ ROXY', format: 'DEMO', peaks: demoPeaks(index + 1),
		};
	});

	const sources = {
		single: { tracks: [samples[0]], playlist: false, name: '' },
		playlist: { tracks: samples, playlist: true, name: 'The DJ ROXY collection' },
	};

	function mount(slot) {
		const source = sources[slot === 'window' ? mode : slot];
		const root = studio.querySelector('[data-roxyplayer-studio-player="' + slot + '"]');
		players[slot] = mountPlayer(root, { ...source, appearance: draft, popupUrl: config.popupUrl }, {
			studioPreview: true, windowPreview: slot === 'window',
		});
	}

	function readFields() {
		const values = {};
		for (const field of fields) {
			const key = field.dataset.roxyplayerField;
			if (field.type === 'radio' && !field.checked) continue;
			values[key] = field.type === 'checkbox' ? field.checked :
				['waveHeight', 'cornerRadius'].includes(key) ? Number(field.value) : field.value;
		}
		return resolveAppearance(config.appearance, values);
	}

	function showDraft() {
		draft = readFields();
		for (const button of studio.querySelectorAll('[data-roxyplayer-swatch]')) {
			button.setAttribute('aria-pressed', String(button.dataset.roxyplayerSwatch.toLowerCase() === draft.accent.toLowerCase()));
		}
		studio.querySelector('[data-roxyplayer-accent-value]').textContent = draft.accent.toUpperCase();
		studio.querySelector('[data-roxyplayer-height-value]').textContent = draft.waveHeight + ' px';
		studio.style.setProperty('--roxyplayer-studio-radius', draft.cornerRadius + 'px');
		updateStudioAppearance(draft);
	}

	function writeFields(values) {
		for (const field of fields) {
			const value = values[field.dataset.roxyplayerField];
			if (field.type === 'radio') field.checked = String(value) === field.value;
			else if (field.type === 'checkbox') field.checked = value;
			else field.value = String(value).toLowerCase();
		}
		showDraft();
	}

	for (const slot of ['single', 'playlist', 'window']) mount(slot);
	showDraft();

	// Input covers the range and color picker as well as native radio/switch changes.
	form.addEventListener('input', event => {
		if (event.target.matches('[data-roxyplayer-field]')) showDraft();
	});

	studio.addEventListener('click', event => {
		const button = event.target.closest('button');
		if (!button || !studio.contains(button)) return;
		if (button.hasAttribute('data-roxyplayer-reset')) {
			writeFields(resolveAppearance(config.defaults));
		} else if (button.hasAttribute('data-roxyplayer-swatch')) {
			form.querySelector('[data-roxyplayer-field="accent"]').value = button.dataset.roxyplayerSwatch.toLowerCase();
			showDraft();
		} else if (button.hasAttribute('data-roxyplayer-load-source')) {
			studio.querySelector('[data-roxyplayer-local-source="' + button.dataset.roxyplayerLoadSource + '"]').click();
		} else if (button.hasAttribute('data-roxyplayer-window-mode')) {
			const next = button.dataset.roxyplayerWindowMode;
			if (!['single', 'playlist'].includes(next) || next === mode) return;
			mode = next;
			for (const item of studio.querySelectorAll('[data-roxyplayer-window-mode]')) {
				item.setAttribute('aria-pressed', String(item.dataset.roxyplayerWindowMode === mode));
			}
			mount('window');
		} else if (button.hasAttribute('data-roxyplayer-open-window')) {
			players.window.transport?.open(players.window);
		}
	});

	for (const slot of ['single', 'playlist']) {
		const input = studio.querySelector('[data-roxyplayer-local-source="' + slot + '"]');
		input.addEventListener('change', () => {
			const selected = Array.from(input.files).slice(0, slot === 'single' ? 1 : MAX_TRACKS);
			if (!selected.length) return;
			sources[slot] = {
				tracks: selected.map(localTrack), playlist: slot === 'playlist',
				name: slot === 'playlist' ? 'Local playlist' : '',
			};
			mount(slot);
			if (mode === slot) mount('window');
			input.value = '';
		});
	}
}
