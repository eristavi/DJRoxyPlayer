<?php
/**
 * Native gettext catalogue for the shared ES-module player.
 *
 * @package RoxyPlayer
 */

namespace RoxyPlayer;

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
			// BEGIN GENERATED ROXYPLAYER GETTEXT MESSAGES.
			'play'                     => __( 'Play', 'roxyplayer-lite' ),
			'pause'                    => __( 'Pause', 'roxyplayer-lite' ),
			'mute'                     => __( 'Mute', 'roxyplayer-lite' ),
			'unmute'                   => __( 'Unmute', 'roxyplayer-lite' ),
			'volume'                   => __( 'Volume', 'roxyplayer-lite' ),
			'previous'                 => __( 'Previous track', 'roxyplayer-lite' ),
			'next'                     => __( 'Next track', 'roxyplayer-lite' ),
			'back'                     => __( 'Back 10 seconds', 'roxyplayer-lite' ),
			'forward'                  => __( 'Forward 10 seconds', 'roxyplayer-lite' ),
			'shuffle'                  => __( 'Shuffle', 'roxyplayer-lite' ),
			'repeat'                   => __( 'Repeat', 'roxyplayer-lite' ),
			'popout'                   => __( 'Open in separate window', 'roxyplayer-lite' ),
			'jogLabel'                 => __( 'Vinyl jog wheel: hold to pause, turn clockwise or counterclockwise to scratch; arrow keys seek', 'roxyplayer-lite' ),
			'jogTitle'                 => __( 'Hold and turn the vinyl to scratch. Release to resume playback.', 'roxyplayer-lite' ),
			'position'                 => __( 'Playback position', 'roxyplayer-lite' ),
			'collectionKicker'         => __( 'From the collection', 'roxyplayer-lite' ),
			'featuredKicker'           => __( 'Featured recording', 'roxyplayer-lite' ),
			'playlist'                 => __( 'Playlist', 'roxyplayer-lite' ),
			'playlistTracks'           => __( 'Playlist tracks', 'roxyplayer-lite' ),
			'recording'                => __( 'Audio recording', 'roxyplayer-lite' ),
			'unavailableTitle'         => __( 'Audio unavailable', 'roxyplayer-lite' ),
			'audioUnavailable'         => __( 'Audio unavailable.', 'roxyplayer-lite' ),
			'playlistUnavailable'      => __( 'Playlist unavailable or empty.', 'roxyplayer-lite' ),
			'statusDemo'               => __( 'Demo', 'roxyplayer-lite' ),
			'statusAudio'              => __( 'Audio', 'roxyplayer-lite' ),
			'statusProgress'           => __( 'Progress only', 'roxyplayer-lite' ),
			'statusUnavailable'        => __( 'Unavailable', 'roxyplayer-lite' ),
			'statusAnalyzing'          => __( 'Analyzing…', 'roxyplayer-lite' ),
			'sourceUnavailable'        => __( 'This audio source is unavailable.', 'roxyplayer-lite' ),
			'deviceVolume'             => __( 'Use your device volume controls to adjust the sound.', 'roxyplayer-lite' ),
			'scratchUnavailable'       => __( 'Scratch audio unavailable. Vinyl seeking still works.', 'roxyplayer-lite' ),
			'scratchPreparing'         => __( 'Preparing scratch audio...', 'roxyplayer-lite' ),
			'scratchBrowser'           => __( 'Scratch audio unavailable in this browser. Vinyl seeking still works.', 'roxyplayer-lite' ),
			'waveformUnavailable'      => __( 'Waveform unavailable for this file. Playback is still supported.', 'roxyplayer-lite' ),
			'playbackFailed'           => __( 'Playback could not start. Try pressing Play again or choose another audio file.', 'roxyplayer-lite' ),
			'mediaFailed'              => __( 'This audio file cannot be played by your browser. Try MP3 or WAV.', 'roxyplayer-lite' ),
			'popupAddress'             => __( 'Independent player address is unavailable.', 'roxyplayer-lite' ),
			'popupBlocked'             => __( 'Your browser blocked the pop-out. Allow pop-ups and try again.', 'roxyplayer-lite' ),
			'popupAccess'              => __( 'Could not access the RoxyPlayer window. Close it and try again.', 'roxyplayer-lite' ),
			'popupOpeningLauncher'     => __( 'Opening the independent player…', 'roxyplayer-lite' ),
			'popupOpening'             => __( 'Opening track in Roxy Player…', 'roxyplayer-lite' ),
			'popupClosed'              => __( 'The independent window was closed. Open it again to listen.', 'roxyplayer-lite' ),
			'popupUnconfirmedLauncher' => __( 'The independent player did not confirm playback. Open it again or press Play in the window.', 'roxyplayer-lite' ),
			'popupUnconfirmed'         => __( 'The pop-out did not confirm the transfer. Your original audio is unaffected.', 'roxyplayer-lite' ),
			'popupOpened'              => __( 'Opened in Roxy Player. Audio is controlled in the independent window.', 'roxyplayer-lite' ),
			'popupAutoplayLauncher'    => __( 'Automatic playback was blocked. Press Play in the independent window.', 'roxyplayer-lite' ),
			'popupAutoplay'            => __( 'Automatic playback was blocked. Press Play in the pop-out to continue; this player stays active until then.', 'roxyplayer-lite' ),
			'popupFailedLauncher'      => __( 'Could not open this audio in the independent window. Check the source and try again.', 'roxyplayer-lite' ),
			'popupFailed'              => __( 'Could not transfer the audio. Your original player is still available.', 'roxyplayer-lite' ),
			'receiverPlay'             => __( 'Press Play to start listening here.', 'roxyplayer-lite' ),
			'receiverContinue'         => __( 'Press Play to continue here. The original player will keep playing until then.', 'roxyplayer-lite' ),
			/* translators: %d: native audio volume as a percentage. */
			'volumePercent'            => __( '%d percent', 'roxyplayer-lite' ),
			/* translators: %d: native audio volume as a percentage. */
			'mutedPercent'             => __( 'Muted, %d percent', 'roxyplayer-lite' ),
			/* translators: %1$s: elapsed audio time; %2$s: total audio time. */
			'timePosition'             => __( '%1$s of %2$s', 'roxyplayer-lite' ),
			'positionUnavailable'      => __( 'Playback position unavailable', 'roxyplayer-lite' ),
			/* translators: %s: audio recording title. */
			'rowUnavailable'           => __( 'Unavailable: %s', 'roxyplayer-lite' ),
			/* translators: %s: audio recording title. */
			'rowPause'                 => __( 'Pause %s', 'roxyplayer-lite' ),
			/* translators: %s: audio recording title. */
			'rowPlay'                  => __( 'Play %s', 'roxyplayer-lite' ),
			'messageUnknown'           => __( 'The operation could not be completed. Try again.', 'roxyplayer-lite' ),
			'mediaNetwork'             => __( 'The audio connection was interrupted. Check the recording or try again.', 'roxyplayer-lite' ),
			'mediaAborted'             => __( 'Audio loading was interrupted. Try pressing Play again.', 'roxyplayer-lite' ),
			'playbackBlocked'          => __( 'Playback was blocked by your browser. Press Play again to continue.', 'roxyplayer-lite' ),
			/* translators: %d: waveform height in CSS pixels. */
			'pixels'                   => __( '%d px', 'roxyplayer-lite' ),
			// END GENERATED ROXYPLAYER GETTEXT MESSAGES.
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
		$singular = _n( '%d track', '%d tracks', 1, 'roxyplayer-lite' );
		/* translators: %d: number of recordings in a playlist. */
		$plural = _n( '%d track', '%d tracks', 2, 'roxyplayer-lite' );
		if ( ! is_textdomain_loaded( 'roxyplayer-lite' ) && ! has_filter( 'ngettext' ) && ! has_filter( 'ngettext_roxyplayer-lite' ) &&
			'%d track' === $singular && '%d tracks' === $plural ) {
			return null;
		}
		$forms   = array();
		$indices = array();
		$counts  = self::$dynamic_counts || ! self::$counts ? range( 0, Contract::MAX_TRACKS ) : array_keys( self::$counts );
		foreach ( $counts as $count ) {
			/* translators: %d: number of recordings in a playlist. */
			$pattern = _n( '%d track', '%d tracks', $count, 'roxyplayer-lite' );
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
			// phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Inert, hex-escaped JSON, not executable JavaScript.
			echo '<script type="application/json" data-roxyplayer-messages>' . $json . '</script>';
		}
	}
}
