<?php
/**
 * Shared settings option and approved defaults.
 *
 * @package RoxyPlayer
 */

namespace RoxyPlayer;

defined( 'ABSPATH' ) || exit;

/**
 * Data contract shared by the Lite foundation and later player integration.
 */
final class Settings {

	public const OPTION        = 'roxyplayer_settings';
	public const DELETE_OPTION = 'roxyplayer_delete_on_uninstall';

	public const DEFAULTS = array(
		'theme'        => 'dark',
		'accent'       => '#F6CB49',
		'waveStyle'    => 'bars',
		'waveHeight'   => 72,
		'cornerRadius' => 18,
		'showArtwork'  => true,
		'showBranding' => false,
	);

	/**
	 * Initialize missing options without overwriting existing values.
	 *
	 * @return bool Whether both required options are available.
	 */
	public static function initialize(): bool {
		add_option( self::OPTION, self::DEFAULTS, '', false );
		add_option( self::DELETE_OPTION, 0, '', false );

		return is_array( get_option( self::OPTION ) ) &&
			false !== get_option( self::DELETE_OPTION );
	}

	/**
	 * Return defaults with persisted values; retain future extension keys.
	 *
	 * @return array<string,mixed> Stored settings.
	 */
	public static function read(): array {
		$stored = get_option( self::OPTION, array() );

		return array_replace( self::DEFAULTS, is_array( $stored ) ? $stored : array() );
	}

	/**
	 * Data deletion requires an explicit persisted opt-in.
	 *
	 * @return bool Whether deletion has been explicitly enabled.
	 */
	public static function should_delete(): bool {
		return in_array( get_option( self::DELETE_OPTION, 0 ), array( 1, '1', true ), true );
	}
}
