/** Shared optional-I/O lifecycle and bounded streaming primitives.
 * Callers retain their own origin, credentials, validator, budget and error
 * policies. None of these helpers requests audio or allocates PCM by itself.
 */
export async function cancelBody(response) {
	try { await response?.body?.cancel(); } catch {}
}

/** Abort the exact owned request on timeout, parent cancellation or exit. */
export async function withTimeout(signal, milliseconds, work) {
	const controller = new AbortController();
	const abort = () => controller.abort();
	if (signal?.aborted) abort();
	else signal?.addEventListener('abort', abort, { once: true });
	const timer = setTimeout(abort, milliseconds);
	try {
		return await work(controller.signal);
	} finally {
		clearTimeout(timer);
		controller.abort();
		signal?.removeEventListener('abort', abort);
	}
}

/** A deadline for an already-started promise, not cancellation of native work.
 * The caller remains responsible for decoder/context cleanup.
 */
export async function awaitWithTimeout(promise, milliseconds, code) {
	let timer;
	try {
		return await Promise.race([
			promise,
			new Promise((_, reject) => {
				timer = setTimeout(() => reject(new Error(code)), milliseconds);
			}),
		]);
	} finally {
		clearTimeout(timer);
	}
}

/** Validate an identity-coded 206 and exact requested range. Size policy is
 * passed in explicitly; the range may end at EOF, never at an arbitrary byte.
 */
export function validateRange(response, start, end, maxRange, maxTotal = Number.MAX_SAFE_INTEGER) {
	const match = /^bytes (\d+)-(\d+)\/(\d+)$/.exec(response.headers.get('content-range') || '');
	const encoding = response.headers.get('content-encoding');
	if (response.status !== 206 || !response.body || !match ||
		(encoding && encoding.toLowerCase() !== 'identity')) throw new Error('network');
	const first = Number(match[1]), last = Number(match[2]), total = Number(match[3]);
	if (!Number.isSafeInteger(total) || total < 1 || total > maxTotal)
		throw new Error(total > maxTotal ? 'limit' : 'network');
	const size = last - first + 1;
	const length = response.headers.get('content-length');
	if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || end < start ||
		!Number.isSafeInteger(first) || !Number.isSafeInteger(last) ||
		first !== start || last !== Math.min(end, total - 1) ||
		!Number.isSafeInteger(size) || size < 1 || size > maxRange ||
		(length !== null && (!/^\d+$/.test(length) || Number(length) !== size))) throw new Error('network');
	return { total, size, etag: response.headers.get('etag'), modified: response.headers.get('last-modified') };
}

/** Consume streamed bytes under a hard JS retention bound. A rejected body is
 * cancelled even if no reader was acquired; release reader ownership on exit.
 */
async function consume(response, limit, sink, exact, check) {
	const declared = response.headers.get('content-length');
	if (!Number.isSafeInteger(limit) || limit < 1 || !response.body ||
		(declared !== null && (!/^\d+$/.test(declared) || Number(declared) > limit ||
			(exact && Number(declared) !== limit)))) {
		await cancelBody(response);
		throw new Error('network');
	}
	let reader, used = 0;
	try {
		reader = response.body.getReader();
		while (true) {
			check?.();
			const { value, done } = await reader.read();
			check?.();
			if (done) break;
			if (!(value instanceof Uint8Array) || value.byteLength > limit - used) throw new Error('network');
			sink(value, used);
			used += value.byteLength;
		}
		if (exact && used !== limit) throw new Error('network');
		return used;
	} finally {
		if (reader) {
			try { await reader.cancel(); } catch {}
			try { reader.releaseLock(); } catch {}
		} else await cancelBody(response);
	}
}

/** Small/exact range responses use one bounded destination buffer. */
export async function readBoundedBytes(response, limit, { exact = false, check } = {}) {
	let data;
	const used = await consume(response, limit, (chunk, offset) => {
		data ??= new Uint8Array(limit);
		data.set(chunk, offset);
	}, exact, check);
	return data ? data.subarray(0, used) : new Uint8Array(0);
}

/** Legacy full-file analysis retains streamed chunks as a Blob rather than
 * copying the whole body into another preallocated byte array.
 */
export async function readBoundedBlob(response, limit, { exact = false } = {}) {
	const chunks = [];
	await consume(response, limit, chunk => chunks.push(chunk), exact);
	return new Blob(chunks, { type: (response.headers.get('content-type') || '').split(';')[0] });
}

/**
 * Bounded, cancellable waiting queue for optional work. Aborting a running
 * operation does not free its slot until the underlying operation settles.
 * A null result means the job was not admitted, not that playback failed.
 */
export function createOptionalQueue(maxWaiting) {
	let active = false;
	const waiting = [];
	function pump() {
		if (active || !waiting.length) return;
		const item = waiting.shift();
		item.signal?.removeEventListener('abort', item.cancel);
		if (item.signal?.aborted) { item.resolve(null); pump(); return; }
		active = true;
		Promise.resolve().then(() => item.signal?.aborted ? null : item.work())
			.then(item.resolve, item.reject).finally(() => { active = false; pump(); });
	}
	return (signal, work) => new Promise((resolve, reject) => {
		if (signal?.aborted || (active && waiting.length >= maxWaiting)) { resolve(null); return; }
		const item = { signal, work, resolve, reject, cancel: null };
		item.cancel = () => {
			const index = waiting.indexOf(item);
			if (index < 0) return;
			waiting.splice(index, 1);
			signal?.removeEventListener('abort', item.cancel);
			resolve(null);
		};
		waiting.push(item);
		signal?.addEventListener('abort', item.cancel, { once: true });
		pump();
	});
}

