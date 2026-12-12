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

		$stored = is_array( $stored ) ? $stored : array();

		// Preserve companion-edition extension keys without letting invalid
		// appearance values replace the approved defaults.
		return array_replace(
			self::DEFAULTS,
			array_diff_key( $stored, self::DEFAULTS ),
			self::sanitize_overrides( $stored )
		);
	}

	/**
	 * Keep only explicitly supplied, valid appearance properties.
	 *
	 * Missing or invalid values mean inheritance; false is a real override.
	 * The Settings form must convert its string inputs to their declared types
	 * before using this shared contract. No database writes occur here.
	 *
	 * @param array $values Appearance values from options or block attributes.
	 * @return array<string,mixed> Sparse validated override object.
	 */
	public static function sanitize_overrides( array $values ): array {
		$result = array();

		foreach ( array_keys( self::DEFAULTS ) as $key ) {
			if ( ! array_key_exists( $key, $values ) ) {
				continue;
			}

			$value = $values[ $key ];
			switch ( $key ) {
				case 'theme':
					if ( in_array( $value, array( 'dark', 'light', 'auto' ), true ) ) {
						$result[ $key ] = $value;
					}
					break;
				case 'accent':
					if ( is_string( $value ) && preg_match( '/^#[0-9a-f]{6}$/iD', $value ) ) {
						$result[ $key ] = strtoupper( $value );
					}
					break;
				case 'waveStyle':
					if ( in_array( $value, array( 'bars', 'rounded', 'line' ), true ) ) {
						$result[ $key ] = $value;
					}
					break;
				case 'waveHeight':
					if ( self::is_whole_number( $value ) && $value >= 36 && $value <= 100 && 0 === (int) $value % 4 ) {
						$result[ $key ] = (int) $value;
					}
					break;
				case 'cornerRadius':
					if ( self::is_whole_number( $value ) && in_array( (float) $value, array( 4.0, 18.0, 28.0 ), true ) ) {
						$result[ $key ] = (int) $value;
					}
					break;
				case 'showArtwork':
				case 'showBranding':
					if ( is_bool( $value ) ) {
						$result[ $key ] = $value;
					}
					break;
			}
		}

		return $result;
	}

	/**
	 * PHP JSON decoding can represent integral JSON numbers as floats.
	 *
	 * @param mixed $value Candidate numeric setting.
	 * @return bool Whether the value is a finite integer-valued number.
	 */
	private static function is_whole_number( mixed $value ): bool {
		return is_int( $value ) || ( is_float( $value ) && is_finite( $value ) && floor( $value ) === $value );
	}

	/**
	 * Resolve each appearance property: explicit override, global, default.
	 *
	 * @param array $overrides Sparse per-player appearance overrides.
	 * @return array<string,mixed> Only the seven approved appearance properties.
	 */
	public static function resolve( array $overrides = array() ): array {
		return array_replace(
			array_intersect_key( self::read(), self::DEFAULTS ),
			self::sanitize_overrides( $overrides )
		);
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
