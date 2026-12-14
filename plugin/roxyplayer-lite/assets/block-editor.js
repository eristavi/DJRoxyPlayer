/**
 * Native Single, Playlist and Pop-out Player Gutenberg editors. WordPress supplies React, media,
 * InspectorControls, toolbar, alignment and the authenticated REST client.
 * The player itself is the existing shared ES-module engine.
 */
/* global roxyplayerBlockConfig, wp */
(() => {
	'use strict';
	const config = roxyplayerBlockConfig;
	const { createElement: h, Fragment, useState, useEffect, useRef, useMemo } = wp.element;
	const { registerBlockType } = wp.blocks;
	const { useBlockProps, InspectorControls, BlockControls, MediaUpload, MediaUploadCheck } = wp.blockEditor;
	const { PanelBody, Button, ToolbarGroup, ToolbarButton, TextControl, SelectControl, RangeControl, CheckboxControl, Modal, Notice, Spinner } = wp.components;
	const { __, _n, sprintf } = wp.i18n;
	const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
	const id = (value) => Number.isSafeInteger(Number(value)) && Number(value) > 0 ? Number(value) : 0;
	let enginePromise;
	let demoPromise;
	let playlistDemoPromise;
	const PLAYLIST_SEARCH_DEBOUNCE_MS = 250;

	function loadEngine() {
		if (!enginePromise) enginePromise = import(config.engineUrl).catch(error => { enginePromise = null; throw error; });
		return enginePromise;
	}

	function loadDemo() {
		if (!demoPromise) demoPromise = import(config.demoUrl).then(module => module.createDemoTrack())
			.catch(error => { demoPromise = null; throw error; });
		return demoPromise;
	}

	function loadPlaylistDemo() {
		if (!playlistDemoPromise) playlistDemoPromise = import(config.demoUrl).then(module => module.createDemoPlaylist())
			.catch(error => { playlistDemoPromise = null; throw error; });
		return playlistDemoPromise;
	}

	function isolatePointer(event) {
		if (event.target.closest('button,input,[role="slider"]')) event.stopPropagation();
	}

	function isolateKeyboard(event) {
		if (event.target.closest('button,input,[role="slider"]') && [' ', 'Enter', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'].includes(event.key)) event.stopPropagation();
	}

	/** Same interactive canvas for both Gutenberg players. */
	function PreviewCanvas({ wrapper, rootRef, unavailable, loading, status }) {
		return h('div', wrapper,
			h('div', {
				ref: rootRef, className: 'roxyplayer-engine', hidden: unavailable, contentEditable: false,
				onPointerDown: isolatePointer, onMouseDown: isolatePointer, onClick: isolatePointer, onKeyDown: isolateKeyboard,
			}, h('div', { className: 'roxyplayer-player', 'data-roxyplayer-deck': '' })),
			unavailable && h('div', { className: 'roxyplayer-block-preview-placeholder' },
				loading && h(Spinner), h('p', null, status)
			),
			h('p', { className: 'roxyplayer-block-caption', role: 'status' }, status)
		);
	}

	function filename(url) {
		try {
			const name = new URL(url).pathname.split('/').pop();
			return decodeURIComponent(name || '') || __('Audio recording', 'roxyplayer-lite');
		} catch {
			return __('Audio recording', 'roxyplayer-lite');
		}
	}

	function directUrl(value) {
		const trimmed = value.trim();
		if (!trimmed || trimmed.length > config.urlMaxLength || /[\u0000-\u0020\\]/.test(trimmed)) return '';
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
		}, h(MediaUpload, {
			allowedTypes: [type], multiple: false, value: value || undefined,
			// This shared Gutenberg picker is exclusively for one recording or one image.
			// Reject unexpected multi-selection payloads rather than silently accepting a file.
			onSelect: media => {
				if (!Array.isArray(media) && id(media?.id)) onSelect(media);
			},
			render,
		}));
	}

	function URLDialog({ value, close, commit }) {
		const [draft, setDraft] = useState(value || '');
		const [error, setError] = useState('');
		function submit(event) {
			event.preventDefault();
			const url = directUrl(draft);
			if (!url) {
				setError(__('Enter a direct HTTP(S) audio URL without a username or password.', 'roxyplayer-lite'));
				return;
			}
			commit(url);
		}
		return h(Modal, { title: __('Add audio from URL', 'roxyplayer-lite'), onRequestClose: close, className: 'roxyplayer-block-url-modal' },
			h('form', { onSubmit: submit },
				h(TextControl, {
					label: __('Direct audio URL', 'roxyplayer-lite'), value: draft, type: 'url', required: true,
					maxLength: config.urlMaxLength, placeholder: 'https://example.com/audio/track.mp3',
					onChange: next => { setDraft(next); setError(''); },
				}),
				h('p', { className: 'roxyplayer-block-help' },
					__('Use a direct public audio URL, not a streaming-platform webpage. Playback depends on the browser and the source. HTTPS is recommended. Waveform and scratching may be unavailable on some remote files.', 'roxyplayer-lite')),
				error && h(Notice, { status: 'error', isDismissible: false }, error),
				h('div', { className: 'roxyplayer-block-modal-actions' },
					h(Button, { variant: 'tertiary', onClick: close }, __('Cancel', 'roxyplayer-lite')),
					h(Button, { variant: 'primary', type: 'submit' }, __('Use audio URL', 'roxyplayer-lite'))
				)
			)
		);
	}

	/** Reusable property-by-property controls for the subsequent player blocks. */
	function AppearancePanel({ attributes, setAttributes, globals, engine, popup = false }) {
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
		const inherit = (key, label) => h(Button, {
			variant: 'link', disabled: !own(overrides, key), onClick: () => reset(key),
			className: 'roxyplayer-block-inherit', 'aria-label': sprintf(__('Inherit %s from global settings', 'roxyplayer-lite'), label),
		}, own(overrides, key) ? __('Reset', 'roxyplayer-lite') : __('Inherited', 'roxyplayer-lite'));
		const choices = (key, label, options, numeric = false) => h('div', { className: 'roxyplayer-block-property', key },
			h('div', { className: 'roxyplayer-block-property-heading' }, h('span', null, label), inherit(key, label)),
			h(SelectControl, {
				label, hideLabelFromVision: true, value: String(effective[key]), options,
				onChange: value => set(key, numeric ? Number(value) : value),
				__nextHasNoMarginBottom: true, __next40pxDefaultSize: true,
			})
		);
		const toggle = (key, label) => h('div', { className: 'roxyplayer-block-property roxyplayer-block-check-row', key },
			h(CheckboxControl, { label, checked: effective[key], onChange: value => set(key, value), __nextHasNoMarginBottom: true }),
			inherit(key, label)
		);
		return h(PanelBody, { title: popup ? __('Pop-out player appearance', 'roxyplayer-lite') : __('Player appearance', 'roxyplayer-lite'), initialOpen: true },
			h('div', { className: 'roxyplayer-block-inherit-box' },
				h(CheckboxControl, {
					label: __('Customize this player', 'roxyplayer-lite'), checked: !!customized, disabled: !engine,
					onChange: enabled => enabled ? setAttributes({ customize: true }) : resetAll(),
					help: __('Off: inherit all global RoxyPlayer settings.', 'roxyplayer-lite'), __nextHasNoMarginBottom: true,
				})
			),
			!customized
				? h('p', { className: 'roxyplayer-block-note' }, __('This player uses the global settings. Enable customization to override individual properties.', 'roxyplayer-lite'))
				: h('div', { className: 'roxyplayer-block-properties' },
					choices('theme', __('Theme', 'roxyplayer-lite'), config.appearanceRules.themes.map(value => ({
						label: ({ dark: __('Dark', 'roxyplayer-lite'), light: __('Light', 'roxyplayer-lite'), auto: __('Auto', 'roxyplayer-lite') })[value] ?? value, value,
					}))),
					h('div', { className: 'roxyplayer-block-property' },
						h('div', { className: 'roxyplayer-block-property-heading' }, h('span', null, __('Accent color', 'roxyplayer-lite')), inherit('accent', __('Accent color', 'roxyplayer-lite'))),
						h('label', { className: 'roxyplayer-block-color' },
							h('input', { type: 'color', value: effective.accent.toLowerCase(), 'aria-label': __('Accent color', 'roxyplayer-lite'), onChange: event => set('accent', event.target.value) }),
							h('span', null, effective.accent.toUpperCase())
						)
					),
					choices('waveStyle', __('Waveform style', 'roxyplayer-lite'), config.appearanceRules.waveStyles.map(value => ({
						label: ({ bars: __('Bars', 'roxyplayer-lite'), rounded: __('Rounded', 'roxyplayer-lite'), line: __('Line', 'roxyplayer-lite') })[value] ?? value, value,
					}))),
					h('div', { className: 'roxyplayer-block-property' },
						h('div', { className: 'roxyplayer-block-property-heading' }, h('span', null, __('Waveform height', 'roxyplayer-lite')), inherit('waveHeight', __('Waveform height', 'roxyplayer-lite'))),
						h(RangeControl, {
							label: __('Waveform height', 'roxyplayer-lite'), hideLabelFromVision: true, value: effective.waveHeight,
							min: config.appearanceRules.waveHeightMin, max: config.appearanceRules.waveHeightMax, step: config.appearanceRules.waveHeightStep, withInputField: false, onChange: value => { if (Number.isInteger(value)) set('waveHeight', value); },
							__nextHasNoMarginBottom: true,
						}),
						h('span', { className: 'roxyplayer-block-help' }, sprintf(__('%d px', 'roxyplayer-lite'), effective.waveHeight))
					),
					choices('cornerRadius', popup ? __('Player corner style', 'roxyplayer-lite') : __('Corner style', 'roxyplayer-lite'), config.appearanceRules.cornerRadii.map(value => ({
						label: ({ 4: __('Sharp', 'roxyplayer-lite'), 18: __('Soft', 'roxyplayer-lite'), 28: __('Round', 'roxyplayer-lite') })[value] ?? String(value), value: String(value),
					})), true),
					toggle('showArtwork', __('Cover artwork', 'roxyplayer-lite')),
					toggle('showBranding', __('RoxyPlayer credit', 'roxyplayer-lite')),
					h('p', { className: 'roxyplayer-block-note', role: 'status' },
						sprintf(_n('%d individual override.', '%d individual overrides.', count, 'roxyplayer-lite'), count)),
					h(Button, { variant: 'secondary', onClick: resetAll }, __('Reset to Global Settings', 'roxyplayer-lite'))
				)
		);
	}


	/** Native editor controls; changing source mode preserves both source references. */
	function ChoiceButtons({ label, value, choices, onChange }) {
		return h('div', { className: 'roxyplayer-block-choice-buttons', role: 'group', 'aria-label': label },
			...choices.map(option => h(Button, {
				key: option.value, variant: option.value === value ? 'primary' : 'secondary',
				'aria-pressed': option.value === value, onClick: () => onChange(option.value),
			}, option.label))
		);
	}
	function SourceModeSwitch({ attributes, setAttributes }) {
		return h(ChoiceButtons, {
			label: __('Audio source', 'roxyplayer-lite'), value: attributes.sourceMode === 'single' ? 'single' : 'playlist',
			choices: [{ value: 'single', label: __('Single track', 'roxyplayer-lite') }, { value: 'playlist', label: __('Playlist', 'roxyplayer-lite') }],
			onChange: value => setAttributes({ sourceMode: value }),
		});
	}

	function LauncherPanel({ attributes, setAttributes, appearance }) {
		const rules = config.launcherRules, defaults = rules.defaults;
		const type = attributes.launcherType === 'artwork' ? 'artwork' : 'button';
		const color = /^#[0-9a-f]{6}$/i.test(attributes.buttonColor || '') ? attributes.buttonColor : appearance.accent;
		const select = (key, label, options, fallback, numeric = false) => h(SelectControl, {
			label, value: String(attributes[key] ?? fallback), options,
			onChange: value => setAttributes({ [key]: numeric ? Number(value) : value }),
			__nextHasNoMarginBottom: true, __next40pxDefaultSize: true,
		});
		return h(PanelBody, { title: __('Launcher appearance', 'roxyplayer-lite'), initialOpen: true },
			h(ChoiceButtons, {
				label: __('Launcher type', 'roxyplayer-lite'), value: type,
				choices: [{ value: 'button', label: __('Button', 'roxyplayer-lite') }, { value: 'artwork', label: __('Artwork', 'roxyplayer-lite') }],
				onChange: value => setAttributes({ launcherType: value }),
			}),
			h('div', { className: 'roxyplayer-block-launcher-fields' },
				type === 'button' ? h(Fragment, null,
					h(TextControl, {
						label: __('Button text', 'roxyplayer-lite'), value: attributes.buttonText ?? defaults.text, maxLength: rules.textMax,
						onChange: value => setAttributes({ buttonText: value }),
						__nextHasNoMarginBottom: true, __next40pxDefaultSize: true,
					}),
					select('buttonSize', __('Button size', 'roxyplayer-lite'), [
						{ label: __('Small', 'roxyplayer-lite'), value: 'small' }, { label: __('Medium', 'roxyplayer-lite'), value: 'medium' }, { label: __('Large', 'roxyplayer-lite'), value: 'large' },
					], defaults.size),
					select('buttonRadius', __('Button corner style', 'roxyplayer-lite'), rules.radii.map((value,i) => ({
						label: [__('Sharp', 'roxyplayer-lite'),__('Soft', 'roxyplayer-lite'),__('Round', 'roxyplayer-lite')][i], value: String(value),
					})), defaults.radius, true),
					h('div', { className: 'roxyplayer-block-property' },
						h('div', { className: 'roxyplayer-block-property-heading' },
							h('span', null, __('Button color', 'roxyplayer-lite')),
							h(Button, { variant: 'link', disabled: !attributes.buttonColor, onClick: () => setAttributes({ buttonColor: undefined }) }, __('Use player accent', 'roxyplayer-lite'))
						),
						h('label', { className: 'roxyplayer-block-color' },
							h('input', { type: 'color', value: color.toLowerCase(), 'aria-label': __('Button color', 'roxyplayer-lite'), onChange: event => setAttributes({ buttonColor: event.target.value }) }),
							h('span', null, color.toUpperCase())
						),
						h('p', { className: 'roxyplayer-block-help' }, __('Text color automatically adapts for contrast.', 'roxyplayer-lite'))
					)
				) : h(Fragment, null,
					select('artStyle', __('Artwork style', 'roxyplayer-lite'), [
						{ label: __('RoxyPlayer vinyl', 'roxyplayer-lite'), value: 'vinyl' },
						{ label: __('Original album artwork', 'roxyplayer-lite'), value: 'album' },
						{ label: __('Custom image', 'roxyplayer-lite'), value: 'custom' },
					], defaults.artStyle),
					attributes.artStyle === 'custom' && h('div', { className: 'roxyplayer-block-launcher-image-actions' },
						h(MediaButton, {
							type: 'image', value: id(attributes.launcherArtworkId), label: __('Select launcher image', 'roxyplayer-lite'),
							onSelect: media => { const next = id(media?.id); if (next) setAttributes({ launcherArtworkId: next }); },
						}),
						id(attributes.launcherArtworkId) ? h(Button, { variant: 'link', onClick: () => setAttributes({ launcherArtworkId: 0 }) }, __('Restore source artwork', 'roxyplayer-lite')) :
							h('span', { className: 'roxyplayer-block-help' }, __('No custom image selected.', 'roxyplayer-lite'))
					),
					h(RangeControl, {
						label: __('Artwork size', 'roxyplayer-lite'), value: attributes.artSize ?? defaults.artSize, min: rules.artMin, max: rules.artMax,
						step: rules.artStep, withInputField: false,
						onChange: value => { if (Number.isInteger(value)) setAttributes({ artSize: value }); }, __nextHasNoMarginBottom: true,
					}),
					h('span', { className: 'roxyplayer-block-help' }, sprintf(__('%d px', 'roxyplayer-lite'), attributes.artSize ?? defaults.artSize)),
					h('p', { className: 'roxyplayer-block-help' }, __('Track or playlist artwork is inherited automatically. A custom launcher image does not change the player’s artwork.', 'roxyplayer-lite'))
				),
				select('launcherPosition', __('Alignment', 'roxyplayer-lite'), [
					{ label: __('Left', 'roxyplayer-lite'), value: 'left' }, { label: __('Center', 'roxyplayer-lite'), value: 'center' }, { label: __('Right', 'roxyplayer-lite'), value: 'right' },
				], defaults.position),
				h(CheckboxControl, {
					label: __('Show pop-out status messages', 'roxyplayer-lite'),
					help: __('Display status messages beneath this launcher.', 'roxyplayer-lite'),
					checked: attributes.showStatus !== false,
					onChange: value => setAttributes({ showStatus: value }),
					__nextHasNoMarginBottom: true,
				})
			)
		);
	}

	/** Same launcher rendering in Gutenberg and the published page. */
	function LauncherCanvas({ wrapper, attributes, engine, appearance, collection, previewArtwork = '', status, loading }) {
		const root = useRef(null);
		const [customImage, setCustomImage] = useState(null);
		const [mountError, setMountError] = useState(false);
		const imageId = attributes.launcherType === 'artwork' && attributes.artStyle === 'custom' ? id(attributes.launcherArtworkId) : 0;
		useEffect(() => {
			if (!imageId) return;
			const controller = new AbortController();
			let live = true;
			wp.apiFetch({ path: '/wp/v2/media/' + imageId + '?context=view', signal: controller.signal })
				.then(media => {
					if (live) setCustomImage({ id: imageId, url: media.media_type === 'image' ? media.media_details?.sizes?.medium?.source_url || media.source_url || '' : '' });
				}).catch(() => { if (live) setCustomImage({ id: imageId, url: '' }); });
			return () => { live = false; controller.abort(); };
		}, [imageId]);
		const imageUrl = customImage?.id === imageId ? customImage.url : '';
		const playerConfig = {
			...collection, appearance, popupUrl: config.popupUrl,
			launcher: {
				type: attributes.launcherType, text: attributes.buttonText,
				size: attributes.buttonSize, radius: attributes.buttonRadius, color: attributes.buttonColor,
				artStyle: attributes.artStyle, artSize: attributes.artSize, position: attributes.launcherPosition,
				showStatus: attributes.showStatus, imageUrl, brandUrl: config.brandUrl, rules: config.launcherRules,
			},
		};
		const key = JSON.stringify(playerConfig);
		useEffect(() => {
			const node = root.current;
			setMountError(false);
			if (!engine || !node) return;
			try { engine.mountLauncher(node,playerConfig,{editor:true,previewArtwork}); }
			catch { engine.unmountLauncher(node); setMountError(true); }
			return () => engine.unmountLauncher(node);
		}, [engine,key,previewArtwork]);
		return h('div', wrapper,
			h('div', {
				ref: root, className: 'roxyplayer-launcher roxyplayer-launcher-editor',
				contentEditable: false, onPointerDown: isolatePointer, onMouseDown: isolatePointer,
				onClick: isolatePointer, onKeyDown: isolateKeyboard,
			}, h('div', { 'data-roxyplayer-launcher-view': '' })),
			(!engine && loading) && h(Spinner),
			h('p', { className: 'roxyplayer-block-caption', role: 'status' },
				mountError ? __('The launcher could not load. Reload the editor and try again.', 'roxyplayer-lite') : status),
			imageId > 0 && customImage?.id === imageId && !imageUrl && h('p', { className: 'roxyplayer-block-caption' }, __('Custom launcher image unavailable; source artwork is used.', 'roxyplayer-lite'))
		);
	}

	function SingleEdit({ attributes, setAttributes, context = {}, launcher = false }) {
		const wrapper = useBlockProps({ className: launcher ? 'roxyplayer-popout-block' : 'roxyplayer-single-block' });
		const root = useRef(null);
		const player = useRef(null);
		const [engine, setEngine] = useState(null);
		const [engineError, setEngineError] = useState(false);
		const [demo, setDemo] = useState(null);
		const [demoError, setDemoError] = useState(false);
		const [result, setResult] = useState(null);
		const [detected, setDetected] = useState(null);
		const [urlOpen, setUrlOpen] = useState(false);
		const [sourceOpen, setSourceOpen] = useState(false);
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
				if (live && error?.name !== 'AbortError') setResult({ sourceKey, requestKey, track: null, globals: config.appearance, error: __('Audio preview could not be loaded. Check the source and your permissions.', 'roxyplayer-lite') });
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
			if (launcher || !engine || !playable || !node) return;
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

		// Launcher metadata uses the shared bounded parser, not a hidden audio element.
		useEffect(() => {
			if (!launcher || !engine || !selected || !resolved?.src) return;
			const controller = new AbortController();
			let live = true, objectUrl = '';
			engine.probeLauncherMetadata(resolved,controller.signal).then(tags => {
				if (!live) return;
				if (tags.coverBlob) objectUrl = URL.createObjectURL(tags.coverBlob);
				setDetected({
					key: activeKey, autoTitle: tags.metadataTitle || resolved.autoTitle,
					autoArtist: tags.metadataArtist || resolved.autoArtist,
					fallbackTitle: resolved.fallbackTitle, artwork: objectUrl || resolved.embeddedArtwork || '',
				});
			});
			return () => { live = false; controller.abort(); if (objectUrl) URL.revokeObjectURL(objectUrl); };
		}, [launcher,engine,activeKey]);

		const automatic = detected?.key === activeKey ? detected : resolved || {};
		const automaticTitle = automatic.autoTitle || automatic.fallbackTitle || '';
		const automaticArtist = automatic.autoArtist || '';
		const automaticArtwork = automatic.artwork || automatic.embeddedArtwork || '';
		const sourceName = selected ? resolved?.src ? filename(resolved.src) : sourceType === 'url' ? filename(audioUrl) : __('Audio attachment', 'roxyplayer-lite') : demo?.file?.name || __('Illustrative demo track', 'roxyplayer-lite');
		const sourceLabel = selected ? (sourceType === 'media' ? __('Media Library', 'roxyplayer-lite') : __('Direct URL', 'roxyplayer-lite')) : __('Illustrative demo track', 'roxyplayer-lite');

		const choose = (next) => {
			if (sourceType === next.sourceType && audioId === next.audioId && audioUrl === next.audioUrl) return;
			setAttributes({ ...next, titleOverride: undefined, artistOverride: undefined, artworkId: 0 });
		};
		const selectAudio = media => {
			const nextId = id(media?.id);
			if (nextId) { choose({ sourceType: 'media', audioId: nextId, audioUrl: '' }); setSourceOpen(false); }
		};
		const selectArtwork = media => {
			const nextId = id(media?.id);
			if (nextId) setAttributes({ artworkId: nextId });
		};
		const field = (key, label, auto, override) => h('div', { className: 'roxyplayer-block-metadata-field' },
			h(TextControl, {
				label, value: override ?? auto, maxLength: config.metadataMaxLength, disabled: !selected,
				onChange: value => setAttributes({ [key]: value === auto ? undefined : value }),
				__nextHasNoMarginBottom: true, __next40pxDefaultSize: true,
			}),
			override !== undefined && h(Button, { variant: 'link', onClick: () => setAttributes({ [key]: undefined }) }, __('Restore automatic', 'roxyplayer-lite'))
		);

		const status = engineError || mountError || (!selected && demoError)
			? __('The interactive player could not load. Reload the editor and try again.', 'roxyplayer-lite')
			: (!engine || (waiting && !playable)) ? __('Loading audio preview…', 'roxyplayer-lite')
			: current?.error || (selected && !playable && !waiting ? __('Audio unavailable. Replace the source or verify access to the recording.', 'roxyplayer-lite') : '')
			|| (!selected ? __('Silent demo · select your own audio in the block settings.', 'roxyplayer-lite') : __('Interactive preview · uses the shared RoxyPlayer engine.', 'roxyplayer-lite'));
		const unavailable = !engine || !playable || engineError || mountError;

		return h(Fragment, null,
			h(BlockControls, null,
				h(ToolbarGroup, null, launcher
					? h(ToolbarButton, { label: __('Change source', 'roxyplayer-lite'), onClick: () => setSourceOpen(true) }, __('Change source', 'roxyplayer-lite'))
					: h(MediaButton, { type: 'audio', value: audioId, onSelect: selectAudio, toolbar: true, label: __('Replace audio', 'roxyplayer-lite') }))
			),
			h(InspectorControls, null,
				h('div', { className: 'roxyplayer-block-inspector' },
					h(PanelBody, { title: __('Audio source', 'roxyplayer-lite'), initialOpen: true },
						launcher && h(SourceModeSwitch, { attributes, setAttributes }),
						h('div', { className: 'roxyplayer-block-source-buttons' },
							h(MediaButton, { type: 'audio', value: audioId, onSelect: selectAudio, label: __('Media Library', 'roxyplayer-lite') }),
							h(Button, { variant: 'secondary', icon: 'admin-links', onClick: () => setUrlOpen(true) }, __('From URL', 'roxyplayer-lite'))
						),
						h('div', { className: 'roxyplayer-block-source-current' },
							h('span', { className: 'dashicons dashicons-media-audio', 'aria-hidden': true }),
							h('div', null, h('strong', null, sourceName), h('small', null, sourceLabel)),
							waiting && h(Spinner)
						),
						h('p', { className: 'roxyplayer-block-help' }, __('Select or upload an audio file through the native WordPress Media Library, or enter a direct audio URL.', 'roxyplayer-lite')),
						selected && !playable && !waiting && h(Notice, { status: 'warning', isDismissible: false }, current?.error || __('The audio source is unavailable.', 'roxyplayer-lite'))
					),
					h(PanelBody, { title: __('Track details', 'roxyplayer-lite'), initialOpen: true },
						field('titleOverride', __('Track title', 'roxyplayer-lite'), automaticTitle, titleOverride),
						field('artistOverride', __('Artist', 'roxyplayer-lite'), automaticArtist, artistOverride),
						h('div', { className: 'roxyplayer-block-artwork-field' },
							h('strong', null, __('Artwork', 'roxyplayer-lite')),
							h('div', { className: 'roxyplayer-block-artwork-row' },
								h('div', { className: 'roxyplayer-block-vinyl' },
									h('img', { src: config.brandUrl, alt: '' }),
									(customArtwork || automaticArtwork) && h('img', { className: 'roxyplayer-block-artwork-label', src: customArtwork || automaticArtwork, alt: '' })
								),
								h('div', { className: 'roxyplayer-block-artwork-actions' },
									h(MediaButton, { type: 'image', value: artworkId, onSelect: selectArtwork, disabled: !selected, label: __('Change artwork', 'roxyplayer-lite') }),
									h(Button, { variant: 'link', disabled: !artworkId, onClick: () => setAttributes({ artworkId: 0 }) }, __('Restore automatic artwork', 'roxyplayer-lite'))
								)
							),
							artworkId > 0 && !customArtwork && !waiting && h('p', { className: 'roxyplayer-block-help' }, __('Custom artwork is unavailable; automatic artwork is used.', 'roxyplayer-lite')),
							h('p', { className: 'roxyplayer-block-help' }, __('Custom artwork is cropped inside the circular vinyl label. Title, artist and artwork overrides affect only this block.', 'roxyplayer-lite'))
						)
					),
					launcher && h(LauncherPanel, { attributes, setAttributes, appearance }),
					h(AppearancePanel, { attributes, setAttributes, globals, engine, popup: launcher })
				)
			),
			launcher ? h(LauncherCanvas, {
				wrapper, attributes, engine, appearance, previewArtwork: automaticArtwork,
				collection: { playlist: false, tracks: resolved ? [{ ...resolved,
					autoTitle: automaticTitle, autoArtist: automaticArtist, titleOverride, artistOverride, customArtwork,
				}] : [] },
				status: playable && engine ? (selected ? __('Only the launcher appears on the website. Click it to open the independent player.', 'roxyplayer-lite') : __('Silent demo · select your own audio before publishing.', 'roxyplayer-lite')) : status,
				loading: waiting || !engine,
			}) : h(PreviewCanvas, { wrapper, rootRef: root, unavailable, status,
				loading: waiting || (!engine && !engineError) || (!selected && !demo && !engineError && !demoError),
			}),
			launcher && sourceOpen && h(Modal, { title: __('Change source', 'roxyplayer-lite'), onRequestClose: () => setSourceOpen(false), className: 'roxyplayer-block-playlist-modal' },
				h(SourceModeSwitch, { attributes, setAttributes }),
				h('div', { className: 'roxyplayer-block-source-buttons' },
					h(MediaButton, { type: 'audio', value: audioId, onSelect: selectAudio, label: __('Media Library', 'roxyplayer-lite') }),
					h(Button, { variant: 'secondary', icon: 'admin-links', onClick: () => { setSourceOpen(false); setUrlOpen(true); } }, __('From URL', 'roxyplayer-lite'))
				),
				h('div', { className: 'roxyplayer-block-modal-actions' }, h(Button, { variant: 'secondary', onClick: () => setSourceOpen(false) }, __('Close', 'roxyplayer-lite')))
			),
			urlOpen && h(URLDialog, { value: audioUrl, close: () => setUrlOpen(false), commit: url => {
				choose({ sourceType: 'url', audioId: 0, audioUrl: url });
				setUrlOpen(false);
			} })
		);
	}


	/** Shared picker: bounded search and selected ID only, never persisted track data. */
	function PlaylistPicker({ search, setSearch, page, setPage, current, loading, selectedId, selectedLabel, choose, containerRef }) {
		const items = current?.items || [];
		const options = [{ label: __('Select an existing playlist', 'roxyplayer-lite'), value: '0' }];
		if (selectedId && !items.some(item => item.id === selectedId)) {
			options.push({ label: selectedLabel || sprintf(__('Playlist #%d', 'roxyplayer-lite'), selectedId), value: String(selectedId) });
		}
		for (const item of items) {
			options.push({ label: item.name, value: String(item.id) });
		}
		const status = loading ? __('Loading playlists…', 'roxyplayer-lite') : current?.error || (
			items.length ? sprintf(_n('%d playlist on this page.', '%d playlists on this page.', items.length, 'roxyplayer-lite'), items.length)
				: __('No matching playlists.', 'roxyplayer-lite')
		);
		return h('div', { className: 'roxyplayer-block-playlist-picker', ref: containerRef },
			h(TextControl, {
				label: __('Search playlists', 'roxyplayer-lite'), type: 'search', value: search, maxLength: config.playlistSearchMaxLength, autoComplete: 'off',
				placeholder: __('Search existing playlists…', 'roxyplayer-lite'), onChange: value => { setSearch(value); setPage(1); },
				__nextHasNoMarginBottom: true, __next40pxDefaultSize: true,
			}),
			h(SelectControl, {
				label: __('Select playlist', 'roxyplayer-lite'), value: String(selectedId || 0), options,
				onChange: value => choose(id(value)), __nextHasNoMarginBottom: true, __next40pxDefaultSize: true,
			}),
			h('div', { className: 'roxyplayer-block-picker-status', role: 'status', 'aria-live': 'polite' },
				loading && h(Spinner), h('span', null, status)
			),
			(page > 1 || current?.hasMore) && h('div', { className: 'roxyplayer-block-picker-pages' },
				h(Button, { variant: 'secondary', disabled: loading || page <= 1, onClick: () => setPage(page - 1) }, __('Previous', 'roxyplayer-lite')),
				h('span', null, sprintf(__('Page %d', 'roxyplayer-lite'), page)),
				h(Button, { variant: 'secondary', disabled: loading || !current?.hasMore, onClick: () => setPage(page + 1) }, __('Next', 'roxyplayer-lite'))
			)
		);
	}

	function PlaylistSummary({ collection, selectedId, loading, error }) {
		const [brokenCover, setBrokenCover] = useState('');
		const cover = collection?.cover || '';
		const count = collection?.summary?.track_count ?? 0;
		const total = collection ? sprintf(
			_n('%d track', '%d tracks', count, 'roxyplayer-lite'), count
		) + ' · ' + (collection.durationLabel || '0:00') : '';
		return h('div', { className: 'roxyplayer-block-source-current roxyplayer-block-playlist-summary' },
			h('span', { className: 'roxyplayer-block-vinyl', 'aria-hidden': true },
				h('img', { src: config.brandUrl, alt: '' }),
				cover && cover !== brokenCover && h('img', {
					className: 'roxyplayer-block-artwork-label', src: cover, alt: '',
					onError: () => setBrokenCover(cover),
				})
			),
			h('div', null,
				h('strong', null, collection?.name || (selectedId
					? (loading ? __('Loading playlist…', 'roxyplayer-lite') : __('Playlist unavailable', 'roxyplayer-lite'))
					: __('No playlist selected', 'roxyplayer-lite'))),
				h('small', null, collection ? total : error || __('Choose an existing playlist.', 'roxyplayer-lite')),
				collection?.description && h('p', { className: 'roxyplayer-block-help' }, collection.description)
			),
			loading && h(Spinner)
		);
	}

	function PlaylistEdit({ attributes, setAttributes, context = {}, launcher = false }) {
		const wrapper = useBlockProps({ className: launcher ? 'roxyplayer-popout-block' : 'roxyplayer-playlist-block' });
		const root = useRef(null);
		const player = useRef(null);
		const pickerRef = useRef(null);
		const [engine, setEngine] = useState(null);
		const [engineError, setEngineError] = useState(false);
		const [demo, setDemo] = useState(null);
		const [demoError, setDemoError] = useState(false);
		const [mountError, setMountError] = useState(false);
		const [pickerOpen, setPickerOpen] = useState(false);
		const [search, setSearch] = useState('');
		const [page, setPage] = useState(1);
		const [searchResult, setSearchResult] = useState(null);
		const [previewResult, setPreviewResult] = useState(null);
		const [refresh, setRefresh] = useState(0);

		const playlistId = id(attributes.playlistId);
		const postId = id(context.postId);
		const selected = playlistId > 0;
		const showName = attributes.showPlaylistName !== false;
		const showCover = attributes.showPlaylistCover !== false;
		const shuffle = attributes.shuffleDefault === true;
		const searchKey = JSON.stringify([postId, search.trim(), page, refresh]);
		const sourceKey = JSON.stringify([postId, playlistId]);
		const previewKey = JSON.stringify([sourceKey, refresh]);

		useEffect(() => {
			let live = true;
			loadEngine().then(module => { if (live) setEngine(module); })
				.catch(() => { if (live) setEngineError(true); });
			// Returning from the manager reloads the read-only catalog and collection.
			const onFocus = () => setRefresh(value => value + 1);
			window.addEventListener('focus', onFocus);
			return () => { live = false; window.removeEventListener('focus', onFocus); };
		}, []);

		useEffect(() => {
			if (selected) return;
			let live = true;
			loadPlaylistDemo().then(collection => { if (live) { setDemo(collection); setDemoError(false); } })
				.catch(() => { if (live) setDemoError(true); });
			return () => { live = false; };
		}, [selected]);

		useEffect(() => {
			const controller = new AbortController();
			let live = true;
			const timer = setTimeout(() => {
				wp.apiFetch({
					path: config.playlistSearchPath, method: 'POST', signal: controller.signal,
					data: { postId, search: search.trim(), page },
				}).then(response => {
					if (live) setSearchResult({ key: searchKey, items: Array.isArray(response.items) ? response.items : [], hasMore: response.hasMore === true });
				}).catch(error => {
					if (live && error?.name !== 'AbortError') setSearchResult({ key: searchKey, items: [], hasMore: false, error: __('Could not load playlists. Return to this editor or try another search.', 'roxyplayer-lite') });
				});
			}, PLAYLIST_SEARCH_DEBOUNCE_MS);
			return () => { live = false; clearTimeout(timer); controller.abort(); };
		}, [searchKey]);

		useEffect(() => {
			if (!selected) return;
			const controller = new AbortController();
			let live = true;
			wp.apiFetch({
				path: config.playlistPreviewPath, method: 'POST', signal: controller.signal,
				data: { postId, playlistId },
			}).then(response => {
				if (live) setPreviewResult({ sourceKey, key: previewKey, collection: response.collection, globals: response.appearance, error: '' });
			}).catch(error => {
				if (live && error?.name !== 'AbortError') setPreviewResult({
					sourceKey, key: previewKey, collection: null, globals: config.appearance,
					error: error?.code === 'roxyplayer_missing_playlist'
						? __('This playlist no longer exists. Select another saved playlist.', 'roxyplayer-lite')
						: __('Could not load this playlist. Check the source and your permissions.', 'roxyplayer-lite'),
				});
			});
			return () => { live = false; controller.abort(); };
		}, [selected, previewKey]);

		const currentSearch = searchResult?.key === searchKey ? searchResult : null;
		const current = previewResult?.sourceKey === sourceKey ? previewResult : null;
		const waiting = selected && current?.key !== previewKey;
		const collection = selected ? current?.collection : demo;
		const tracks = Array.isArray(collection?.tracks) ? collection.tracks : [];
		const available = tracks.filter(track => !!(track?.src || track?.file)).length;
		const playable = available > 0;
		const globals = current?.globals || config.appearance;
		const appearance = engine ? engine.resolveAppearance(globals, attributes.appearance) : globals;
		const appearanceKey = JSON.stringify(appearance);
		// An unchanged collection after focus does not interrupt playback.
		const activeKey = useMemo(() => selected ? JSON.stringify([sourceKey, collection || null]) : 'local-demo-playlist', [selected, sourceKey, collection]);

		useEffect(() => {
			const node = root.current;
			setMountError(false);
			if (launcher || !engine || !playable || !node) return;
			try {
				player.current = engine.mountPlayer(node, {
					...collection, playlist: true, playlistId, appearance, popupUrl: config.popupUrl,
					showName, showCover, shuffle,
				});
			} catch {
				engine.unmountPlayer(node);
				player.current = null;
				setMountError(true);
			}
			return () => { engine.unmountPlayer(node); player.current = null; };
		}, [engine, activeKey, playable]);

		useEffect(() => { player.current?.setAppearance(appearance); }, [appearanceKey, activeKey, engine]);
		useEffect(() => { player.current?.setPlaylistDisplay({ showName, showCover }); }, [showName, showCover, activeKey, engine]);
		useEffect(() => { player.current?.setPlaylistDisplay({ shuffle }); }, [shuffle, activeKey, engine]);

		const selectedLabel = current?.collection?.name || (
			selected && current?.error ? sprintf(__('Unavailable playlist #%d', 'roxyplayer-lite'), playlistId) : ''
		);
		const choose = value => {
			setAttributes({ playlistId: value });
			setPickerOpen(false);
		};
		const picker = {
			search, setSearch, page, setPage, current: currentSearch, loading: !currentSearch,
			selectedId: playlistId, selectedLabel, choose,
		};
		const openPicker = () => {
			if (launcher) { setPickerOpen(true); return; }
			const select = pickerRef.current?.querySelector('select');
			if (select?.getClientRects().length) select.focus();
			else setPickerOpen(true);
		};
		const status = engineError || mountError || (!selected && demoError)
			? __('The interactive player could not load. Reload the editor and try again.', 'roxyplayer-lite')
			: !engine || (waiting && !playable) ? __('Loading playlist preview…', 'roxyplayer-lite')
			: current?.error || (selected && !playable && !waiting ? __('This playlist has no available audio. Manage its tracks or select another playlist.', 'roxyplayer-lite') : '')
			|| (!selected ? __('Silent demo · select a saved playlist in the block settings.', 'roxyplayer-lite')
				: waiting ? __('Refreshing playlist preview…', 'roxyplayer-lite')
				: available < tracks.length ? sprintf(_n('%d unavailable track will be skipped.', '%d unavailable tracks will be skipped.', tracks.length - available, 'roxyplayer-lite'), tracks.length - available)
				: __('Interactive preview · tracks are inherited from the Playlist Manager.', 'roxyplayer-lite'));
		const unavailable = !engine || !playable || engineError || mountError;
		const displayToggle = (key, label, checked) => h('div', { className: 'roxyplayer-block-inherit-box', key },
			h(CheckboxControl, { label, checked, onChange: value => setAttributes({ [key]: value }), __nextHasNoMarginBottom: true })
		);

		return h(Fragment, null,
			h(BlockControls, null, h(ToolbarGroup, null,
				h(ToolbarButton, { label: launcher ? __('Change source', 'roxyplayer-lite') : __('Change playlist', 'roxyplayer-lite'), onClick: openPicker }, launcher ? __('Change source', 'roxyplayer-lite') : __('Change playlist', 'roxyplayer-lite'))
			)),
			h(InspectorControls, null,
				h('div', { className: 'roxyplayer-block-inspector' },
					h(PanelBody, { title: launcher ? __('Audio source', 'roxyplayer-lite') : __('Playlist', 'roxyplayer-lite'), initialOpen: true },
						launcher && h(SourceModeSwitch, { attributes, setAttributes }),
						h(PlaylistPicker, { ...picker, containerRef: pickerRef }),
						h(PlaylistSummary, { collection: selected ? collection : null, selectedId: playlistId, loading: waiting, error: current?.error }),
						config.manageUrl
							? h(Button, { variant: 'secondary', href: config.manageUrl, target: '_blank', rel: 'noopener noreferrer', className: 'roxyplayer-block-manage-link', icon: 'external' }, __('Manage Playlists', 'roxyplayer-lite'))
							: h('p', { className: 'roxyplayer-block-help' }, __('Ask a site administrator to manage playlists.', 'roxyplayer-lite')),
						h('p', { className: 'roxyplayer-block-help' }, __('Track titles, artists, artwork and order come from the Playlist Manager. To change tracks, edit the playlist there.', 'roxyplayer-lite')),
						selected && !playable && !waiting && h(Notice, { status: 'warning', isDismissible: false }, current?.error || __('The playlist has no available audio.', 'roxyplayer-lite'))
					),
					!launcher && h(PanelBody, { title: __('Playlist display', 'roxyplayer-lite'), initialOpen: true },
						h('div', { className: 'roxyplayer-block-display-fields' },
							displayToggle('showPlaylistName', __('Show playlist name', 'roxyplayer-lite'), showName),
							displayToggle('showPlaylistCover', __('Show playlist cover', 'roxyplayer-lite'), showCover),
							displayToggle('shuffleDefault', __('Shuffle by default', 'roxyplayer-lite'), shuffle),
							h('p', { className: 'roxyplayer-block-help' }, __('These options apply to this block only. The tracks themselves are managed centrally.', 'roxyplayer-lite'))
						)
					),
					launcher && h(LauncherPanel, { attributes, setAttributes, appearance }),
					h(AppearancePanel, { attributes, setAttributes, globals, engine, popup: launcher })
				)
			),
			launcher ? h(LauncherCanvas, {
				wrapper, attributes, engine, appearance,
				collection: { ...collection, playlist: true, playlistId, tracks, showName: true, showCover: true },
				status: playable && engine ? (selected ? __('Only the launcher appears on the website. Click it to open the independent player.', 'roxyplayer-lite') : __('Silent demo · select a saved playlist before publishing.', 'roxyplayer-lite')) : status,
				loading: waiting || !engine,
			}) : h(PreviewCanvas, { wrapper, rootRef: root, unavailable, status,
				loading: waiting || (!engine && !engineError) || (!selected && !demo && !demoError),
			}),
			pickerOpen && h(Modal, { title: launcher ? __('Change source', 'roxyplayer-lite') : __('Change playlist', 'roxyplayer-lite'), onRequestClose: () => setPickerOpen(false), className: 'roxyplayer-block-playlist-modal' },
				launcher && h(SourceModeSwitch, { attributes, setAttributes }),
				h(PlaylistPicker, picker),
				h('div', { className: 'roxyplayer-block-modal-actions' }, h(Button, { variant: 'secondary', onClick: () => setPickerOpen(false) }, __('Close', 'roxyplayer-lite')))
			)
		);
	}

	/** Reuse the source editors, preserving independent launcher attributes. */
	function PopoutEdit(props) {
		const source = props.attributes.sourceMode === 'single' ? SingleEdit : PlaylistEdit;
		return h(source, { ...props, launcher: true });
	}

	registerBlockType(config.blockName, {
		icon: { src: h('img', { src: config.brandUrl, alt: '', width: 24, height: 24 }) },
		edit: SingleEdit,
		save: () => null,
	});
	registerBlockType(config.playlistBlockName, {
		icon: { src: h('img', { src: config.brandUrl, alt: '', width: 24, height: 24 }) },
		edit: PlaylistEdit,
		save: () => null,
	});
	registerBlockType(config.popoutBlockName, {
		icon: { src: h('img', { src: config.brandUrl, alt: '', width: 24, height: 24 }) },
		edit: PopoutEdit,
		save: () => null,
	});
})();
