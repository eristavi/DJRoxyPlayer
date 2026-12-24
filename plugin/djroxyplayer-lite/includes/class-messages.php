<?php
/**
 * Native gettext catalogue for the shared ES-module player.
 *
 * @package DJRoxyPlayer
 */

namespace DJRoxyPlayer;

defined( 'ABSPATH' ) || exit;

/** Provide the translated message catalogue for the shared player. */
final class Messages {
	/**
	 * Requested public playlist counts for this document.
	 *
	 * @var array
	 */
	private static array $counts = array();
	/**
	 * Whether editor or receiver mounts require all supported plural counts.
	 *
	 * @var bool
	 */
	private static bool $dynamic_counts = false;

	/**
	 * Register known public counts; null admits dynamic editor/receiver mounts.
	 *
	 * @param int|null $count Known playlist track count, or null for a dynamic mount.
	 * @return void
	 */
	public static function enqueue( ?int $count = null ): void {
		if ( null === $count ) {
			self::$dynamic_counts = true;
		} elseif ( $count >= 0 && $count <= Contract::MAX_TRACKS ) {
			self::$counts[ $count ] = true;
		}
		add_action( 'wp_footer', array( self::class, 'print_catalog' ), 1 );
		add_action( 'admin_footer', array( self::class, 'print_catalog' ), 1 );
	}

	/** Literal gettext calls remain discoverable by WordPress translation tools. */
	private static function strings(): array {
		return array(
			// BEGIN GENERATED DJROXYPLAYER GETTEXT MESSAGES.
			'play'                     => __( 'Play', 'djroxyplayer-lite' ),
			'pause'                    => __( 'Pause', 'djroxyplayer-lite' ),
			'mute'                     => __( 'Mute', 'djroxyplayer-lite' ),
			'unmute'                   => __( 'Unmute', 'djroxyplayer-lite' ),
			'volume'                   => __( 'Volume', 'djroxyplayer-lite' ),
			'previous'                 => __( 'Previous track', 'djroxyplayer-lite' ),
			'next'                     => __( 'Next track', 'djroxyplayer-lite' ),
			'back'                     => __( 'Back 10 seconds', 'djroxyplayer-lite' ),
			'forward'                  => __( 'Forward 10 seconds', 'djroxyplayer-lite' ),
			'shuffle'                  => __( 'Shuffle', 'djroxyplayer-lite' ),
			'repeat'                   => __( 'Repeat', 'djroxyplayer-lite' ),
			'popout'                   => __( 'Open in separate window', 'djroxyplayer-lite' ),
			'jogLabel'                 => __( 'Vinyl jog wheel: hold to pause, turn clockwise or counterclockwise to scratch; arrow keys seek', 'djroxyplayer-lite' ),
			'jogTitle'                 => __( 'Hold and turn the vinyl to scratch. Release to resume playback.', 'djroxyplayer-lite' ),
			'position'                 => __( 'Playback position', 'djroxyplayer-lite' ),
			'collectionKicker'         => __( 'From the collection', 'djroxyplayer-lite' ),
			'featuredKicker'           => __( 'Featured recording', 'djroxyplayer-lite' ),
			'playlist'                 => __( 'Playlist', 'djroxyplayer-lite' ),
			'playlistTracks'           => __( 'Playlist tracks', 'djroxyplayer-lite' ),
			'recording'                => __( 'Audio recording', 'djroxyplayer-lite' ),
			'unavailableTitle'         => __( 'Audio unavailable', 'djroxyplayer-lite' ),
			'audioUnavailable'         => __( 'Audio unavailable.', 'djroxyplayer-lite' ),
			'playlistUnavailable'      => __( 'Playlist unavailable or empty.', 'djroxyplayer-lite' ),
			'statusDemo'               => __( 'Demo', 'djroxyplayer-lite' ),
			'statusAudio'              => __( 'Audio', 'djroxyplayer-lite' ),
			'statusProgress'           => __( 'Progress only', 'djroxyplayer-lite' ),
			'statusUnavailable'        => __( 'Unavailable', 'djroxyplayer-lite' ),
			'statusAnalyzing'          => __( 'Analyzing…', 'djroxyplayer-lite' ),
			'sourceUnavailable'        => __( 'This audio source is unavailable.', 'djroxyplayer-lite' ),
			'deviceVolume'             => __( 'Use your device volume controls to adjust the sound.', 'djroxyplayer-lite' ),
			'scratchUnavailable'       => __( 'Scratch audio unavailable. Vinyl seeking still works.', 'djroxyplayer-lite' ),
			'scratchPreparing'         => __( 'Preparing scratch audio...', 'djroxyplayer-lite' ),
			'scratchBrowser'           => __( 'Scratch audio unavailable in this browser. Vinyl seeking still works.', 'djroxyplayer-lite' ),
			'waveformUnavailable'      => __( 'Waveform unavailable for this file. Playback is still supported.', 'djroxyplayer-lite' ),
			'playbackFailed'           => __( 'Playback could not start. Try pressing Play again or choose another audio file.', 'djroxyplayer-lite' ),
			'mediaFailed'              => __( 'This audio file cannot be played by your browser. Try MP3 or WAV.', 'djroxyplayer-lite' ),
			'popupAddress'             => __( 'Independent player address is unavailable.', 'djroxyplayer-lite' ),
			'popupBlocked'             => __( 'Your browser blocked the pop-out. Allow pop-ups and try again.', 'djroxyplayer-lite' ),
			'popupAccess'              => __( 'Could not access the DJRoxy Player window. Close it and try again.', 'djroxyplayer-lite' ),
			'popupOpeningLauncher'     => __( 'Opening the independent player…', 'djroxyplayer-lite' ),
			'popupOpening'             => __( 'Opening track in DJRoxy Player…', 'djroxyplayer-lite' ),
			'popupClosed'              => __( 'The independent window was closed. Open it again to listen.', 'djroxyplayer-lite' ),
			'popupUnconfirmedLauncher' => __( 'The independent player did not confirm playback. Open it again or press Play in the window.', 'djroxyplayer-lite' ),
			'popupUnconfirmed'         => __( 'The pop-out did not confirm the transfer. Your original audio is unaffected.', 'djroxyplayer-lite' ),
			'popupOpened'              => __( 'Opened in DJRoxy Player. Audio is controlled in the independent window.', 'djroxyplayer-lite' ),
			'popupAutoplayLauncher'    => __( 'Automatic playback was blocked. Press Play in the independent window.', 'djroxyplayer-lite' ),
			'popupAutoplay'            => __( 'Automatic playback was blocked. Press Play in the pop-out to continue; this player stays active until then.', 'djroxyplayer-lite' ),
			'popupFailedLauncher'      => __( 'Could not open this audio in the independent window. Check the source and try again.', 'djroxyplayer-lite' ),
			'popupFailed'              => __( 'Could not transfer the audio. Your original player is still available.', 'djroxyplayer-lite' ),
			'receiverPlay'             => __( 'Press Play to start listening here.', 'djroxyplayer-lite' ),
			'receiverContinue'         => __( 'Press Play to continue here. The original player will keep playing until then.', 'djroxyplayer-lite' ),
			/* translators: %d: native audio volume as a percentage. */
			'volumePercent'            => __( '%d percent', 'djroxyplayer-lite' ),
			/* translators: %d: native audio volume as a percentage. */
			'mutedPercent'             => __( 'Muted, %d percent', 'djroxyplayer-lite' ),
			/* translators: %1$s: elapsed audio time; %2$s: total audio time. */
			'timePosition'             => __( '%1$s of %2$s', 'djroxyplayer-lite' ),
			'positionUnavailable'      => __( 'Playback position unavailable', 'djroxyplayer-lite' ),
			/* translators: %s: audio recording title. */
			'rowUnavailable'           => __( 'Unavailable: %s', 'djroxyplayer-lite' ),
			/* translators: %s: audio recording title. */
			'rowPause'                 => __( 'Pause %s', 'djroxyplayer-lite' ),
			/* translators: %s: audio recording title. */
			'rowPlay'                  => __( 'Play %s', 'djroxyplayer-lite' ),
			'messageUnknown'           => __( 'The operation could not be completed. Try again.', 'djroxyplayer-lite' ),
			'mediaNetwork'             => __( 'The audio connection was interrupted. Check the recording or try again.', 'djroxyplayer-lite' ),
			'mediaAborted'             => __( 'Audio loading was interrupted. Try pressing Play again.', 'djroxyplayer-lite' ),
			'playbackBlocked'          => __( 'Playback was blocked by your browser. Press Play again to continue.', 'djroxyplayer-lite' ),
			/* translators: %d: waveform height in CSS pixels. */
			'pixels'                   => __( '%d px', 'djroxyplayer-lite' ),
			// END GENERATED DJROXYPLAYER GETTEXT MESSAGES.
		);
	}

