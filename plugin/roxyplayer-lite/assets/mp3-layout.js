/** Shared MP3 frame and file layout parsing. No decoder or network policy. */
import { MP3_MAX_TAG_BYTES } from './contract.js?ver=0.0.34';
import { matchesAscii, readSyncsafe } from './media-utils.js?ver=0.0.34';

const fail = code => { throw new Error(code); };
const HIGH = Object.freeze([0,32,40,48,56,64,80,96,112,128,160,192,224,256,320,0]);
const LOW = Object.freeze([0,8,16,24,32,40,48,56,64,80,96,112,128,144,160,0]);
const BASE_RATES = Object.freeze([44100,48000,32000]);
export const MAX_FRAME_BYTES = 2048;
export const MP3_SAMPLE_RATES = Object.freeze(BASE_RATES.flatMap(rate => [rate, rate/2, rate/4]).sort((a,b) => a-b));

/** One MPEG-1/2/2.5 Layer III header calculation for every provider.
 * The legacy full-file path retains its historical admission differences:
 * it relies on bounded native decode for reserved emphasis/side information.
 * Strict streaming paths continue rejecting them before invoking WebCodecs.
 */
function parseFrame(bytes, at, strict) {
	if (at < 0 || at + 4 > bytes.length || bytes[at] !== 255 || (bytes[at+1] & 224) !== 224) fail('format');
	const version = (bytes[at+1] >> 3) & 3, layer = (bytes[at+1] >> 1) & 3;
	const index = bytes[at+2] >> 4, rateIndex = (bytes[at+2] >> 2) & 3;
	if (version === 1 || layer !== 1 || rateIndex === 3 || (strict && (bytes[at+3] & 3) === 2)) fail('format');
	const bitrate = (version === 3 ? HIGH : LOW)[index];
	if (!bitrate) fail('format');
	const rate = BASE_RATES[rateIndex] / (version === 3 ? 1 : version === 2 ? 2 : 4);
	const channels = (bytes[at+3] >> 6) === 3 ? 1 : 2;
	const samples = version === 3 ? 1152 : 576;
	const length = Math.floor((version === 3 ? 144000 : 72000) * bitrate / rate) + ((bytes[at+2] >> 1) & 1);
	const side = version === 3 ? (channels === 1 ? 17 : 32) : (channels === 1 ? 9 : 17);
	const crc = (bytes[at+1] & 1) ? 0 : 2;
	if (length < (strict ? 4 + crc + side : 4) || (strict && length > MAX_FRAME_BYTES)) fail('format');
	return { version, rate, channels, samples, length };
}

export function frameHeader(bytes, at = 0) {
	return parseFrame(bytes, at, true);
}

export function sameFrameFormat(frame, format) {
	return frame.version === format.version && frame.rate === format.rate && frame.channels === format.channels;
}

/** Shared ID3 prefix layout. Strict readers also validate the footer itself
 * and enforce the tag-probe budget. Legacy already holds a size-admitted file.
 */
function prefix(header, total, strict) {
	if (!matchesAscii(header, 0, 'ID3')) return { start: 0, footer: 0 };
	if (header.length < 10 || header[3] < 2 || header[3] > 4 || (strict && header[4] === 255)) fail('format');
	const tag = readSyncsafe(header, 6);
	if (tag < 0) fail('format');
	if (strict && tag > MP3_MAX_TAG_BYTES) fail('limit');
	const footer = header[3] === 4 && (header[5] & 16) ? 10 : 0;
	const start = 10 + tag + footer;
	if (start + (strict ? 4 : 0) > total) fail('format');
	return { start, footer };
}

function endWithoutTag(start, total, tail) {
	return total - start >= 128 && matchesAscii(tail, 0, 'TAG') ? total - 128 : total;
}

/** Strict range-backed layout for the incremental and rolling providers. */
export async function layout(source) {
	const header = await source.read(0, 9);
	if (header.length !== 10 || source.total < 16) fail('format');
	const { start, footer } = prefix(header, source.total, true);
	if (footer) {
		const bytes = await source.read(start-10, start-1);
		if (!matchesAscii(bytes,0,'3DI') || bytes[3] !== header[3] || bytes[4] !== header[4] ||
			[5,6,7,8,9].some(i => bytes[i] !== header[i])) fail('format');
	}
	const end = source.total - start >= 128 ?
		endWithoutTag(start, source.total, await source.read(source.total-128, source.total-1)) : source.total;
	if (end - start < 8) fail('format');
	const format = frameHeader(await source.read(start, start+3));
	return { start, end, format };
}

/** Legacy exact frame-chain scan of an already admitted full-file buffer.
 * Keep historical duration, two-frame and channel/rate requirements; do not
 * apply the streaming provider's different tag and header admission rules.
 */
export function inspectCompleteMp3(bytes, maxSeconds) {
	try {
		const { start } = prefix(bytes, bytes.length, false);
		const end = endWithoutTag(start, bytes.length, bytes.subarray(Math.max(0, bytes.length-128)));
		let pos = start, samples = 0, frames = 0, rate = 0, channels = 0;
		while (pos < end) {
			if (pos + 4 > end) return null;
			const frame = parseFrame(bytes, pos, false);
			if (pos + frame.length > end || (frames && (rate !== frame.rate || channels !== frame.channels))) return null;
			rate = frame.rate;
			channels = frame.channels;
			samples += frame.samples;
			if (samples / rate > maxSeconds) return null;
			frames++;
			pos += frame.length;
		}
		return frames >= 2 && pos === end ? { seconds: samples/rate, rate, channels } : null;
	} catch { return null; }
}
