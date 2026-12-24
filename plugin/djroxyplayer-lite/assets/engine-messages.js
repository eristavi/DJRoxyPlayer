/** Localized presentation only. Stable state codes never depend on display text.
 * English fallbacks support missing catalogues and standalone module consumers.
 * WordPress supplies gettext strings as inert JSON, never executable code.
 */
// BEGIN GENERATED DJROXYPLAYER ENGLISH MESSAGES
const english = Object.freeze({
  "play": "Play",
  "pause": "Pause",
  "mute": "Mute",
  "unmute": "Unmute",
  "volume": "Volume",
  "previous": "Previous track",
  "next": "Next track",
  "back": "Back 10 seconds",
  "forward": "Forward 10 seconds",
  "shuffle": "Shuffle",
  "repeat": "Repeat",
  "popout": "Open in separate window",
  "jogLabel": "Vinyl jog wheel: hold to pause, turn clockwise or counterclockwise to scratch; arrow keys seek",
  "jogTitle": "Hold and turn the vinyl to scratch. Release to resume playback.",
  "position": "Playback position",
  "collectionKicker": "From the collection",
  "featuredKicker": "Featured recording",
  "playlist": "Playlist",
  "playlistTracks": "Playlist tracks",
  "recording": "Audio recording",
  "unavailableTitle": "Audio unavailable",
  "audioUnavailable": "Audio unavailable.",
  "playlistUnavailable": "Playlist unavailable or empty.",
  "statusDemo": "Demo",
  "statusAudio": "Audio",
  "statusProgress": "Progress only",
  "statusUnavailable": "Unavailable",
  "statusAnalyzing": "Analyzing…",
  "sourceUnavailable": "This audio source is unavailable.",
  "deviceVolume": "Use your device volume controls to adjust the sound.",
  "scratchUnavailable": "Scratch audio unavailable. Vinyl seeking still works.",
  "scratchPreparing": "Preparing scratch audio...",
  "scratchBrowser": "Scratch audio unavailable in this browser. Vinyl seeking still works.",
  "waveformUnavailable": "Waveform unavailable for this file. Playback is still supported.",
  "playbackFailed": "Playback could not start. Try pressing Play again or choose another audio file.",
  "mediaFailed": "This audio file cannot be played by your browser. Try MP3 or WAV.",
  "popupAddress": "Independent player address is unavailable.",
  "popupBlocked": "Your browser blocked the pop-out. Allow pop-ups and try again.",
  "popupAccess": "Could not access the DJRoxy Player window. Close it and try again.",
  "popupOpeningLauncher": "Opening the independent player…",
  "popupOpening": "Opening track in DJRoxy Player…",
  "popupClosed": "The independent window was closed. Open it again to listen.",
  "popupUnconfirmedLauncher": "The independent player did not confirm playback. Open it again or press Play in the window.",
  "popupUnconfirmed": "The pop-out did not confirm the transfer. Your original audio is unaffected.",
  "popupOpened": "Opened in DJRoxy Player. Audio is controlled in the independent window.",
  "popupAutoplayLauncher": "Automatic playback was blocked. Press Play in the independent window.",
  "popupAutoplay": "Automatic playback was blocked. Press Play in the pop-out to continue; this player stays active until then.",
  "popupFailedLauncher": "Could not open this audio in the independent window. Check the source and try again.",
  "popupFailed": "Could not transfer the audio. Your original player is still available.",
  "receiverPlay": "Press Play to start listening here.",
  "receiverContinue": "Press Play to continue here. The original player will keep playing until then.",
  "volumePercent": "%d percent",
  "mutedPercent": "Muted, %d percent",
  "timePosition": "%1$s of %2$s",
  "positionUnavailable": "Playback position unavailable",
  "rowUnavailable": "Unavailable: %s",
  "rowPause": "Pause %s",
  "rowPlay": "Play %s",
  "messageUnknown": "The operation could not be completed. Try again.",
  "mediaNetwork": "The audio connection was interrupted. Check the recording or try again.",
  "mediaAborted": "Audio loading was interrupted. Try pressing Play again.",
  "playbackBlocked": "Playback was blocked by your browser. Press Play again to continue.",
  "pixels": "%d px"
});
// END GENERATED DJROXYPLAYER ENGLISH MESSAGES
let catalog = null;
let catalogNode = null;
let catalogMissing = false;
const own = (value, key) => Object.prototype.hasOwnProperty.call(value, key);

function readCatalog() {
	if (catalog || catalogMissing) return catalog;
	const node = document.querySelector('script[type="application/json"][data-djroxyplayer-messages]');
	if (!node) {
		if (document.readyState === 'complete') catalogMissing = true;
		return null;
	}
	if (node === catalogNode) return null;
	catalogNode = node;
	try {
		const value = JSON.parse(node.textContent);
		if (value && typeof value === 'object' && value.strings && typeof value.strings === 'object') {
			catalog = value;
			return catalog;
		}
	} catch {}
	return null;
}

export function t(key) {
	if (!own(english, key)) return '';
	const strings = readCatalog()?.strings;
	return strings && own(strings, key) && typeof strings[key] === 'string' && strings[key] ?
		strings[key] : english[key];
}

/** Limited presentation formatter: positional or sequential %s/%d and %%.
 * Never interprets translation strings as HTML or code.
 */
function format(pattern, values) {
	let next = 0;
	return pattern.replace(/%(?:([1-9]\d*)\$)?([sd%])/g, (match, position, type) => {
		if (type === '%') return '%';
		const index = position ? Number(position)-1 : next++;
		return index >= 0 && index < values.length ? String(values[index]) : match;
	});
}

export const phrase = (key, ...values) => format(t(key), values);

export function trackCount(count) {
	const plural = readCatalog()?.trackCount;
	const form = plural?.forms?.[plural?.indices?.[count]];
	const pattern = typeof form === 'string' && form ? form : count === 1 ? '%d track' : '%d tracks';
	return format(pattern, [count]);
}

/** Codes correspond to the existing state, not language or browser prose. */
export function statusText(code) {
	return t(['statusDemo','statusAudio','statusProgress','statusUnavailable','statusAnalyzing'].includes(code) ?
		code : 'statusUnavailable');
}

export function messageText(code) {
	return code === '' ? '' : t(code) || t('messageUnknown');
}

export function playbackErrorCode(error) {
	return error?.name === 'NotAllowedError' ? 'playbackBlocked' : 'playbackFailed';
}

export function mediaErrorCode(error) {
	switch (error?.code) {
		case 1: return 'mediaAborted';
		case 2: return 'mediaNetwork';
		default: return 'mediaFailed';
	}
}
