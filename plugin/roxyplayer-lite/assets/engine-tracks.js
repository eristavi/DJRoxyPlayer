/** Track normalization, metadata precedence and owned media lifetime.
 * Existing player behavior; the mounted Player remains the state owner.
 */
import { t } from './engine-messages.js?ver=0.0.32';
import { N, safeUrl, normalizeWaveformRef, forgetFile } from './engine-media.js?ver=0.0.32';
import { MAX_METADATA_LENGTH } from './contract.js?ver=0.0.32';

export const clean = value => typeof value === 'string' ? value.slice(0,MAX_METADATA_LENGTH) : '';
export const optional = value => typeof value === 'string' ? clean(value) : null;
export const knownDuration = value => typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : NaN;

export function displayMetadata(track) {
	track.metadataTitle = track.titleOverride ?? track.autoTitle;
	track.metadataArtist = track.artistOverride ?? track.autoArtist;
	track.title = track.titleOverride ?? (track.autoTitle || track.fallbackTitle || t('recording'));
	track.artist = track.artistOverride ?? (track.autoArtist || '');
}

export function normalizeTrack(raw) {
	if (!raw || typeof raw !== 'object') raw = {};
	const file = raw.file instanceof File ? raw.file : null;
	const src = file ? '' : safeUrl(raw.src);
	const track = {
		file, src, url: file ? URL.createObjectURL(file) : src,
		demo: !!file && raw.demo === true,
		source: file ? 'local' : raw.source === 'media' ? 'media' : 'url',
		titleOverride: optional(raw.titleOverride),
		artistOverride: optional(raw.artistOverride),
		autoTitle: clean(raw.autoTitle),
		autoArtist: clean(raw.autoArtist),
		fallbackTitle: clean(raw.fallbackTitle) || (file ? file.name.replace(/\.[^.]+$/,'') : src ? t('recording') : t('unavailableTitle')),
		customArtwork: safeUrl(raw.customArtwork),
		embeddedArtwork: safeUrl(raw.embeddedArtwork),
		embeddedUrl: '',
		duration: knownDuration(raw.duration),
		format: clean(raw.format).slice(0,12) || (file ? file.name.split('.').pop().toUpperCase().slice(0,12) : ''),
		peaks: Array.isArray(raw.peaks) && raw.peaks.length === N && raw.peaks.every(v => Number.isFinite(v) && v >= 0 && v <= 1) ? raw.peaks.slice() : null,
		waveformRef: file?null:normalizeWaveformRef(raw.waveformRef),
		waveformChecked:false,savedWaveformDuration:null,
		metadataChecked: false, metadataPending: false, legacyUnavailable: false, scratchUnavailable: false,
	};
	displayMetadata(track);
	return track;
}

/** Release only object URLs owned by this player, never HTTP media URLs. */
export function releaseTrack(track) {
	if (track.file) URL.revokeObjectURL(track.url);
	if (track.embeddedUrl) URL.revokeObjectURL(track.embeddedUrl);
	forgetFile(track);
}

/** Return a bounded, structured-clone-safe transfer, with no object URLs. */
export function transferTrack(track) {
	return {
		file: track.file, src: track.src, source: track.source, demo: track.demo,
		titleOverride: track.titleOverride, artistOverride: track.artistOverride,
		autoTitle: track.autoTitle, autoArtist: track.autoArtist,
		fallbackTitle: track.fallbackTitle, customArtwork: track.customArtwork,
		embeddedArtwork: track.embeddedArtwork,
		duration: Number.isFinite(track.duration) ? track.duration : null,
		format: track.format, waveformRef: track.waveformRef,
		// Saved peaks are revalidated in a new receiving window. Keep legacy
		// and demo peak transfer exactly as before.
		peaks: track.savedWaveformDuration===null?track.peaks:null,
	};
}

export function localTrack(file) {
	return { file, source: 'local', fallbackTitle: file.name.replace(/\.[^.]+$/,''), format: file.name.split('.').pop().toUpperCase() };
}

