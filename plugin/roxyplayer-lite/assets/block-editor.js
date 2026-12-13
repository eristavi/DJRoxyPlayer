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
	const tr = (message) => __(message, 'roxyplayer-lite');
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
			return decodeURIComponent(name || '') || tr('Audio recording');
		} catch {
			return tr('Audio recording');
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
				setError(tr('Enter a direct HTTP(S) audio URL without a username or password.'));
				return;
			}
			commit(url);
		}
		return h(Modal, { title: tr('Add audio from URL'), onRequestClose: close, className: 'roxyplayer-block-url-modal' },
			h('form', { onSubmit: submit },
				h(TextControl, {
					label: tr('Direct audio URL'), value: draft, type: 'url', required: true,
					maxLength: config.urlMaxLength, placeholder: 'https://example.com/audio/track.mp3',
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
		return h(PanelBody, { title: popup ? tr('Pop-out player appearance') : tr('Player appearance'), initialOpen: true },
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
					choices('theme', tr('Theme'), config.appearanceRules.themes.map(value => ({
						label: ({ dark: tr('Dark'), light: tr('Light'), auto: tr('Auto') })[value] ?? value, value,
					}))),
					h('div', { className: 'roxyplayer-block-property' },
						h('div', { className: 'roxyplayer-block-property-heading' }, h('span', null, tr('Accent color')), inherit('accent')),
						h('label', { className: 'roxyplayer-block-color' },
							h('input', { type: 'color', value: effective.accent.toLowerCase(), 'aria-label': tr('Accent color'), onChange: event => set('accent', event.target.value) }),
							h('span', null, effective.accent.toUpperCase())
						)
					),
					choices('waveStyle', tr('Waveform style'), config.appearanceRules.waveStyles.map(value => ({
						label: ({ bars: tr('Bars'), rounded: tr('Rounded'), line: tr('Line') })[value] ?? value, value,
					}))),
					h('div', { className: 'roxyplayer-block-property' },
						h('div', { className: 'roxyplayer-block-property-heading' }, h('span', null, tr('Waveform height')), inherit('waveHeight')),
						h(RangeControl, {
							label: tr('Waveform height'), hideLabelFromVision: true, value: effective.waveHeight,
							min: config.appearanceRules.waveHeightMin, max: config.appearanceRules.waveHeightMax, step: config.appearanceRules.waveHeightStep, withInputField: false, onChange: value => { if (Number.isInteger(value)) set('waveHeight', value); },
							__nextHasNoMarginBottom: true,
						}),
						h('span', { className: 'roxyplayer-block-help' }, sprintf(tr('%d px'), effective.waveHeight))
					),
					choices('cornerRadius', popup ? tr('Player corner style') : tr('Corner style'), config.appearanceRules.cornerRadii.map(value => ({
						label: ({ 4: tr('Sharp'), 18: tr('Soft'), 28: tr('Round') })[value] ?? String(value), value: String(value),
					})), true),
					toggle('showArtwork', tr('Cover artwork')),
					toggle('showBranding', tr('RoxyPlayer credit')),
					h('p', { className: 'roxyplayer-block-note', role: 'status' },
						sprintf(_n('%d individual override.', '%d individual overrides.', count, 'roxyplayer-lite'), count)),
					h(Button, { variant: 'secondary', onClick: resetAll }, tr('Reset to Global Settings'))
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
			label: tr('Audio source'), value: attributes.sourceMode === 'single' ? 'single' : 'playlist',
			choices: [{ value: 'single', label: tr('Single track') }, { value: 'playlist', label: tr('Playlist') }],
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
		return h(PanelBody, { title: tr('Launcher appearance'), initialOpen: true },
			h(ChoiceButtons, {
				label: tr('Launcher type'), value: type,
				choices: [{ value: 'button', label: tr('Button') }, { value: 'artwork', label: tr('Artwork') }],
				onChange: value => setAttributes({ launcherType: value }),
			}),
			h('div', { className: 'roxyplayer-block-launcher-fields' },
				type === 'button' ? h(Fragment, null,
					h(TextControl, {
						label: tr('Button text'), value: attributes.buttonText ?? defaults.text, maxLength: rules.textMax,
						onChange: value => setAttributes({ buttonText: value }),
						__nextHasNoMarginBottom: true, __next40pxDefaultSize: true,
					}),
					select('buttonSize', tr('Button size'), [
						{ label: tr('Small'), value: 'small' }, { label: tr('Medium'), value: 'medium' }, { label: tr('Large'), value: 'large' },
					], defaults.size),
					select('buttonRadius', tr('Button corner style'), rules.radii.map((value,i) => ({
						label: [tr('Sharp'),tr('Soft'),tr('Round')][i], value: String(value),
					})), defaults.radius, true),
					h('div', { className: 'roxyplayer-block-property' },
						h('div', { className: 'roxyplayer-block-property-heading' },
							h('span', null, tr('Button color')),
							h(Button, { variant: 'link', disabled: !attributes.buttonColor, onClick: () => setAttributes({ buttonColor: undefined }) }, tr('Use player accent'))
						),
						h('label', { className: 'roxyplayer-block-color' },
							h('input', { type: 'color', value: color.toLowerCase(), 'aria-label': tr('Button color'), onChange: event => setAttributes({ buttonColor: event.target.value }) }),
							h('span', null, color.toUpperCase())
						),
						h('p', { className: 'roxyplayer-block-help' }, tr('Text color automatically adapts for contrast.'))
					)
				) : h(Fragment, null,
					select('artStyle', tr('Artwork style'), [
						{ label: tr('RoxyPlayer vinyl'), value: 'vinyl' },
						{ label: tr('Original album artwork'), value: 'album' },
						{ label: tr('Custom image'), value: 'custom' },
					], defaults.artStyle),
					attributes.artStyle === 'custom' && h('div', { className: 'roxyplayer-block-launcher-image-actions' },
						h(MediaButton, {
							type: 'image', value: id(attributes.launcherArtworkId), label: tr('Select launcher image'),
							onSelect: media => { const next = id(media?.id); if (next) setAttributes({ launcherArtworkId: next }); },
						}),
						id(attributes.launcherArtworkId) ? h(Button, { variant: 'link', onClick: () => setAttributes({ launcherArtworkId: 0 }) }, tr('Restore source artwork')) :
							h('span', { className: 'roxyplayer-block-help' }, tr('No custom image selected.'))
					),
					h(RangeControl, {
						label: tr('Artwork size'), value: attributes.artSize ?? defaults.artSize, min: rules.artMin, max: rules.artMax,
						step: rules.artStep, withInputField: false,
						onChange: value => { if (Number.isInteger(value)) setAttributes({ artSize: value }); }, __nextHasNoMarginBottom: true,
					}),
					h('span', { className: 'roxyplayer-block-help' }, sprintf(tr('%d px'), attributes.artSize ?? defaults.artSize)),
					h('p', { className: 'roxyplayer-block-help' }, tr('Track or playlist artwork is inherited automatically. A custom launcher image does not change the player’s artwork.'))
				),
				select('launcherPosition', tr('Alignment'), [
					{ label: tr('Left'), value: 'left' }, { label: tr('Center'), value: 'center' }, { label: tr('Right'), value: 'right' },
				], defaults.position)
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
				imageUrl, brandUrl: config.brandUrl, rules: config.launcherRules,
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
				mountError ? tr('The launcher could not load. Reload the editor and try again.') : status),
			imageId > 0 && customImage?.id === imageId && !imageUrl && h('p', { className: 'roxyplayer-block-caption' }, tr('Custom launcher image unavailable; source artwork is used.'))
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
		const sourceName = selected ? resolved?.src ? filename(resolved.src) : sourceType === 'url' ? filename(audioUrl) : tr('Audio attachment') : demo?.file?.name || tr('Illustrative demo track');
		const sourceLabel = selected ? (sourceType === 'media' ? tr('Media Library') : tr('Direct URL')) : tr('Illustrative demo track');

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
			override !== undefined && h(Button, { variant: 'link', onClick: () => setAttributes({ [key]: undefined }) }, tr('Restore automatic'))
		);

		const status = engineError || mountError || (!selected && demoError)
			? tr('The interactive player could not load. Reload the editor and try again.')
			: (!engine || (waiting && !playable)) ? tr('Loading audio preview…')
			: current?.error || (selected && !playable && !waiting ? tr('Audio unavailable. Replace the source or verify access to the recording.') : '')
			|| (!selected ? tr('Silent demo · select your own audio in the block settings.') : tr('Interactive preview · uses the shared RoxyPlayer engine.'));
		const unavailable = !engine || !playable || engineError || mountError;

		return h(Fragment, null,
			h(BlockControls, null,
				h(ToolbarGroup, null, launcher
					? h(ToolbarButton, { label: tr('Change source'), onClick: () => setSourceOpen(true) }, tr('Change source'))
					: h(MediaButton, { type: 'audio', value: audioId, onSelect: selectAudio, toolbar: true, label: tr('Replace audio') }))
			),
			h(InspectorControls, null,
				h('div', { className: 'roxyplayer-block-inspector' },
					h(PanelBody, { title: tr('Audio source'), initialOpen: true },
						launcher && h(SourceModeSwitch, { attributes, setAttributes }),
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
					launcher && h(LauncherPanel, { attributes, setAttributes, appearance }),
					h(AppearancePanel, { attributes, setAttributes, globals, engine, popup: launcher })
				)
			),
			launcher ? h(LauncherCanvas, {
				wrapper, attributes, engine, appearance, previewArtwork: automaticArtwork,
				collection: { playlist: false, tracks: resolved ? [{ ...resolved,
					autoTitle: automaticTitle, autoArtist: automaticArtist, titleOverride, artistOverride, customArtwork,
				}] : [] },
				status: playable && engine ? (selected ? tr('Only the launcher appears on the website. Click it to open the independent player.') : tr('Silent demo · select your own audio before publishing.')) : status,
				loading: waiting || !engine,
			}) : h(PreviewCanvas, { wrapper, rootRef: root, unavailable, status,
				loading: waiting || (!engine && !engineError) || (!selected && !demo && !engineError && !demoError),
			}),
			launcher && sourceOpen && h(Modal, { title: tr('Change source'), onRequestClose: () => setSourceOpen(false), className: 'roxyplayer-block-playlist-modal' },
				h(SourceModeSwitch, { attributes, setAttributes }),
				h('div', { className: 'roxyplayer-block-source-buttons' },
					h(MediaButton, { type: 'audio', value: audioId, onSelect: selectAudio, label: tr('Media Library') }),
					h(Button, { variant: 'secondary', icon: 'admin-links', onClick: () => { setSourceOpen(false); setUrlOpen(true); } }, tr('From URL'))
				),
				h('div', { className: 'roxyplayer-block-modal-actions' }, h(Button, { variant: 'secondary', onClick: () => setSourceOpen(false) }, tr('Close')))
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
		const options = [{ label: tr('Select an existing playlist'), value: '0' }];
		if (selectedId && !items.some(item => item.id === selectedId)) {
			options.push({ label: selectedLabel || sprintf(tr('Playlist #%d'), selectedId), value: String(selectedId) });
		}
		for (const item of items) {
			options.push({ label: item.name, value: String(item.id) });
		}
		const status = loading ? tr('Loading playlists…') : current?.error || (
			items.length ? sprintf(_n('%d playlist on this page.', '%d playlists on this page.', items.length, 'roxyplayer-lite'), items.length)
				: tr('No matching playlists.')
		);
		return h('div', { className: 'roxyplayer-block-playlist-picker', ref: containerRef },
			h(TextControl, {
				label: tr('Search playlists'), type: 'search', value: search, maxLength: config.playlistSearchMaxLength, autoComplete: 'off',
				placeholder: tr('Search existing playlists…'), onChange: value => { setSearch(value); setPage(1); },
				__nextHasNoMarginBottom: true, __next40pxDefaultSize: true,
			}),
			h(SelectControl, {
				label: tr('Select playlist'), value: String(selectedId || 0), options,
				onChange: value => choose(id(value)), __nextHasNoMarginBottom: true, __next40pxDefaultSize: true,
			}),
			h('div', { className: 'roxyplayer-block-picker-status', role: 'status', 'aria-live': 'polite' },
				loading && h(Spinner), h('span', null, status)
			),
			(page > 1 || current?.hasMore) && h('div', { className: 'roxyplayer-block-picker-pages' },
				h(Button, { variant: 'secondary', disabled: loading || page <= 1, onClick: () => setPage(page - 1) }, tr('Previous')),
				h('span', null, sprintf(tr('Page %d'), page)),
				h(Button, { variant: 'secondary', disabled: loading || !current?.hasMore, onClick: () => setPage(page + 1) }, tr('Next'))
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
					? (loading ? tr('Loading playlist…') : tr('Playlist unavailable'))
					: tr('No playlist selected'))),
				h('small', null, collection ? total : error || tr('Choose an existing playlist.')),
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
					if (live && error?.name !== 'AbortError') setSearchResult({ key: searchKey, items: [], hasMore: false, error: tr('Could not load playlists. Return to this editor or try another search.') });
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
						? tr('This playlist no longer exists. Select another saved playlist.')
						: tr('Could not load this playlist. Check the source and your permissions.'),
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
			selected && current?.error ? sprintf(tr('Unavailable playlist #%d'), playlistId) : ''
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
			? tr('The interactive player could not load. Reload the editor and try again.')
			: !engine || (waiting && !playable) ? tr('Loading playlist preview…')
			: current?.error || (selected && !playable && !waiting ? tr('This playlist has no available audio. Manage its tracks or select another playlist.') : '')
			|| (!selected ? tr('Silent demo · select a saved playlist in the block settings.')
				: waiting ? tr('Refreshing playlist preview…')
				: available < tracks.length ? sprintf(_n('%d unavailable track will be skipped.', '%d unavailable tracks will be skipped.', tracks.length - available, 'roxyplayer-lite'), tracks.length - available)
				: tr('Interactive preview · tracks are inherited from the Playlist Manager.'));
		const unavailable = !engine || !playable || engineError || mountError;
		const displayToggle = (key, label, checked) => h('div', { className: 'roxyplayer-block-inherit-box', key },
			h(CheckboxControl, { label, checked, onChange: value => setAttributes({ [key]: value }), __nextHasNoMarginBottom: true })
		);

		return h(Fragment, null,
			h(BlockControls, null, h(ToolbarGroup, null,
				h(ToolbarButton, { label: launcher ? tr('Change source') : tr('Change playlist'), onClick: openPicker }, launcher ? tr('Change source') : tr('Change playlist'))
			)),
			h(InspectorControls, null,
				h('div', { className: 'roxyplayer-block-inspector' },
					h(PanelBody, { title: launcher ? tr('Audio source') : tr('Playlist'), initialOpen: true },
						launcher && h(SourceModeSwitch, { attributes, setAttributes }),
						h(PlaylistPicker, { ...picker, containerRef: pickerRef }),
						h(PlaylistSummary, { collection: selected ? collection : null, selectedId: playlistId, loading: waiting, error: current?.error }),
						config.manageUrl
							? h(Button, { variant: 'secondary', href: config.manageUrl, target: '_blank', rel: 'noopener noreferrer', className: 'roxyplayer-block-manage-link', icon: 'external' }, tr('Manage Playlists'))
							: h('p', { className: 'roxyplayer-block-help' }, tr('Ask a site administrator to manage playlists.')),
						h('p', { className: 'roxyplayer-block-help' }, tr('Track titles, artists, artwork and order come from the Playlist Manager. To change tracks, edit the playlist there.')),
						selected && !playable && !waiting && h(Notice, { status: 'warning', isDismissible: false }, current?.error || tr('The playlist has no available audio.'))
					),
					!launcher && h(PanelBody, { title: tr('Playlist display'), initialOpen: true },
						h('div', { className: 'roxyplayer-block-display-fields' },
							displayToggle('showPlaylistName', tr('Show playlist name'), showName),
							displayToggle('showPlaylistCover', tr('Show playlist cover'), showCover),
							displayToggle('shuffleDefault', tr('Shuffle by default'), shuffle),
							h('p', { className: 'roxyplayer-block-help' }, tr('These options apply to this block only. The tracks themselves are managed centrally.'))
						)
					),
					launcher && h(LauncherPanel, { attributes, setAttributes, appearance }),
					h(AppearancePanel, { attributes, setAttributes, globals, engine, popup: launcher })
				)
			),
			launcher ? h(LauncherCanvas, {
				wrapper, attributes, engine, appearance,
				collection: { ...collection, playlist: true, playlistId, tracks, showName: true, showCover: true },
				status: playable && engine ? (selected ? tr('Only the launcher appears on the website. Click it to open the independent player.') : tr('Silent demo · select a saved playlist before publishing.')) : status,
				loading: waiting || !engine,
			}) : h(PreviewCanvas, { wrapper, rootRef: root, unavailable, status,
				loading: waiting || (!engine && !engineError) || (!selected && !demo && !demoError),
			}),
			pickerOpen && h(Modal, { title: launcher ? tr('Change source') : tr('Change playlist'), onRequestClose: () => setPickerOpen(false), className: 'roxyplayer-block-playlist-modal' },
				launcher && h(SourceModeSwitch, { attributes, setAttributes }),
				h(PlaylistPicker, picker),
				h('div', { className: 'roxyplayer-block-modal-actions' }, h(Button, { variant: 'secondary', onClick: () => setPickerOpen(false) }, tr('Close')))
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
