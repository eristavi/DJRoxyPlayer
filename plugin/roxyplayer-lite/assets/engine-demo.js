/** Browser-generated illustrative audio; never used in published content. */
import { N } from './engine-media.js?ver=0.0.36';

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


/** Local silent fixture with illustrative peaks, explicitly marked as a demo. */
export function createDemoTrack(title = 'Sunset Sessions, Vol. 01', duration = 16, seed = 1, artist = 'DJ ROXY') {
	const file = silentFile(title, duration);
	return {
		file, source: 'local', fallbackTitle: title, demo: true, duration,
		autoTitle: title, autoArtist: artist, format: 'DEMO', peaks: demoPeaks(seed),
	};
}

/** Same silent illustrative collection for the Settings Studio and editor. */
export function createDemoPlaylist() {
	const tracks = ['Sunset Sessions, Vol. 01', 'After Hours', 'Coastal Frequencies', 'The Vinyl Selection'].map(
		(title, index) => createDemoTrack(title, 16 + index * 4, index + 1)
	);
	return { playlist: true, name: 'The DJ ROXY collection', tracks };
}
