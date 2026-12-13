/** Pure shared media utilities. Safe in browser windows and workers.
 * No DOM, audio context, network or queued work at module evaluation.
 */
import {
	MAX_URL_LENGTH, DURATION_TOLERANCE_MIN, DURATION_TOLERANCE_MAX,
	DURATION_TOLERANCE_FRACTION,
} from './contract.js?ver=0.0.38';

export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
export const delay = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));

/** Compare a bounded ASCII signature without creating a temporary array. */
export function matchesAscii(bytes, offset, label) {
	if (!Number.isSafeInteger(offset) || offset < 0 || offset + label.length > bytes.length) return false;
	for (let i = 0; i < label.length; i++) {
		if (bytes[offset + i] !== label.charCodeAt(i)) return false;
	}
	return true;
}

/** ID3 uses a four-byte 28-bit syncsafe integer, not a regular uint32. */
export function readSyncsafe(bytes, offset) {
	if (!Number.isSafeInteger(offset) || offset < 0 || offset + 4 > bytes.length ||
		((bytes[offset] | bytes[offset+1] | bytes[offset+2] | bytes[offset+3]) & 128)) return -1;
	return bytes[offset]*2097152 + bytes[offset+1]*16384 + bytes[offset+2]*128 + bytes[offset+3];
}

/** An actual strong entity-tag. Weak validators never admit strict ranges. */
export function strongETag(value) {
	return typeof value === 'string' && value.length <= 256 && /^"[\x21\x23-\x7e\x80-\xff]*"$/.test(value);
}

export function safeUrl(value) {
	if (typeof value !== 'string' || value.length > MAX_URL_LENGTH || /[\x00-\x20\\]/.test(value)) return '';
	try {
		const url = new URL(value);
		return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.href : '';
	} catch { return ''; }
}

export function waveformDurationMatches(expected,actual) {
	return Number.isFinite(expected)&&expected>0&&Number.isFinite(actual)&&actual>0&&
		Math.abs(expected-actual)<=Math.max(DURATION_TOLERANCE_MIN,Math.min(DURATION_TOLERANCE_MAX,actual*DURATION_TOLERANCE_FRACTION));
}

/** Refuse obvious private-network literals for cross-origin optional probes. */
export function canProbeUrl(value) {
	const normalized=safeUrl(value);
	if(!normalized)return false;
	const url = new URL(normalized);
	if(location.protocol==='https:'&&url.protocol!=='https:')return false;
	if (url.origin === location.origin) return true;
	const host = url.hostname.toLowerCase().replace(/\.$/, '');
	if (!host.includes('.') || host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal') || host.endsWith('.test')) return false;
	if (host.startsWith('[')) return false;
	const ip = host.split('.').map(Number);
	if (ip.length === 4 && ip.every(Number.isInteger)) {
		const [a, b] = ip;
		if (a === 0 || a === 10 || a === 127 || a >= 224 || (a === 169 && b === 254) ||
			(a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) ||
			(a === 100 && b >= 64 && b <= 127) || (a === 198 && (b === 18 || b === 19))) return false;
	}
	return true;
}

