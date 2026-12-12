/**
 * Native Single Player Gutenberg editor. WordPress supplies React, media,
 * InspectorControls, toolbar, alignment and the authenticated REST client.
 * The player itself is the existing shared ES-module engine.
 */
/* global roxyplayerBlockConfig, wp */
(() => {
	'use strict';
	const config = roxyplayerBlockConfig;
	const { createElement: h, Fragment, useState, useEffect, useRef } = wp.element;
	const { registerBlockType } = wp.blocks;
	const { useBlockProps, InspectorControls, BlockControls, MediaUpload, MediaUploadCheck } = wp.blockEditor;
	const { PanelBody, Button, ToolbarGroup, ToolbarButton, TextControl, SelectControl, RangeControl, CheckboxControl, Modal, Notice, Spinner } = wp.components;
	const { __, _n, sprintf } = wp.i18n;
	const tr = (message) => __(message, 'roxyplayer-lite');
	const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
	const id = (value) => Number.isSafeInteger(Number(value)) && Number(value) > 0 ? Number(value) : 0;
	let enginePromise;
	let demoPromise;

	function loadEngine() {
		if (!enginePromise) enginePromise = import(config.engineUrl).catch(error => { enginePromise = null; throw error; });
		return enginePromise;
	}

	function loadDemo() {
		if (!demoPromise) demoPromise = import(config.demoUrl).then(module => module.createDemoTrack())
			.catch(error => { demoPromise = null; throw error; });
		return demoPromise;
	}

	function filename(url) {
		try {
			const name = new URL(url).pathname.split('/').pop();
			return decodeURIComponent(name || '') || tr('Audio recording');
		} catch {
			return tr('Audio recording');
		}
	}

	function directUrl(value) {
		const trimmed = value.trim();
		if (!trimmed || trimmed.length > 4096 || /[\u0000-\u0020\\]/.test(trimmed)) return '';
		try {
			const url = new URL(trimmed);
			return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.href : '';
		} catch { return ''; }
	}

	function MediaButton({ type, value, onSelect, toolbar = false, disabled = false, label }) {
		const render = ({ open }) => toolbar
			? h(ToolbarButton, { onClick: open, disabled, label }, label)
			: h(Button, { variant: 'secondary', onClick: open, disabled, className: 'roxyplayer-block-media-button', icon: type === 'audio' ? 'upload' : undefined }, label);
		return h(MediaUploadCheck, {
			fallback: toolbar ? null : h(Button, { variant: 'secondary', disabled: true }, label),
		}, h(MediaUpload, { allowedTypes: [type], multiple: false, value: value || undefined, onSelect, render }));
	}

	function URLDialog({ value, close, commit }) {
		const [draft, setDraft] = useState(value || '');
		const [error, setError] = useState('');
		function submit(event) {
			event.preventDefault();
			const url = directUrl(draft);
			if (!url) {
				setError(tr('Enter a direct HTTP(S) audio URL without a username or password.'));
				return;
			}
			commit(url);
		}
		return h(Modal, { title: tr('Add audio from URL'), onRequestClose: close, className: 'roxyplayer-block-url-modal' },
			h('form', { onSubmit: submit },
				h(TextControl, {
					label: tr('Direct audio URL'), value: draft, type: 'url', required: true,
					maxLength: 4096, placeholder: 'https://example.com/audio/track.mp3',
					onChange: next => { setDraft(next); setError(''); },
				}),
				h('p', { className: 'roxyplayer-block-help' },
					tr('Use a direct public audio URL, not a streaming-platform webpage. Playback depends on the browser and the source. HTTPS is recommended. Waveform and scratching may be unavailable on some remote files.')),
				error && h(Notice, { status: 'error', isDismissible: false }, error),
				h('div', { className: 'roxyplayer-block-modal-actions' },
					h(Button, { variant: 'tertiary', onClick: close }, tr('Cancel')),
					h(Button, { variant: 'primary', type: 'submit' }, tr('Use audio URL'))
				)
			)
		);
	}

	/** Reusable property-by-property controls for the subsequent player blocks. */
	function AppearancePanel({ attributes, setAttributes, globals, engine }) {
		const raw = attributes.appearance || {};
		const overrides = engine ? engine.appearanceOverrides(raw) : {};
		const effective = engine ? engine.resolveAppearance(globals, overrides) : globals;
		const count = Object.keys(overrides).length;
		const customized = attributes.customize || count > 0;
		const set = (key, value) => {
			if (!engine) return;
			const next = engine.appearanceOverrides({ [key]: value });
			if (own(next, key)) setAttributes({ customize: true, appearance: { ...overrides, ...next } });
		};
		const reset = (key) => {
			const next = { ...overrides };
			delete next[key];
			setAttributes({ appearance: next });
		};
		const resetAll = () => setAttributes({ customize: false, appearance: {} });
		const inherit = (key) => h(Button, {
			variant: 'link', disabled: !own(overrides, key), onClick: () => reset(key),
			className: 'roxyplayer-block-inherit', 'aria-label': sprintf(tr('Inherit %s from global settings'), key),
		}, own(overrides, key) ? tr('Reset') : tr('Inherited'));
		const choices = (key, label, options, numeric = false) => h('div', { className: 'roxyplayer-block-property', key },
			h('div', { className: 'roxyplayer-block-property-heading' }, h('span', null, label), inherit(key)),
			h(SelectControl, {
				label, hideLabelFromVision: true, value: String(effective[key]), options,
				onChange: value => set(key, numeric ? Number(value) : value),
				__nextHasNoMarginBottom: true, __next40pxDefaultSize: true,
			})
		);
		const toggle = (key, label) => h('div', { className: 'roxyplayer-block-property roxyplayer-block-check-row', key },
			h(CheckboxControl, { label, checked: effective[key], onChange: value => set(key, value), __nextHasNoMarginBottom: true }),
			inherit(key)
		);
		return h(PanelBody, { title: tr('Player appearance'), initialOpen: true },
			h('div', { className: 'roxyplayer-block-inherit-box' },
				h(CheckboxControl, {
					label: tr('Customize this player'), checked: !!customized, disabled: !engine,
					onChange: enabled => enabled ? setAttributes({ customize: true }) : resetAll(),
					help: tr('Off: inherit all global RoxyPlayer settings.'), __nextHasNoMarginBottom: true,
				})
			),
			!customized
				? h('p', { className: 'roxyplayer-block-note' }, tr('This player uses the global settings. Enable customization to override individual properties.'))
				: h('div', { className: 'roxyplayer-block-properties' },
					choices('theme', tr('Theme'), [
						{ label: tr('Dark'), value: 'dark' }, { label: tr('Light'), value: 'light' }, { label: tr('Auto'), value: 'auto' },
					]),
					h('div', { className: 'roxyplayer-block-property' },
						h('div', { className: 'roxyplayer-block-property-heading' }, h('span', null, tr('Accent color')), inherit('accent')),
						h('label', { className: 'roxyplayer-block-color' },
							h('input', { type: 'color', value: effective.accent.toLowerCase(), 'aria-label': tr('Accent color'), onChange: event => set('accent', event.target.value) }),
							h('span', null, effective.accent.toUpperCase())
						)
					),
					choices('waveStyle', tr('Waveform style'), [
						{ label: tr('Bars'), value: 'bars' }, { label: tr('Rounded'), value: 'rounded' }, { label: tr('Line'), value: 'line' },
					]),
					h('div', { className: 'roxyplayer-block-property' },
						h('div', { className: 'roxyplayer-block-property-heading' }, h('span', null, tr('Waveform height')), inherit('waveHeight')),
						h(RangeControl, {
							label: tr('Waveform height'), hideLabelFromVision: true, value: effective.waveHeight,
							min: 36, max: 100, step: 4, withInputField: false, onChange: value => { if (Number.isInteger(value)) set('waveHeight', value); },
							__nextHasNoMarginBottom: true,
						}),
						h('span', { className: 'roxyplayer-block-help' }, sprintf(tr('%d px'), effective.waveHeight))
					),
					choices('cornerRadius', tr('Corner style'), [
						{ label: tr('Sharp'), value: '4' }, { label: tr('Soft'), value: '18' }, { label: tr('Round'), value: '28' },
					], true),
					toggle('showArtwork', tr('Cover artwork')),
					toggle('showBranding', tr('RoxyPlayer credit')),
					h('p', { className: 'roxyplayer-block-note', role: 'status' },
						sprintf(_n('%d individual override.', '%d individual overrides.', count, 'roxyplayer-lite'), count)),
					h(Button, { variant: 'secondary', onClick: resetAll }, tr('Reset to Global Settings'))
				)
		);
	}

	function SingleEdit({ attributes, setAttributes, context = {} }) {
		const wrapper = useBlockProps({ className: 'roxyplayer-single-block' });
		const root = useRef(null);
		const player = useRef(null);
		const [engine, setEngine] = useState(null);
		const [engineError, setEngineError] = useState(false);
		const [demo, setDemo] = useState(null);
		const [demoError, setDemoError] = useState(false);
		const [result, setResult] = useState(null);
		const [detected, setDetected] = useState(null);
		const [urlOpen, setUrlOpen] = useState(false);
		const [mountError, setMountError] = useState(false);

		const sourceType = attributes.sourceType === 'media' || attributes.sourceType === 'url' ? attributes.sourceType : '';
		const audioId = sourceType === 'media' ? id(attributes.audioId) : 0;
		const audioUrl = sourceType === 'url' && typeof attributes.audioUrl === 'string' ? attributes.audioUrl : '';
		const artworkId = id(attributes.artworkId);
		const postId = id(context.postId);
		const selected = !!(sourceType === 'media' ? audioId : sourceType === 'url' && audioUrl);
		const sourceKey = JSON.stringify([postId, sourceType, audioId, audioUrl]);
		const requestKey = JSON.stringify([sourceKey, artworkId]);

		useEffect(() => {
			let live = true;
			loadEngine().then(module => { if (live) setEngine(module); })
				.catch(() => { if (live) setEngineError(true); });
			return () => { live = false; };
		}, []);

		useEffect(() => {
			if (selected) return;
			let live = true;
			loadDemo().then(track => { if (live) { setDemo(track); setDemoError(false); } })
				.catch(() => { if (live) setDemoError(true); });
			return () => { live = false; };
		}, [selected]);

		// Native REST authentication and cancellation; no source URLs or metadata
		// are copied into attributes for Media Library recordings.
		useEffect(() => {
			if (!selected) return;
			const controller = new AbortController();
			let live = true;
			wp.apiFetch({
				path: config.previewPath, method: 'POST', signal: controller.signal,
				data: { postId, attributes: { sourceType, audioId, audioUrl, artworkId } },
			}).then(response => {
				if (live) setResult({ sourceKey, requestKey, track: response.track, globals: response.appearance, error: '' });
			}).catch(error => {
				if (live && error?.name !== 'AbortError') setResult({ sourceKey, requestKey, track: null, globals: config.appearance, error: tr('Audio preview could not be loaded. Check the source and your permissions.') });
			});
			return () => { live = false; controller.abort(); };
		}, [requestKey, selected]);

		const current = result?.sourceKey === sourceKey ? result : null;
		const waiting = selected && current?.requestKey !== requestKey;
		const resolved = selected ? current?.track : demo;
		const playable = !!(selected ? resolved?.src : demo);
		const globals = current?.globals || config.appearance;
		const appearance = engine ? engine.resolveAppearance(globals, attributes.appearance) : globals;
		const appearanceKey = JSON.stringify(appearance);
		const customArtwork = artworkId && current?.requestKey === requestKey ? current?.track?.customArtwork || '' : '';
		const audioKey = selected ? resolved?.src || '' : demo ? 'local-demo' : '';
		const activeKey = JSON.stringify([sourceKey, audioKey]);
		const titleOverride = typeof attributes.titleOverride === 'string' ? attributes.titleOverride : undefined;
		const artistOverride = typeof attributes.artistOverride === 'string' ? attributes.artistOverride : undefined;

		// Mount on audio-source changes only. Appearance, artwork and metadata
		// edits update in place rather than restarting the recording.
		useEffect(() => {
			const node = root.current;
			setMountError(false);
			if (!engine || !playable || !node) return;
			let live = true;
			try {
				player.current = engine.mountPlayer(node, {
					playlist: false, tracks: [{ ...resolved, titleOverride, artistOverride, customArtwork }],
					appearance, popupUrl: config.popupUrl,
				}, {
					onMetadata: value => { if (live) setDetected({ ...value, key: activeKey }); },
				});
			} catch {
				engine.unmountPlayer(node);
				player.current = null;
				setMountError(true);
			}
			return () => {
				live = false;
				engine.unmountPlayer(node);
				player.current = null;
			};
		}, [engine, activeKey, playable]);

		useEffect(() => {
			player.current?.setAppearance(appearance);
		}, [appearanceKey, activeKey, engine]);
		useEffect(() => {
			player.current?.setTrackOverrides({ titleOverride, artistOverride, customArtwork });
		}, [titleOverride, artistOverride, customArtwork, activeKey, engine]);

		const automatic = detected?.key === activeKey ? detected : resolved || {};
		const automaticTitle = automatic.autoTitle || automatic.fallbackTitle || '';
		const automaticArtist = automatic.autoArtist || '';
		const automaticArtwork = automatic.artwork || automatic.embeddedArtwork || '';
		const sourceName = selected ? resolved?.src ? filename(resolved.src) : sourceType === 'url' ? filename(audioUrl) : tr('Audio attachment') : demo?.file?.name || tr('Illustrative demo track');
		const sourceLabel = selected ? (sourceType === 'media' ? tr('Media Library') : tr('Direct URL')) : tr('Illustrative demo track');

		const choose = (next) => {
			if (sourceType === next.sourceType && audioId === next.audioId && audioUrl === next.audioUrl) return;
			setAttributes({ ...next, titleOverride: undefined, artistOverride: undefined, artworkId: 0 });
		};
		const selectAudio = media => {
			const nextId = id(media?.id);
			if (nextId) choose({ sourceType: 'media', audioId: nextId, audioUrl: '' });
		};
		const selectArtwork = media => {
			const nextId = id(media?.id);
			if (nextId) setAttributes({ artworkId: nextId });
		};
		const field = (key, label, auto, override) => h('div', { className: 'roxyplayer-block-metadata-field' },
			h(TextControl, {
				label, value: override ?? auto, maxLength: 512, disabled: !selected,
				onChange: value => setAttributes({ [key]: value === auto ? undefined : value }),
				__nextHasNoMarginBottom: true, __next40pxDefaultSize: true,
			}),
			override !== undefined && h(Button, { variant: 'link', onClick: () => setAttributes({ [key]: undefined }) }, tr('Restore automatic'))
		);

		const status = engineError || mountError || (!selected && demoError)
			? tr('The interactive player could not load. Reload the editor and try again.')
			: (!engine || (waiting && !playable)) ? tr('Loading audio preview…')
			: current?.error || (selected && !playable && !waiting ? tr('Audio unavailable. Replace the source or verify access to the recording.') : '')
			|| (!selected ? tr('Silent demo · select your own audio in the block settings.') : tr('Interactive preview · uses the shared RoxyPlayer engine.'));
		const unavailable = !engine || !playable || engineError || mountError;
		const isolatePointer = event => {
			if (event.target.closest('button,input,[role="slider"]')) event.stopPropagation();
		};
		const isolateKeyboard = event => {
			if (event.target.closest('button,input,[role="slider"]') && [' ', 'Enter', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) event.stopPropagation();
		};

		return h(Fragment, null,
			h(BlockControls, null,
				h(ToolbarGroup, null, h(MediaButton, { type: 'audio', value: audioId, onSelect: selectAudio, toolbar: true, label: tr('Replace audio') }))
			),
			h(InspectorControls, null,
				h('div', { className: 'roxyplayer-block-inspector' },
					h(PanelBody, { title: tr('Audio source'), initialOpen: true },
						h('div', { className: 'roxyplayer-block-source-buttons' },
							h(MediaButton, { type: 'audio', value: audioId, onSelect: selectAudio, label: tr('Media Library') }),
							h(Button, { variant: 'secondary', icon: 'admin-links', onClick: () => setUrlOpen(true) }, tr('From URL'))
						),
						h('div', { className: 'roxyplayer-block-source-current' },
							h('span', { className: 'dashicons dashicons-media-audio', 'aria-hidden': true }),
							h('div', null, h('strong', null, sourceName), h('small', null, sourceLabel)),
							waiting && h(Spinner)
						),
						h('p', { className: 'roxyplayer-block-help' }, tr('Select or upload an audio file through the native WordPress Media Library, or enter a direct audio URL.')),
						selected && !playable && !waiting && h(Notice, { status: 'warning', isDismissible: false }, current?.error || tr('The audio source is unavailable.'))
					),
					h(PanelBody, { title: tr('Track details'), initialOpen: true },
						field('titleOverride', tr('Track title'), automaticTitle, titleOverride),
						field('artistOverride', tr('Artist'), automaticArtist, artistOverride),
						h('div', { className: 'roxyplayer-block-artwork-field' },
							h('strong', null, tr('Artwork')),
							h('div', { className: 'roxyplayer-block-artwork-row' },
								h('div', { className: 'roxyplayer-block-vinyl' },
									h('img', { src: config.brandUrl, alt: '' }),
									(customArtwork || automaticArtwork) && h('img', { className: 'roxyplayer-block-artwork-label', src: customArtwork || automaticArtwork, alt: '' })
								),
								h('div', { className: 'roxyplayer-block-artwork-actions' },
									h(MediaButton, { type: 'image', value: artworkId, onSelect: selectArtwork, disabled: !selected, label: tr('Change artwork') }),
									h(Button, { variant: 'link', disabled: !artworkId, onClick: () => setAttributes({ artworkId: 0 }) }, tr('Restore automatic artwork'))
								)
							),
							artworkId > 0 && !customArtwork && !waiting && h('p', { className: 'roxyplayer-block-help' }, tr('Custom artwork is unavailable; automatic artwork is used.')),
							h('p', { className: 'roxyplayer-block-help' }, tr('Custom artwork is cropped inside the circular vinyl label. Title, artist and artwork overrides affect only this block.'))
						)
					),
					h(AppearancePanel, { attributes, setAttributes, globals, engine })
				)
			),
			h('div', wrapper,
				h('div', {
					ref: root, className: 'roxyplayer-engine', hidden: unavailable, contentEditable: false,
					onPointerDown: isolatePointer, onMouseDown: isolatePointer, onClick: isolatePointer, onKeyDown: isolateKeyboard,
				}, h('div', { className: 'roxyplayer-player', 'data-roxyplayer-deck': '' })),
				unavailable && h('div', { className: 'roxyplayer-block-preview-placeholder' },
					(waiting || (!engine && !engineError) || (!selected && !demo && !engineError && !demoError)) && h(Spinner),
					h('p', null, status)
				),
				h('p', { className: 'roxyplayer-block-caption', role: 'status' }, status)
			),
			urlOpen && h(URLDialog, { value: audioUrl, close: () => setUrlOpen(false), commit: url => {
				choose({ sourceType: 'url', audioId: 0, audioUrl: url });
				setUrlOpen(false);
			} })
		);
	}

	registerBlockType(config.blockName, {
		icon: { src: h('img', { src: config.brandUrl, alt: '', width: 24, height: 24 }) },
		edit: SingleEdit,
		save: () => null,
	});
})();
