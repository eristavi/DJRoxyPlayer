/**
 * Native media-frame integration and scoped playlist editor.
 * No frontend runtime, global selectors, remote server proxy or shared globals.
 */
(() => {
	'use strict';
	const root = document.querySelector('.roxyplayer-root');
	if (!root || root.dataset.roxyplayerMounted) return;
	root.dataset.roxyplayerMounted = 'true';

	const { __, _n, sprintf } = wp.i18n;
	const tr = (message) => __(message, 'roxyplayer-lite');
	const find = (selector, scope = root) => scope.querySelector(selector);
	const config = JSON.parse(find('[data-roxyplayer-config]').textContent);
	const notice = find('[data-roxyplayer-notice]');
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
		notice.toggleAttribute('data-roxyplayer-error', error);
	};
	const request = async (data) => {
		const body = new URLSearchParams({
			action: 'roxyplayer_playlist_mutation',
			nonce: config.nonce,
			payload: JSON.stringify(data),
		});
		const response = await fetch(config.ajax, { method: 'POST', credentials: 'same-origin', body });
		const json = await response.json().catch(() => null);
		if (!response.ok || !json?.success) {
			throw new Error(json?.data?.message || tr('The request failed. Your changes were not saved.'));
		}
		return json.data;
	};

	if (config.mode === 'overview') {
		const dialog = find('[data-roxyplayer-delete]');
		let pending = null;
		let busy = false;
		const perform = async (operation, id) => {
			if (busy) return;
			busy = true;
			try {
				await request({ operation, id });
				location.reload();
			} catch (error) {
				showNotice(error.message, true);
				busy = false;
			}
		};
		root.addEventListener('click', (event) => {
			const action = event.target.closest('[data-roxyplayer-action]');
			if (!action || !root.contains(action) || busy) return;
			if (action.dataset.roxyplayerAction === 'duplicate') {
				perform('duplicate', Number(action.dataset.roxyplayerId));
			} else if (action.dataset.roxyplayerAction === 'delete') {
				pending = Number(action.dataset.roxyplayerId);
				find('[data-roxyplayer-delete-message]').textContent = action.dataset.roxyplayerName;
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

	const form = find('[data-roxyplayer-editor]');
	const list = find('[data-roxyplayer-tracks]');
	const state = find('[data-roxyplayer-state]');
	const urlDialog = find('[data-roxyplayer-url-dialog]');
	const urlForm = find('[data-roxyplayer-url-form]');
	const urlStatus = find('[data-roxyplayer-url-status]');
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
		state.textContent = tr('Unsaved changes');
		state.removeAttribute('data-roxyplayer-saved');
	};
	if (playlist.id) state.setAttribute('data-roxyplayer-saved', '');
	else setDirty();

	const protectDraft = (event) => {
		if (!dirty) return;
		event.preventDefault();
		event.returnValue = '';
	};
	window.addEventListener('beforeunload', protectDraft);
	window.addEventListener('pagehide', () => {
		probeController?.abort();
		coverController.abort();
		for (const track of tracks) if (track.embeddedCover) URL.revokeObjectURL(track.embeddedCover);
		releaseMediaFrame();
		window.removeEventListener('beforeunload', protectDraft);
	}, { once: true });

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
			return decodeURIComponent(name || '') || tr('Online audio');
		} catch {
			return tr('Online audio');
		}
	};
	const title = (track) => track.title_override ?? (track.auto_title || track.media?.title || track.media?.filename || (track.source_type === 'media' ? tr('Missing audio') : filename(track.external_url)));
	const artist = (track) => track.artist_override ?? (track.auto_artist || track.media?.artist || '');
	const updateSummary = () => {
		const known = tracks.reduce((sum, track) => sum + (track.duration_seconds ?? 0), 0);
		const unknown = tracks.filter((track) => track.duration_seconds === null).length;
		find('[data-roxyplayer-summary]').textContent =
			sprintf(_n('%d track', '%d tracks', tracks.length, 'roxyplayer-lite'), tracks.length) + ' · ' + time(known) +
			(unknown ? ' + ' + sprintf(tr('%d unknown'), unknown) : '');
		find('[data-roxyplayer-empty]').hidden = tracks.length !== 0;
	};
	const image = (url, alt = '') => {
		const node = element('img');
		node.src = url;
		node.alt = alt;
		node.addEventListener('error', () => node.remove(), { once: true });
		return node;
	};
	const renderCover = () => {
		const box = find('[data-roxyplayer-cover]');
		box.replaceChildren();
		if (cover) box.append(image(cover));
		else box.append(icon('format-image'), element('span', '', tr('Cover artwork')));
		find('[data-roxyplayer-action="remove-cover"]').hidden = !coverId;
		find('[data-roxyplayer-action="cover"]').textContent = coverId ? tr('Change cover') : tr('Select cover');
	};
	const actionButton = (action, label, glyph) => {
		const button = element('button', 'roxyplayer-icon-button');
		button.type = 'button';
		button.dataset.roxyplayerAction = action;
		button.title = label;
		button.setAttribute('aria-label', label);
		button.append(icon(glyph));
		return button;
	};
	const artwork = (track) => {
		const button = element('button', 'roxyplayer-artwork');
		button.type = 'button';
		button.dataset.roxyplayerAction = 'artwork';
		button.title = tr('Change track artwork');
		button.setAttribute('aria-label', tr('Change track artwork'));
		const vinyl = element('span', 'roxyplayer-record');
		const label = element('span', 'roxyplayer-record-label');
		const automaticTitle = track.title_override || track.auto_title || track.media?.title || '';
		const art = track.art || track.media?.cover || track.embeddedCover || '';
		label.textContent = automaticTitle ? (automaticTitle + (artist(track) ? ' · ' + artist(track) : '')).slice(0, 52) : 'ROXY';
		if (art) {
			const picture = image(art);
			label.replaceChildren(picture);
			picture.addEventListener('error', () => { label.textContent = automaticTitle.slice(0, 30) || 'ROXY'; }, { once: true });
		}
		vinyl.append(label);
		button.append(vinyl, icon('edit'));
		return button;
	};
	const inlineField = (track, field, label, value, index) => {
		const input = element('input', 'roxyplayer-inline-field');
		input.type = 'text';
		input.dataset.roxyplayerField = field;
		input.maxLength = 512;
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
				find('.roxyplayer-artwork', row)?.replaceWith(artwork(track));
			}
		});
		return input;
	};
	const renderTracks = () => {
		const fragment = document.createDocumentFragment();
		tracks.forEach((track, index) => {
			const row = element('tr');
			row.dataset.roxyplayerIndex = String(index);
			row.setAttribute('role', 'row');
			const gripCell = element('td');
			const grip = actionButton('drag', tr('Drag to reorder'), 'menu');
			grip.classList.add('roxyplayer-drag');
			grip.draggable = true;
			gripCell.append(grip);
			const number = element('td', 'roxyplayer-num', String(index + 1));
			const content = element('td');
			const cell = element('div', 'roxyplayer-track-cell');
			const metadata = element('div', 'roxyplayer-track-meta');
			metadata.append(
				inlineField(track, 'title_override', tr('Track name'), title(track), index),
				inlineField(track, 'artist_override', tr('Artist'), artist(track), index)
			);
			if (track.source_type === 'url') {
				const source = element('button', 'roxyplayer-source roxyplayer-link');
				source.type = 'button';
				source.dataset.roxyplayerAction = 'edit-url';
				let host = '';
				try { host = new URL(track.external_url).hostname; } catch {}
				source.append(icon('admin-links'), element('span', '', tr('From URL') + ' · ' + host + (track.unverified ? ' · ' + tr('Unverified') : '')));
				metadata.append(source);
			} else {
				const source = element('span', 'roxyplayer-source');
				source.append(icon('open-folder'), element('span', '', tr('Media Library') + (track.media ? '' : ' · ' + tr('Missing source'))));
				metadata.append(source);
			}
			cell.append(artwork(track), metadata);
			content.append(cell);
			const duration = element('td', 'roxyplayer-num', track.duration_seconds === null ? '—' : time(track.duration_seconds));
			const controls = element('td');
			const buttons = element('div', 'roxyplayer-track-actions');
			const up = actionButton('up', tr('Move up'), 'arrow-up-alt2');
			const down = actionButton('down', tr('Move down'), 'arrow-down-alt2');
			up.disabled = index === 0;
			down.disabled = index === tracks.length - 1;
			buttons.append(up, down, actionButton('remove', tr('Remove track'), 'trash'));
			controls.append(buttons);
			duration.dataset.roxyplayerLabel = tr('Duration');
			for (const item of [gripCell, number, content, duration, controls]) item.setAttribute('role', 'cell');
			row.append(gripCell, number, content, duration, controls);
			fragment.append(row);
		});
		list.replaceChildren(fragment);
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
			const target = find('[data-roxyplayer-action="' + focusAction + '"]', row);
			if (target.disabled) find('[data-roxyplayer-action="drag"]', row).focus();
			else target.focus();
		}
	};

	const selectMedia = (kind, callback, restore) => {
		releaseMediaFrame();
		mediaFrame = wp.media({
			title: kind === 'audio' ? tr('Add audio to playlist') : tr('Select artwork'),
			library: { type: kind },
			button: { text: kind === 'audio' ? tr('Add to Playlist') : tr('Select artwork') },
			multiple: kind === 'audio',
		});
		const frame = mediaFrame;
		// The core Library state defaults to Upload Files for a new user.
		// Set our frame's content locally without persisting a global user setting.
		frame.state('library').set({ content: 'browse', contentUserSetting: false });
		frame.on('open', () => frame.content.mode('browse'));
		frame.on('select', () => callback(frame.state().get('selection').toJSON()));
		if (restore) {
			frame.on('open', () => {
				const toolbar = frame.toolbar.get();
				if (toolbar?.set) {
					toolbar.set('roxyplayer-restore', {
						text: tr('Restore original artwork'),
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
			if (known.has(Number(attachment.id)) || attachment.type !== 'audio') continue;
			const meta = attachment.meta || {};
			// WordPress's native audio media response exposes length_formatted
			// as fileLength. Do not treat false/null as a measured duration.
			const formatted = attachment.fileLength;
			const supplied = meta.length ?? attachment.length;
			const length = typeof formatted === 'string' && /^\d+(?::[0-5]\d){1,2}$/.test(formatted)
				? formatted.split(':').reduce((seconds, part) => seconds * 60 + Number(part), 0)
				: (typeof supplied === 'number' || (typeof supplied === 'string' && supplied.trim() !== '') ? Number(supplied) : NaN);
			const cover = [attachment.thumb?.src, attachment.image?.src].find((src) => src && src !== attachment.icon) || '';
			const media = {
				id: Number(attachment.id),
				title: meta.title || '',
				artist: meta.artist || '',
				filename: attachment.filename || '',
				cover,
				url: attachment.url || '',
			};
			tracks.push({
				id: 0, source_type: 'media', attachment_id: media.id, external_url: null,
				title_override: null, artist_override: null, auto_title: meta.title || null,
				auto_artist: meta.artist || null, artwork_attachment_id: 0,
				duration_seconds: Number.isFinite(length) && length >= 0 ? length : null, art: '', media,
			});
			known.add(media.id);
			added++;
		}
		if (added) { setDirty(); renderTracks(); }
		if (tracks.length >= config.limit) showNotice(sprintf(tr('Editor limit: %d tracks.'), config.limit), true);
	};

	// Use a detached native audio element. Metadata-only requests are not full
	// downloads controlled by our script; abort promptly on timeout or close.
	const validUrl = (value) => {
		const url = new URL(value.trim());
		if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw new Error(tr('Enter a direct HTTP(S) audio URL.'));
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

	// Strictly bounded ID3 prefix inspection. Never read a full response when
	// the origin ignores Range; metadata is optional when CORS is restricted.
	const readPrefix = async (url, signal) => {
		const limit = 262144;
		const response = await fetch(url, { headers: { Range: 'bytes=0-' + (limit - 1) }, signal, credentials: 'omit', redirect: 'error' });
		if (response.status !== 206 || !response.body) {
			await response.body?.cancel();
			return null;
		}
		const reader = response.body.getReader();
		const chunks = [];
		let size = 0;
		try {
			while (size < limit) {
				const { value, done } = await reader.read();
				if (done) break;
				const part = value.subarray(0, limit - size);
				chunks.push(part);
				size += part.length;
			}
		} finally { await reader.cancel().catch(() => {}); }
		const bytes = new Uint8Array(size);
		let offset = 0;
		for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
		return bytes;
	};
	const id3Text = (bytes) => {
		if (bytes.length < 2) return '';
		try {
			return new TextDecoder(['windows-1252', 'utf-16', 'utf-16be', 'utf-8'][bytes[0]] || 'utf-8')
				.decode(bytes.subarray(1)).replace(/\0/g, '').trim().slice(0, 512);
		} catch { return ''; }
	};
	const readId3 = (bytes) => {
		const result = {};
		if (!bytes || bytes.length < 10 || String.fromCharCode(...bytes.subarray(0, 3)) !== 'ID3') return result;
		const version = bytes[3];
		if (![3, 4].includes(version) || (bytes[5] & 0xC0)) return result;
		const sync = (offset) => (bytes[offset] << 21) | (bytes[offset + 1] << 14) | (bytes[offset + 2] << 7) | bytes[offset + 3];
		const end = Math.min(bytes.length, 10 + sync(6));
		const view = new DataView(bytes.buffer);
		for (let offset = 10; offset + 10 <= end;) {
			const id = String.fromCharCode(...bytes.subarray(offset, offset + 4));
			const length = version === 4 ? sync(offset + 4) : view.getUint32(offset + 4);
			if (!/^[A-Z0-9]{4}$/.test(id) || length <= 0 || offset + 10 + length > end) break;
			const frame = bytes.subarray(offset + 10, offset + 10 + length);
			if (bytes[offset + 9] === 0) {
				if (id === 'TIT2') result.title = id3Text(frame);
				if (id === 'TPE1') result.artist = id3Text(frame);
				// APIC: accept bounded JPEG/PNG only; no SVG or external pointers.
				if (id === 'APIC' && !result.cover && frame[0] <= 3) {
					const mimeEnd = frame.indexOf(0, 1);
					if (mimeEnd > 0 && mimeEnd + 2 < frame.length) {
						const mime = new TextDecoder().decode(frame.subarray(1, mimeEnd));
						const wide = frame[0] === 1 || frame[0] === 2;
						let start = mimeEnd + 2;
						while (start < frame.length && (wide ? frame[start] !== 0 || frame[start + 1] !== 0 : frame[start] !== 0)) start += wide ? 2 : 1;
						start += wide ? 2 : 1;
						if (['image/jpeg', 'image/png'].includes(mime) && start < frame.length) {
							result.cover = URL.createObjectURL(new Blob([frame.subarray(start)], { type: mime }));
						}
					}
				}
			}
			offset += 10 + length;
		}
		return result;
	};
	const discardProbe = () => {
		probeController?.abort();
		probeController = null;
		if (urlResult?.cover) URL.revokeObjectURL(urlResult.cover);
		urlResult = null;
	};
	const testUrl = async () => {
		discardProbe();
		let url;
		try { url = validUrl(urlForm.elements.url.value); }
		catch { urlStatus.textContent = tr('Enter a direct HTTP(S) audio URL.'); return; }
		const controller = new AbortController();
		probeController = controller;
		const timeout = setTimeout(() => controller.abort(), 9000);
		urlStatus.textContent = tr('Checking audio metadata…');
		const [duration, tags] = await Promise.all([
			probeDuration(url, controller.signal),
			readPrefix(url, controller.signal).then(readId3).catch(() => ({})),
		]);
		clearTimeout(timeout);
		if (probeController !== controller) {
			if (tags.cover) URL.revokeObjectURL(tags.cover);
			return;
		}
		urlResult = { url, duration, ...tags };
		urlStatus.textContent = duration === null ? tr('Audio could not be verified. You can still add the URL.') : tr('Audio metadata available: ') + time(duration);
	};
	const openUrl = (index = null) => {
		discardProbe();
		editingUrl = index;
		const track = index === null ? null : tracks[index];
		urlForm.elements.url.value = track?.external_url || '';
		urlForm.elements.title.value = track?.title_override ?? '';
		urlForm.elements.artist.value = track?.artist_override ?? '';
		urlStatus.textContent = '';
		find('[data-roxyplayer-url-submit]').textContent = track ? tr('Save Track') : tr('Add Track');
		urlDialog.showModal();
	};
	urlForm.elements.url.addEventListener('input', () => { discardProbe(); urlStatus.textContent = ''; });
	urlDialog.addEventListener('close', discardProbe);
	urlForm.addEventListener('submit', async (event) => {
		event.preventDefault();
		let url;
		try { url = validUrl(urlForm.elements.url.value); }
		catch { urlStatus.textContent = tr('Enter a direct HTTP(S) audio URL.'); return; }
		if (editingUrl === null && tracks.length >= config.limit) {
			urlStatus.textContent = sprintf(tr('Editor limit: %d tracks.'), config.limit);
			return;
		}
		const submit = find('[data-roxyplayer-url-submit]');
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
		if (old?.embeddedCover && old.embeddedCover !== track.embeddedCover) URL.revokeObjectURL(old.embeddedCover);
		if (tested) delete tested.cover;
		if (editingUrl === null) tracks.push(track);
		else tracks[editingUrl] = track;
		urlDialog.close();
		setDirty();
		renderTracks();
	});
	root.addEventListener('click', (event) => {
		const button = event.target.closest('[data-roxyplayer-action]');
		if (!button || !root.contains(button) || busy) return;
		const index = Number(button.closest('tr')?.dataset.roxyplayerIndex);
		const track = tracks[index];
		switch (button.dataset.roxyplayerAction) {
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
				if (track.embeddedCover) URL.revokeObjectURL(track.embeddedCover);
				tracks.splice(index, 1); setDirty(); renderTracks();
				break;
		}
	});
	list.addEventListener('dragstart', (event) => {
		const handle = event.target.closest('[data-roxyplayer-action="drag"]');
		if (!handle) return;
		const row = handle.closest('tr');
		dragIndex = Number(row.dataset.roxyplayerIndex);
		row.setAttribute('data-roxyplayer-dragging', '');
		event.dataTransfer.effectAllowed = 'move';
		event.dataTransfer.setData('text/plain', 'roxyplayer-track');
	});
	list.addEventListener('dragover', (event) => {
		if (dragIndex === null) return;
		const row = event.target.closest('tr');
		if (!row) return;
		event.preventDefault();
		list.querySelectorAll('[data-roxyplayer-target]').forEach((item) => item.removeAttribute('data-roxyplayer-target'));
		row.setAttribute('data-roxyplayer-target', '');
	});
	list.addEventListener('drop', (event) => {
		if (dragIndex === null) return;
		const row = event.target.closest('tr');
		if (!row) return;
		event.preventDefault();
		move(dragIndex, Number(row.dataset.roxyplayerIndex));
		dragIndex = null;
	});
	list.addEventListener('dragend', () => {
		dragIndex = null;
		list.querySelectorAll('[data-roxyplayer-dragging],[data-roxyplayer-target]').forEach((row) => {
			row.removeAttribute('data-roxyplayer-dragging');
			row.removeAttribute('data-roxyplayer-target');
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
			operation: 'save', id: Number(playlist.id), name: form.elements.name.value,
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
			showNotice(error.message, true);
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
	let coverReads = 0;
	const nextCover = () => {
		if (coverController.signal.aborted) return;
		while (coverReads < 2 && coverQueue.length) {
			const track = coverQueue.shift();
			if (!tracks.includes(track) || track.art || track.embeddedCover) continue;
			coverReads++;
			const controller = new AbortController();
			const abort = () => controller.abort();
			coverController.signal.addEventListener('abort', abort, { once: true });
			const timer = setTimeout(abort, 5000);
			readPrefix(track.external_url, controller.signal).then(readId3).then((tags) => {
				if (!tags.cover) return;
				if (coverController.signal.aborted || !tracks.includes(track) || track.art || track.embeddedCover) { URL.revokeObjectURL(tags.cover); return; }
				track.embeddedCover = tags.cover;
				const index = tracks.indexOf(track);
				find('.roxyplayer-artwork', list.children[index])?.replaceWith(artwork(track));
			}).catch(() => {}).finally(() => { clearTimeout(timer); coverController.signal.removeEventListener('abort', abort); coverReads--; nextCover(); });
		}
	};
	if ('IntersectionObserver' in window) {
		const observer = new IntersectionObserver((entries) => {
			for (const entry of entries) if (entry.isIntersecting) {
				observer.unobserve(entry.target);
				const track = tracks[Number(entry.target.dataset.roxyplayerIndex)];
				if (track?.source_type === 'url' && !track.art) coverQueue.push(track);
			}
			nextCover();
		});
		Array.from(list.children).forEach((row) => observer.observe(row));
		window.addEventListener('pagehide', () => observer.disconnect(), { once: true });
	}
})();