	/**
	 * Use WordPress's actual gettext plural rule, including languages with
	 * more than two forms. A bounded index contains one entry per supported
	 * playlist count. For untranslated domains without plural filters,
	 * the small English client fallback suffices.
	 */
	private static function track_count(): ?array {
		/* translators: %d: number of recordings in a playlist. */
		$singular = _n( '%d track', '%d tracks', 1, 'djroxyplayer-lite' );
		/* translators: %d: number of recordings in a playlist. */
		$plural = _n( '%d track', '%d tracks', 2, 'djroxyplayer-lite' );
		if ( ! is_textdomain_loaded( 'djroxyplayer-lite' ) && ! has_filter( 'ngettext' ) && ! has_filter( 'ngettext_djroxyplayer-lite' ) &&
			'%d track' === $singular && '%d tracks' === $plural ) {
			return null;
		}
		$forms   = array();
		$indices = array();
		$counts  = self::$dynamic_counts || ! self::$counts ? range( 0, Contract::MAX_TRACKS ) : array_keys( self::$counts );
		foreach ( $counts as $count ) {
			/* translators: %d: number of recordings in a playlist. */
			$pattern = _n( '%d track', '%d tracks', $count, 'djroxyplayer-lite' );
			$index   = array_search( $pattern, $forms, true );
			if ( false === $index ) {
				$index   = count( $forms );
				$forms[] = $pattern;
			}
			$indices[ $count ] = $index;
		}
		return array(
			'forms'   => $forms,
			'indices' => $indices,
		);
	}

	/**
	 * Print the bounded, inert translated message catalogue once in the current document.
	 *
	 * @return void
	 */
	public static function print_catalog(): void {
		static $printed = false;
		if ( $printed ) {
			return;
		}
		$printed = true;
		$json    = wp_json_encode(
			array(
				'strings'    => self::strings(),
				'trackCount' => self::track_count(),
			),
			JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT
		);
		if ( false !== $json ) {
			wp_print_inline_script_tag(
				$json,
				array(
					'type'                       => 'application/json',
					'data-djroxyplayer-messages' => '',
				)
			);
		}
	}
}
