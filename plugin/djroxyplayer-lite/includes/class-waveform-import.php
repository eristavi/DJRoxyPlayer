<?php
/**
 * Validated waveform import payload.
 *
 * @package DJRoxyPlayer
 */

namespace DJRoxyPlayer;

defined( 'ABSPATH' ) || exit;

/** A structured waveform value that cannot be constructed from unchecked arrays. */
final class Waveform_Import {
	/**
	 * Construct a validated import.
	 *
	 * @param array $data Validated compact waveform data.
	 */
	private function __construct( private readonly array $data ) {}

	/**
	 * Validate size, version, duration, algorithm and every peak before constructing.
	 *
	 * @param string $json Exact submitted JSON.
	 * @return self|\WP_Error
	 */
	public static function from_json( string $json ): self|\WP_Error {
		$data = Waveforms::parse_import( $json );
		return is_wp_error( $data ) ? $data : new self( $data );
	}

	/**
	 * A manual form may contain no pasted JSON when a file is selected.
	 *
	 * @param string $json Exact submitted JSON.
	 * @return self|\WP_Error|null
	 */
	public static function optional_json( string $json ): self|\WP_Error|null {
		if ( strlen( $json ) > Waveforms::MAX_IMPORT_BYTES ) {
			return new \WP_Error( 'djroxyplayer_waveform_size', __( 'The waveform JSON exceeds 8 KiB.', 'djroxyplayer-lite' ) );
		}
		return '' === trim( $json ) ? null : self::from_json( $json );
	}

	/**
	 * Return a copy of the validated compact representation.
	 *
	 * @return array
	 */
	public function data(): array {
		return $this->data;
	}
}
