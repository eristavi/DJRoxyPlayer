/**
 * Settings-only Design Studio. All transports, waveforms, vinyl and popup
 * behavior use the existing shared player engine.
 */
import { phrase } from './engine-messages.js?ver=1.1.2';
import { mountPlayer, updateStudioAppearance } from './engine.js?ver=1.1.2';
import { resolveAppearance } from './engine-view.js?ver=1.1.2';
import { createDemoPlaylist } from './engine-demo.js?ver=1.1.2';

const studio = document.querySelector('[data-djroxyplayer-studio]');

if (studio) {
	const form = studio.querySelector('[data-djroxyplayer-settings-form]');
	const config = JSON.parse(studio.querySelector('[data-djroxyplayer-studio-config]').textContent);
	const fields = Array.from(form.querySelectorAll('[data-djroxyplayer-field]'));
	const players = {};
	let mode = 'single';
	let draft = resolveAppearance(config.appearance);

	const demo = createDemoPlaylist();
	const sources = {
		single: { tracks: [demo.tracks[0]], playlist: false, name: '' },
		playlist: demo,
	};

	function mount(slot) {
		const source = sources[slot === 'window' ? mode : slot];
		const root = studio.querySelector('[data-djroxyplayer-studio-player="' + slot + '"]');
		players[slot] = mountPlayer(root, { ...source, appearance: draft, popupUrl: config.popupUrl }, {
			studioPreview: true, windowPreview: slot === 'window',
		});
	}

	function readFields() {
		const values = {};
		for (const field of fields) {
			const key = field.dataset.djroxyplayerField;
			if (field.type === 'radio' && !field.checked) continue;
			values[key] = field.type === 'checkbox' ? field.checked :
				['waveHeight', 'cornerRadius'].includes(key) ? Number(field.value) : field.value;
		}
		return resolveAppearance(config.appearance, values);
	}

	function showDraft() {
		draft = readFields();
		for (const button of studio.querySelectorAll('[data-djroxyplayer-swatch]')) {
			button.setAttribute('aria-pressed', String(button.dataset.djroxyplayerSwatch.toLowerCase() === draft.accent.toLowerCase()));
		}
		studio.querySelector('[data-djroxyplayer-accent-value]').textContent = draft.accent.toUpperCase();
		studio.querySelector('[data-djroxyplayer-height-value]').textContent = phrase('pixels',draft.waveHeight);
		studio.style.setProperty('--djroxyplayer-studio-radius', draft.cornerRadius + 'px');
		updateStudioAppearance(draft);
	}

	function writeFields(values) {
		for (const field of fields) {
			const value = values[field.dataset.djroxyplayerField];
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
		if (event.target.matches('[data-djroxyplayer-field]')) showDraft();
	});

	studio.addEventListener('click', event => {
		const button = event.target.closest('button');
		if (!button || !studio.contains(button)) return;
		if (button.hasAttribute('data-djroxyplayer-reset')) {
			writeFields(resolveAppearance(config.defaults));
		} else if (button.hasAttribute('data-djroxyplayer-swatch')) {
			form.querySelector('[data-djroxyplayer-field="accent"]').value = button.dataset.djroxyplayerSwatch.toLowerCase();
			showDraft();
		} else if (button.hasAttribute('data-djroxyplayer-window-mode')) {
			const next = button.dataset.djroxyplayerWindowMode;
			if (!['single', 'playlist'].includes(next) || next === mode) return;
			mode = next;
			for (const item of studio.querySelectorAll('[data-djroxyplayer-window-mode]')) {
				item.setAttribute('aria-pressed', String(item.dataset.djroxyplayerWindowMode === mode));
			}
			mount('window');
		} else if (button.hasAttribute('data-djroxyplayer-open-window')) {
			players.window.transport?.open(players.window);
		}
	});

}
