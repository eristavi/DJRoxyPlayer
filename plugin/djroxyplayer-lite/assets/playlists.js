/**
 * Native media-frame integration and scoped playlist editor.
 * No frontend runtime, global selectors, remote server proxy or shared globals.
 */
(() => {
	'use strict';
	const root = document.querySelector('.djroxyplayer-root');
	if (!root || root.dataset.djroxyplayerMounted) return;
	root.dataset.djroxyplayerMounted = 'true';

	const { __, _n, sprintf } = wp.i18n;
	const find = (selector, scope = root) => scope.querySelector(selector);
	const config = JSON.parse(find('[data-djroxyplayer-config]').textContent);
	const notice = find('[data-djroxyplayer-notice]');
	const element = (tag, className = '', text = '') => {
		const node = document.createElement(tag);
		node.className = className;
		node.textContent = text;
		return node;
	};
	const icon = (name) => {
		const node = element('span', 'dashicons dashicons-' + name);
		node.setAttribute('aria-hidden', 'true');
		return node;
	};
	const showNotice = (message, error = false) => {
		notice.textContent = message;
		notice.hidden = false;
		notice.toggleAttribute('data-djroxyplayer-error', error);
	};
	const REQUEST_TIMEOUT = 60000;
	let reloadRequired = false;
	class PlaylistRequestError extends Error {
		constructor(code, message) { super(message); this.code = code; }
	}
	const unknownResult = () => __('The request result could not be confirmed. Copy any unsaved edits, reload the page and check the saved playlist before retrying.', 'djroxyplayer-lite');
	const request = async (data) => {
		if (reloadRequired) throw new PlaylistRequestError('unknown', unknownResult());
		const body = new URLSearchParams({
			action: 'djroxyplayer_playlist_mutation',
			nonce: config.nonce,
			payload: JSON.stringify(data),
		});
		const controller = new AbortController();
		const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);
		try {
			let response, json;
			try {
				response = await fetch(config.ajax, { method: 'POST', credentials: 'same-origin', body, signal: controller.signal });
				if (response.status === 401 || response.status === 403) {
					reloadRequired = true;
					try { await response.body?.cancel(); } catch {}
					throw new PlaylistRequestError('authorization', __('Playlist authorization could not be confirmed. Copy unsaved edits, reload the page and check saved status.', 'djroxyplayer-lite'));
				}
				json = await response.json();
			} catch (error) {
				reloadRequired = true;
				if (error instanceof PlaylistRequestError) throw error;
				throw new PlaylistRequestError('unknown', unknownResult());
			}
			if (!response.ok || json?.success !== true) {
				if (json?.success !== false || typeof json?.data?.message !== 'string' || typeof json?.data?.code !== 'string' || !/^djroxyplayer_[a-z_]+$/.test(json.data.code)) {
					reloadRequired = true;
					throw new PlaylistRequestError('unknown', unknownResult());
				}
				if (response.status >= 500) {
					reloadRequired = true;
					throw new PlaylistRequestError('unknown', unknownResult());
				}
				if (['djroxyplayer_playlist_conflict', 'djroxyplayer_playlist_write', 'djroxyplayer_storage_unavailable'].includes(json.data.code)) reloadRequired = true;
				throw new PlaylistRequestError(json.data.code, json.data.message.slice(0, 1000));
			}
			if (!Number.isSafeInteger(json.data?.id) || json.data.id < 1) {
				reloadRequired = true;
				throw new PlaylistRequestError('unknown', unknownResult());
			}
			return json.data;
		} finally {
			clearTimeout(timeout);
		}
	};

	if (config.mode === 'overview') {
		const dialog = find('[data-djroxyplayer-delete]');
		let pending = null;
		let busy = false;
		const perform = async (operation, id) => {
			if (busy) return;
			busy = true;
			try {
				await request({ operation, id });
				location.reload();
			} catch (error) {
				showNotice(error instanceof PlaylistRequestError ? error.message : unknownResult(), true);
				busy = false;
			}
		};
		root.addEventListener('click', (event) => {
			const action = event.target.closest('[data-djroxyplayer-action]');
			if (!action || !root.contains(action) || busy) return;
			if (action.dataset.djroxyplayerAction === 'duplicate') {
				perform('duplicate', Number(action.dataset.djroxyplayerId));
			} else if (action.dataset.djroxyplayerAction === 'delete') {
				pending = Number(action.dataset.djroxyplayerId);
				find('[data-djroxyplayer-delete-message]').textContent = action.dataset.djroxyplayerName;
				dialog.returnValue = 'cancel';
				dialog.showModal();
			}
		});
		dialog.addEventListener('close', () => {
			if (dialog.returnValue === 'delete' && pending) perform('delete', pending);
			pending = null;
		});
		return;
	}

	const form = find('[data-djroxyplayer-editor]');
	const list = find('[data-djroxyplayer-tracks]');
	const state = find('[data-djroxyplayer-state]');
	const urlDialog = find('[data-djroxyplayer-url-dialog]');
	const urlForm = find('[data-djroxyplayer-url-form]');
	const urlStatus = find('[data-djroxyplayer-url-status]');
	const playlist = config.playlist;
	let cover = playlist.cover || '';
	let coverId = Number(playlist.cover_attachment_id || 0);
	let tracks = playlist.tracks.map((track) => ({
		...track,
		id: Number(track.id || 0),
		attachment_id: Number(track.attachment_id || 0),
		artwork_attachment_id: Number(track.artwork_attachment_id || 0),
		duration_seconds: track.duration_seconds === null ? null : Number(track.duration_seconds),
		unverified: track.source_type === 'url' && track.duration_seconds === null,
	}));
	let dirty = false;
	let busy = false;
	let mediaFrame = null;
	let editingUrl = null;
	let urlResult = null;
	let probeController = null;
	const coverController = new AbortController();
	const coverBudget = 16 * 1024 * 1024;
	const ownedCovers = new Map();
	let coverBytes = 0;
	let coverObserver = null;
	let metadataModule;
	const loadMetadata = () => metadataModule ||= import(config.metadataUrl).catch(error => { metadataModule = null; throw error; });
	const allocateCover = blob => {
		if (!blob || coverBytes + blob.size > coverBudget) return '';
		const url = URL.createObjectURL(blob);
		ownedCovers.set(url,blob.size);coverBytes += blob.size;return url;
	};
	const releaseCover = url => {
		if (!ownedCovers.has(url)) return;
		coverBytes -= ownedCovers.get(url);ownedCovers.delete(url);URL.revokeObjectURL(url);
	};
	let dragIndex = null;

	// Dispose our own frame and its native modal container, not the global
	// WordPress media manager. The library state owns an uploader subscription.
	const releaseMediaFrame = () => {
		if (!mediaFrame) return;
		const frame = mediaFrame;
		mediaFrame = null;
		frame.detach();
		frame.state()?.trigger('deactivate');
		frame.remove();
		frame.modal?.remove();
	};

	const setDirty = () => {
		dirty = true;
		state.textContent = __('Unsaved changes', 'djroxyplayer-lite');
		state.removeAttribute('data-djroxyplayer-saved');
	};
	if (playlist.id) state.setAttribute('data-djroxyplayer-saved', '');
	else setDirty();

	const protectDraft = (event) => {
		if (!dirty) return;
		event.preventDefault();
		event.returnValue = '';
	};
	window.addEventListener('beforeunload', protectDraft);
	window.addEventListener('pagehide', event => {
		if(event.persisted)return;
		probeController?.abort();
		coverController.abort();
		for (const url of [...ownedCovers.keys()]) releaseCover(url);
		coverObserver?.disconnect();
		releaseMediaFrame();
		window.removeEventListener('beforeunload', protectDraft);
	});

	const time = (seconds) => {
		const total = Math.round(Number(seconds) || 0);
		const minutes = Math.floor(total / 60);
		return minutes >= 60
			? Math.floor(minutes / 60) + ':' + String(minutes % 60).padStart(2, '0') + ':' + String(total % 60).padStart(2, '0')
			: minutes + ':' + String(total % 60).padStart(2, '0');
	};
	const filename = (url) => {
		try {
			const name = new URL(url).pathname.split('/').pop();
			return decodeURIComponent(name || '') || __('Online audio', 'djroxyplayer-lite');
		} catch {
			return __('Online audio', 'djroxyplayer-lite');
		}
	};
	const songTitle = value => typeof value === 'string' ? value.trim().slice(0, config.metadataMaxLength) : '';
	// Native attachment metadata wins over a saved snapshot. A filename is
	// only a display fallback; never turn it into a persisted title override.
	const automaticTitle = track => songTitle(track.source_type === 'media' && track.media ? track.media.title : track.auto_title);
	const title = track => track.title_override ?? (automaticTitle(track) || track.media?.filename || (track.source_type === 'media' ? __('Missing audio', 'djroxyplayer-lite') : filename(track.external_url)));
	const artist = (track) => track.artist_override ?? (track.auto_artist || track.media?.artist || '');
	const updateSummary = () => {
		const known = tracks.reduce((sum, track) => sum + (track.duration_seconds ?? 0), 0);
		const unknown = tracks.filter((track) => track.duration_seconds === null).length;
		find('[data-djroxyplayer-summary]').textContent =
			sprintf(_n('%d track', '%d tracks', tracks.length, 'djroxyplayer-lite'), tracks.length) + ' · ' + time(known) +
			(unknown ? ' + ' + sprintf(__('%d unknown', 'djroxyplayer-lite'), unknown) : '');
		find('[data-djroxyplayer-empty]').hidden = tracks.length !== 0;
	};
	const image = (url, alt = '') => {
		const node = element('img');
		node.src = url;
		node.alt = alt;
		node.addEventListener('error', () => node.remove(), { once: true });
		return node;
	};
	const renderCover = () => {
		const box = find('[data-djroxyplayer-cover]');
		box.replaceChildren();
		if (cover) box.append(image(cover));
		else box.append(icon('format-image'), element('span', '', __('Cover artwork', 'djroxyplayer-lite')));
		find('[data-djroxyplayer-action="remove-cover"]').hidden = !coverId;
		find('[data-djroxyplayer-action="cover"]').textContent = coverId ? __('Change cover', 'djroxyplayer-lite') : __('Select cover', 'djroxyplayer-lite');
	};
	const actionButton = (action, label, glyph) => {
		const button = element('button', 'djroxyplayer-icon-button');
		button.type = 'button';
		button.dataset.djroxyplayerAction = action;
		button.title = label;
		button.setAttribute('aria-label', label);
		button.append(icon(glyph));
		return button;
	};
	const artwork = (track) => {
		const button = element('button', 'djroxyplayer-artwork');
		button.type = 'button';
		button.dataset.djroxyplayerAction = 'artwork';
		button.title = __('Change track artwork', 'djroxyplayer-lite');
		button.setAttribute('aria-label', __('Change track artwork', 'djroxyplayer-lite'));
		const vinyl = element('span', 'djroxyplayer-record');
		const label = element('span', 'djroxyplayer-record-label');
		const labelTitle = track.title_override || automaticTitle(track);
		const art = track.art || track.media?.cover || track.embeddedCover || '';
		label.textContent = labelTitle ? (labelTitle + (artist(track) ? ' · ' + artist(track) : '')).slice(0, 52) : 'DJROXY';
		if (art) {
			const picture = image(art);
			label.replaceChildren(picture);
			picture.addEventListener('error', () => { label.textContent = labelTitle.slice(0, 30) || 'DJROXY'; }, { once: true });
		}
		vinyl.append(label);
		button.append(vinyl, icon('edit'));
		return button;
	};
	const inlineField = (track, field, label, value, index) => {
		const input = element('input', 'djroxyplayer-inline-field');
		input.type = 'text';
		input.dataset.djroxyplayerField = field;
		input.maxLength = config.metadataMaxLength;
		input.value = value;
		input.placeholder = label;
		input.setAttribute('aria-label', label + ' ' + (index + 1));
		let initial = value;
		input.addEventListener('focus', () => { initial = input.value; });
		input.addEventListener('keydown', (event) => {
			if (event.key === 'Enter' || event.key === 'Escape') {
				event.preventDefault();
				if (event.key === 'Escape') input.value = initial;
				input.blur();
			}
		});
		input.addEventListener('blur', () => {
			if (initial !== input.value) {
				track[field] = input.value;
				setDirty();
				const row = input.closest('tr');
				find('.djroxyplayer-artwork', row)?.replaceWith(artwork(track));
			}
		});
		return input;
	};
	const renderTracks = () => {
		const fragment = document.createDocumentFragment();
		tracks.forEach((track, index) => {
			const row = element('tr');
			row.dataset.djroxyplayerIndex = String(index);
			row.setAttribute('role', 'row');
			const gripCell = element('td');
			const grip = actionButton('drag', __('Drag to reorder', 'djroxyplayer-lite'), 'menu');
			grip.classList.add('djroxyplayer-drag');
			grip.draggable = true;
			gripCell.append(grip);
			const number = element('td', 'djroxyplayer-num', String(index + 1));
			const content = element('td');
			const cell = element('div', 'djroxyplayer-track-cell');
			const metadata = element('div', 'djroxyplayer-track-meta');
			metadata.append(
				inlineField(track, 'title_override', __('Track name', 'djroxyplayer-lite'), title(track), index),
				inlineField(track, 'artist_override', __('Artist', 'djroxyplayer-lite'), artist(track), index)
			);
			if (track.source_type === 'url') {
				const source = element('button', 'djroxyplayer-source djroxyplayer-link');
				source.type = 'button';
				source.dataset.djroxyplayerAction = 'edit-url';
				let host = '';
				try { host = new URL(track.external_url).hostname; } catch {}
				source.append(icon('admin-links'), element('span', '', __('From URL', 'djroxyplayer-lite') + ' · ' + host + (track.unverified ? ' · ' + __('Unverified', 'djroxyplayer-lite') : '')));
				metadata.append(source);
			} else {
				const source = element('span', 'djroxyplayer-source');
				source.append(icon('open-folder'), element('span', '', __('Media Library', 'djroxyplayer-lite') + (track.media ? '' : ' · ' + __('Missing source', 'djroxyplayer-lite'))));
				metadata.append(source);
			}
			cell.append(artwork(track), metadata);
			content.append(cell);
			const duration = element('td', 'djroxyplayer-num', track.duration_seconds === null ? '—' : time(track.duration_seconds));
			const controls = element('td');
			const buttons = element('div', 'djroxyplayer-track-actions');
			const up = actionButton('up', __('Move up', 'djroxyplayer-lite'), 'arrow-up-alt2');
			const down = actionButton('down', __('Move down', 'djroxyplayer-lite'), 'arrow-down-alt2');
			up.disabled = index === 0;
			down.disabled = index === tracks.length - 1;
			buttons.append(up, down, actionButton('remove', __('Remove track', 'djroxyplayer-lite'), 'trash'));
			controls.append(buttons);
			duration.dataset.djroxyplayerLabel = __('Duration', 'djroxyplayer-lite');
			for (const item of [gripCell, number, content, duration, controls]) item.setAttribute('role', 'cell');
			row.append(gripCell, number, content, duration, controls);
			fragment.append(row);
		});
		list.replaceChildren(fragment);
		if(coverObserver){coverObserver.disconnect();Array.from(list.children).forEach(row=>coverObserver.observe(row));}
		updateSummary();
	};
	const move = (from, to, focusAction) => {
		if (from < 0 || to < 0 || from >= tracks.length || to >= tracks.length || from === to) return;
		const [track] = tracks.splice(from, 1);
		tracks.splice(to, 0, track);
		setDirty();
		renderTracks();
		if (focusAction) {
			const row = list.children[to];
			const target = find('[data-djroxyplayer-action="' + focusAction + '"]', row);
			if (target.disabled) find('[data-djroxyplayer-action="drag"]', row).focus();
			else target.focus();
		}
	};

	const selectMedia = (kind, callback, restore) => {
		releaseMediaFrame();
		mediaFrame = wp.media({
			title: kind === 'audio' ? __('Add audio to playlist', 'djroxyplayer-lite') : __('Select artwork', 'djroxyplayer-lite'),
			library: { type: kind },
			button: { text: kind === 'audio' ? __('Add to Playlist', 'djroxyplayer-lite') : __('Select artwork', 'djroxyplayer-lite') },
			// Native additive selection keeps previous audio choices on ordinary clicks/taps.
			// Images remain single-select (cover and per-track artwork).
			multiple: kind === 'audio' ? 'add' : false,
		});
		const frame = mediaFrame;
		// The core Library state defaults to Upload Files for a new user.
		// Set our frame's content locally without persisting a global user setting.
		frame.state('library').set({ content: 'browse', contentUserSetting: false });
		frame.on('open', () => frame.content.mode('browse'));
		frame.on('select', () => {
			const selected = frame.state().get('selection').toJSON();
			if (kind === 'audio') callback(selected);
			else if (selected.length === 1) callback(selected);
		});
		if (restore) {
			frame.on('open', () => {
				const toolbar = frame.toolbar.get();
				if (toolbar?.set) {
					toolbar.set('djroxyplayer-restore', {
						text: __('Restore original artwork', 'djroxyplayer-lite'),
						priority: -10,
						click: () => { restore(); frame.close(); },
					});
				}
			});
		}
		frame.open();
	};
	const imageUrl = (attachment) => attachment.sizes?.thumbnail?.url || attachment.url || '';
	const addMedia = (selected) => {
		const known = new Set(tracks.filter((track) => track.source_type === 'media').map((track) => track.attachment_id));
		let added = 0;
		for (const attachment of selected) {
			if (tracks.length >= config.limit) break;
			const attachmentId = Number(attachment?.id);
			if (!Number.isSafeInteger(attachmentId) || attachmentId < 1 || known.has(attachmentId) || attachment.type !== 'audio') continue;
			const meta = attachment.meta || {};
			// The native attachment's top-level title is a WordPress post field.
			// Only the embedded song title belongs in automatic track metadata.
			const embeddedTitle = songTitle(attachment.djroxyplayer_song_title ?? meta.title);
			// WordPress's native audio media response exposes length_formatted
			// as fileLength. Do not treat false/null as a measured duration.
			const formatted = attachment.fileLength;
			const supplied = meta.length ?? attachment.length;
			const length = typeof formatted === 'string' && /^\d+(?::[0-5]\d){1,2}$/.test(formatted)
				? formatted.split(':').reduce((seconds, part) => seconds * 60 + Number(part), 0)
				: (typeof supplied === 'number' || (typeof supplied === 'string' && supplied.trim() !== '') ? Number(supplied) : NaN);
			const cover = [attachment.thumb?.src, attachment.image?.src].find((src) => src && src !== attachment.icon) || '';
			const media = {
				id: attachmentId,
				title: embeddedTitle,
				artist: meta.artist || '',
				filename: attachment.filename || '',
				cover,
				url: attachment.url || '',
			};
			tracks.push({
				id: 0, source_type: 'media', attachment_id: media.id, external_url: null,
				title_override: null, artist_override: null, auto_title: embeddedTitle || null,
				auto_artist: meta.artist || null, artwork_attachment_id: 0,
				duration_seconds: Number.isFinite(length) && length >= 0 ? length : null, art: '', media,
			});
			known.add(media.id);
			added++;
		}
		if (added) { setDirty(); renderTracks(); }
		if (tracks.length >= config.limit) showNotice(sprintf(__('Editor limit: %d tracks.', 'djroxyplayer-lite'), config.limit), true);
	};

	// Use a detached native audio element. Metadata-only requests are not full
	// downloads controlled by our script; abort promptly on timeout or close.
	const validUrl = (value) => {
		const trimmed=value.trim();
		if(trimmed.length>config.urlMaxLength||/[\x00-\x20\\]/.test(trimmed))throw new Error(__('Enter a direct HTTP(S) audio URL.', 'djroxyplayer-lite'));
		const url = new URL(trimmed);
		if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw new Error(__('Enter a direct HTTP(S) audio URL.', 'djroxyplayer-lite'));
		return url.href;
	};
	const probeDuration = (url, signal) => new Promise((resolve) => {
		const audio = new Audio();
		audio.preload = 'metadata';
		let timer;
		let finished = false;
		const done = (duration) => {
			if (finished) return;
			finished = true;
			clearTimeout(timer);
			signal.removeEventListener('abort', abort);
			audio.onloadedmetadata = null;
			audio.onerror = null;
			audio.removeAttribute('src');
			audio.load();
			resolve(duration);
		};
		const abort = () => done(null);
		if (signal.aborted) { done(null); return; }
		signal.addEventListener('abort', abort, { once: true });
		audio.onloadedmetadata = () => done(Number.isFinite(audio.duration) && audio.duration >= 0 ? audio.duration : null);
		audio.onerror = () => done(null);
		timer = setTimeout(abort, 8000);
		audio.src = url;
	});

	// Reuse the production parser and its network/size/timeout guards.
	const readTags = async (url,signal) => {
		try {
			const module=await loadMetadata();
			if(signal.aborted||!module.canProbeUrl(url))return {};
			const tags=await module.readRemoteMetadata(url,signal);
			if(signal.aborted)return {};
			return { title:tags.metadataTitle,artist:tags.metadataArtist,cover:allocateCover(tags.coverBlob) };
		} catch { return {}; }
	};
	const safeDuration = async (url,signal) => {
		try {
			const module=await loadMetadata();
			return !signal.aborted&&module.canProbeUrl(url)?await probeDuration(url,signal):null;
		} catch {return null;}
	};

	const discardProbe = () => {
		probeController?.abort();
		probeController = null;
		if (urlResult?.cover) releaseCover(urlResult.cover);
		urlResult = null;
	};
	const testUrl = async () => {
		discardProbe();
		let url;
		try { url = validUrl(urlForm.elements.url.value); }
		catch { urlStatus.textContent = __('Enter a direct HTTP(S) audio URL.', 'djroxyplayer-lite'); return; }
		const controller = new AbortController();
		probeController = controller;
		const timeout = setTimeout(() => controller.abort(), 9000);
		urlStatus.textContent = __('Checking audio metadata…', 'djroxyplayer-lite');
		const [duration, tags] = await Promise.all([
			safeDuration(url, controller.signal),
			readTags(url, controller.signal),
		]);
		clearTimeout(timeout);
		if (probeController !== controller) {
			if (tags.cover) releaseCover(tags.cover);
			return;
		}
		urlResult = { url, duration, ...tags };
		urlStatus.textContent = duration === null ? __('Audio could not be verified. You can still add the URL.', 'djroxyplayer-lite') : sprintf(__('Audio metadata available: %s', 'djroxyplayer-lite'), time(duration));
	};
	const openUrl = (index = null) => {
		discardProbe();
		editingUrl = index;
		const track = index === null ? null : tracks[index];
		urlForm.elements.url.value = track?.external_url || '';
		urlForm.elements.title.value = track?.title_override ?? '';
		urlForm.elements.artist.value = track?.artist_override ?? '';
		urlStatus.textContent = '';
		find('[data-djroxyplayer-url-submit]').textContent = track ? __('Save Track', 'djroxyplayer-lite') : __('Add Track', 'djroxyplayer-lite');
		urlDialog.showModal();
	};
	urlForm.elements.url.addEventListener('input', () => { discardProbe(); urlStatus.textContent = ''; });
	urlDialog.addEventListener('close', discardProbe);
	urlForm.addEventListener('submit', async (event) => {
		event.preventDefault();
		let url;
		try { url = validUrl(urlForm.elements.url.value); }
		catch { urlStatus.textContent = __('Enter a direct HTTP(S) audio URL.', 'djroxyplayer-lite'); return; }
		if (editingUrl === null && tracks.length >= config.limit) {
			urlStatus.textContent = sprintf(__('Editor limit: %d tracks.', 'djroxyplayer-lite'), config.limit);
			return;
		}
		const submit = find('[data-djroxyplayer-url-submit]');
		if (submit.disabled) return;
		const editIndex = editingUrl;
		if (urlResult?.url !== url && (editIndex === null || tracks[editIndex]?.external_url !== url)) {
			submit.disabled = true;
			try { await testUrl(); } finally { submit.disabled = false; }
			if (!urlDialog.open || editingUrl !== editIndex || urlResult?.url !== url) return;
		}
		const old = editingUrl === null ? null : tracks[editingUrl];
		const same = old?.external_url === url;
		const tested = urlResult?.url === url ? urlResult : null;
		const track = {
			...old, id: old?.id || 0, source_type: 'url', attachment_id: 0, external_url: url,
			title_override: urlForm.elements.title.value || null, artist_override: urlForm.elements.artist.value || null,
			auto_title: tested?.title || (same ? old.auto_title : null),
			auto_artist: tested?.artist || (same ? old.auto_artist : null),
			duration_seconds: tested ? tested.duration : (same ? old.duration_seconds : null),
			artwork_attachment_id: old?.artwork_attachment_id || 0, art: old?.art || '', media: null,
			unverified: tested ? tested.duration === null : !same || old.unverified,
			embeddedCover: tested?.cover || (same ? old.embeddedCover : ''),
		};
		if (old?.embeddedCover && old.embeddedCover !== track.embeddedCover) releaseCover(old.embeddedCover);
		if (tested) delete tested.cover;
		if (editingUrl === null) tracks.push(track);
		else tracks[editingUrl] = track;
		urlDialog.close();
		setDirty();
		renderTracks();
	});
	root.addEventListener('click', (event) => {
		const button = event.target.closest('[data-djroxyplayer-action]');
		if (!button || !root.contains(button) || busy) return;
		const index = Number(button.closest('tr')?.dataset.djroxyplayerIndex);
		const track = tracks[index];
		switch (button.dataset.djroxyplayerAction) {
			case 'cover':
				selectMedia('image', ([item]) => { if (item) { cover = imageUrl(item); coverId = Number(item.id); setDirty(); renderCover(); } });
				break;
			case 'remove-cover': cover = ''; coverId = 0; setDirty(); renderCover(); break;
			case 'media': selectMedia('audio', addMedia); break;
			case 'url': openUrl(); break;
			case 'edit-url': openUrl(index); break;
			case 'test-url': testUrl(); break;
			case 'cancel-url': urlDialog.close(); break;
			case 'artwork':
				selectMedia('image', ([item]) => {
					if (item) { track.art = imageUrl(item); track.artwork_attachment_id = Number(item.id); setDirty(); renderTracks(); }
				}, track.artwork_attachment_id ? () => { track.art = ''; track.artwork_attachment_id = 0; setDirty(); renderTracks(); } : null);
				break;
			case 'up': move(index, index - 1, 'up'); break;
			case 'down': move(index, index + 1, 'down'); break;
			case 'remove':
				if (track.embeddedCover) releaseCover(track.embeddedCover);
				tracks.splice(index, 1); setDirty(); renderTracks();
				break;
		}
	});
	list.addEventListener('dragstart', (event) => {
		const handle = event.target.closest('[data-djroxyplayer-action="drag"]');
		if (!handle) return;
		const row = handle.closest('tr');
		dragIndex = Number(row.dataset.djroxyplayerIndex);
		row.setAttribute('data-djroxyplayer-dragging', '');
		event.dataTransfer.effectAllowed = 'move';
		event.dataTransfer.setData('text/plain', 'djroxyplayer-track');
	});
	list.addEventListener('dragover', (event) => {
		if (dragIndex === null) return;
		const row = event.target.closest('tr');
		if (!row) return;
		event.preventDefault();
		list.querySelectorAll('[data-djroxyplayer-target]').forEach((item) => item.removeAttribute('data-djroxyplayer-target'));
		row.setAttribute('data-djroxyplayer-target', '');
	});
	list.addEventListener('drop', (event) => {
		if (dragIndex === null) return;
		const row = event.target.closest('tr');
		if (!row) return;
		event.preventDefault();
		move(dragIndex, Number(row.dataset.djroxyplayerIndex));
		dragIndex = null;
	});
	list.addEventListener('dragend', () => {
		dragIndex = null;
		list.querySelectorAll('[data-djroxyplayer-dragging],[data-djroxyplayer-target]').forEach((row) => {
			row.removeAttribute('data-djroxyplayer-dragging');
			row.removeAttribute('data-djroxyplayer-target');
		});
	});
	form.addEventListener('input', (event) => {
		if (['name', 'description'].includes(event.target.name)) setDirty();
	});
	form.addEventListener('submit', async (event) => {
		event.preventDefault();
		if (busy) return;
		busy = true;
		form.querySelectorAll('button[type="submit"]').forEach((button) => { button.disabled = true; });
		const payload = {
			operation: 'save', id: Number(playlist.id), revision: playlist.revision ?? null, name: form.elements.name.value,
			description: form.elements.description.value, cover_attachment_id: coverId,
			tracks: tracks.map((track) => Object.fromEntries(
				['id', 'source_type', 'attachment_id', 'external_url', 'title_override', 'artist_override', 'artwork_attachment_id', 'duration_seconds', 'auto_title', 'auto_artist']
					.map((key) => [key, track[key] ?? null])
			)),
		};
		try {
			const result = await request(payload);
			dirty = false;
			const url = new URL(config.base);
			url.searchParams.set('view', 'edit');
			url.searchParams.set('id', result.id);
			url.searchParams.set('saved', '1');
			location.assign(url.href);
		} catch (error) {
			showNotice(error instanceof PlaylistRequestError ? error.message : unknownResult(), true);
			notice.scrollIntoView({ block: 'nearest' });
			busy = false;
			form.querySelectorAll('button[type="submit"]').forEach((button) => { button.disabled = false; });
		}
	});
	renderCover();
	renderTracks();
	// Re-opened URL entries keep persisted text and duration. Read their embedded
	// label only when visible, with at most two concurrent bounded requests.
	const coverQueue = [];
	const attemptedCovers = new WeakSet();
	let coverReads = 0;
	const nextCover = () => {
		if (coverController.signal.aborted) return;
		while (coverReads < 2 && coverQueue.length && coverBytes < coverBudget) {
			const track = coverQueue.shift();
			if (!tracks.includes(track) || track.art || track.embeddedCover) continue;
			coverReads++;
			const controller = new AbortController();
			const abort = () => controller.abort();
			coverController.signal.addEventListener('abort', abort, { once: true });
			const timer = setTimeout(abort, 5000);
			readTags(track.external_url, controller.signal).then((tags) => {
				if (!tags.cover) return;
				if (coverController.signal.aborted || !tracks.includes(track) || track.art || track.embeddedCover) { releaseCover(tags.cover); return; }
				track.embeddedCover = tags.cover;
				const index = tracks.indexOf(track);
				find('.djroxyplayer-artwork', list.children[index])?.replaceWith(artwork(track));
			}).catch(() => {}).finally(() => { clearTimeout(timer); coverController.signal.removeEventListener('abort', abort); coverReads--; nextCover(); });
		}
	};
	if ('IntersectionObserver' in window) {
		coverObserver = new IntersectionObserver((entries) => {
			for (const entry of entries) if (entry.isIntersecting) {
				coverObserver.unobserve(entry.target);
				const track = tracks[Number(entry.target.dataset.djroxyplayerIndex)];
				if (track?.source_type === 'url' && !track.art && !track.embeddedCover && !attemptedCovers.has(track)) {
					attemptedCovers.add(track);coverQueue.push(track);
				}
			}
			nextCover();
		});
		Array.from(list.children).forEach((row) => coverObserver.observe(row));
	}
})();
