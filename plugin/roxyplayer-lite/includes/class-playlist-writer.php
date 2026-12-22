<?php
/**
 * Transactional playlist mutations and validation.
 *
 * @package RoxyPlayer
 */

namespace RoxyPlayer;

use WP_Error;

defined( 'ABSPATH' ) || exit;

/**
 * Owns writes to the approved playlist and track tables only.
 *
 * Authorization and nonce verification are enforced by the admin controller.
 */
final class Playlist_Writer {

	public const MAX_TRACKS = Contract::MAX_TRACKS;
	// Block attributes and structured-clone transport use JavaScript safe integers.
	public const MAX_ID = 9007199254740991;

	/**
	 * Reject coerced, negative and overflowing IDs; zero is the absent sentinel.
	 *
	 * @param mixed $value Submitted identifier.
	 * @return int|null
	 */
	public static function id( mixed $value ): ?int {
		if ( is_int( $value ) ) {
			return $value >= 0 && $value <= self::MAX_ID ? $value : null;
		}
		if ( ! is_string( $value ) || ! preg_match( '/^(?:0|[1-9][0-9]*)$/D', $value ) ) {
			return null;
		}
		$id = (int) $value;
		return (string) $id === $value && $id <= self::MAX_ID ? $id : null;
	}

	/**
	 * Normalize a direct audio URL without requesting its contents.
	 *
	 * @param mixed $value Submitted URL.
	 * @return string|WP_Error Valid URL or error.
	 */
	public static function url( mixed $value ): string|WP_Error {
		if ( ! is_string( $value ) || strlen( $value ) > Contract::MAX_URL_LENGTH ) {
			return self::invalid();
		}
		$value = trim( $value );
		if ( ! preg_match( '~^https?://~i', $value ) || preg_match( '/[\x00-\x20\x7f\\\\]/', $value ) ) {
			return self::invalid();
		}
		$url   = esc_url_raw( $value, array( 'https', 'http' ) );
		$parts = wp_parse_url( $url );
		if ( strlen( $url ) > Contract::MAX_URL_LENGTH ) {
			return self::invalid();
		}
		if ( ! is_array( $parts ) || empty( $parts['host'] ) || ! in_array( $parts['scheme'] ?? '', array( 'http', 'https' ), true ) || isset( $parts['user'] ) || isset( $parts['pass'] ) ) {
			return self::invalid();
		}

		// Browser probes only; the server never fetches a submitted URL.
		return $url;
	}

	/**
	 * Verify a new media reference using native attachment permissions.
	 *
	 * @param int    $id Attachment ID.
	 * @param string $kind Required media kind.
	 * @return bool Whether the reference is usable.
	 */
	private static function attachment( int $id, string $kind ): bool {
		$post = Engine_Source::readable_attachment( $id, true );

		return $post && str_starts_with( (string) $post->post_mime_type, $kind . '/' );
	}

	/**
	 * Validate one optional image, preserving an unchanged missing reference.
	 *
	 * @param mixed $value Submitted attachment ID.
	 * @param int   $old Existing reference.
	 * @return int|null|WP_Error Validated ID or error.
	 */
	private static function image( mixed $value, int $old ): int|null|WP_Error {
		$id = self::id( $value ?? 0 );
		if ( null === $id ) {
			return self::invalid();
		}
		if ( ! $id ) {
			return null;
		}

		return $id === $old || self::attachment( $id, 'image' ) ? $id : self::invalid();
	}

	/**
	 * Validate a text field without silently truncating it.
	 *
	 * @param mixed $value Input.
	 * @param int   $limit Maximum encoded bytes.
	 * @param bool  $multiline Preserve newlines.
	 * @return string|null|WP_Error Validated value.
	 */
	private static function clean( mixed $value, int $limit, bool $multiline = false ): string|null|WP_Error {
		if ( null === $value ) {
			return null;
		}
		if ( ! is_string( $value ) || strlen( $value ) > $limit ) {
			return self::invalid();
		}

		return $multiline ? sanitize_textarea_field( $value ) : sanitize_text_field( $value );
	}

	/**
	 * Resolve source and override fields for an ordered track.
	 *
	 * @param array $track Submitted fields.
	 * @param array $old Existing database row or empty array.
	 * @param int   $order Zero-based position.
	 * @return array|WP_Error Validated row.
	 */
	private static function normalize_track( array $track, array $old, int $order ): array|WP_Error {
		$kind = $track['source_type'] ?? '';
		$id   = self::id( $track['attachment_id'] ?? 0 );
		if ( null === $id ) {
			return self::invalid();
		}
		$url = null;
		if ( 'media' === $kind ) {
			if ( ! $id || ( (int) ( $old['attachment_id'] ?? 0 ) !== $id && ! self::attachment( $id, 'audio' ) ) ) {
				return self::invalid();
			}
		} elseif ( 'url' === $kind ) {
			$id  = null;
			$url = self::url( $track['external_url'] ?? '' );
			if ( is_wp_error( $url ) ) {
				return $url;
			}
		} else {
			return self::invalid();
		}

		$image = self::image( $track['artwork_attachment_id'] ?? 0, (int) ( $old['artwork_attachment_id'] ?? 0 ) );
		if ( is_wp_error( $image ) ) {
			return $image;
		}

		$duration = $track['duration_seconds'] ?? null;
		if ( null !== $duration ) {
			if ( ! is_numeric( $duration ) || ! is_finite( (float) $duration ) || (float) $duration < 0 || (float) $duration > 999999999 ) {
				return self::invalid();
			}
			$duration = round( (float) $duration, 3 );
		}

		$row = array(
			'sort_order'            => $order,
			'source_type'           => $kind,
			'attachment_id'         => $id,
			'external_url'          => $url,
			'artwork_attachment_id' => $image,
			'duration_seconds'      => $duration,
		);

		foreach ( array( 'title_override', 'artist_override', 'auto_title', 'auto_artist' ) as $key ) {
			$value = self::clean( $track[ $key ] ?? null, Contract::MAX_METADATA_BYTES );
			if ( is_wp_error( $value ) ) {
				return $value;
			}
			$row[ $key ] = $value;
		}

		return $row;
	}

	/**
	 * Compare the exact normalized write fields with the locked persisted row.
	 * SQL results contain decimal and integer strings; preserve null and
	 * empty text as different values. Only a genuinely identical row is skipped.
	 *
	 * @param array $row Normalized track fields to compare.
	 * @param array $old Existing persisted row or prior lease bytes.
	 * @return bool
	 */
	private static function unchanged_track( array $row, array $old ): bool {
		foreach ( $row as $key => $value ) {
			if ( ! array_key_exists( $key, $old ) ) {
				return false;
			}
			$stored = $old[ $key ];
			if ( null === $value || null === $stored ) {
				if ( $value !== $stored ) {
					return false;
				}
			} elseif ( in_array( $key, array( 'playlist_id', 'sort_order', 'attachment_id', 'artwork_attachment_id' ), true ) ) {
				if ( (string) $value !== (string) $stored ) {
					return false;
				}
			} elseif ( 'duration_seconds' === $key ) {
				if ( ! is_numeric( $stored ) ||
					number_format( (float) $value, 3, '.', '' ) !== number_format( (float) $stored, 3, '.', '' ) ) {
					return false;
				}
			} elseif ( $value !== $stored ) {
				return false;
			}
		}
		return true;
	}

	/**
	 * Save playlist details and ordered entries atomically.
	 *
	 * @param int   $id Existing playlist ID or zero for creation.
	 * @param array $input Validated request object.
	 * @return int|WP_Error Stable playlist ID or error.
	 */
	public function save( int $id, array $input ): int|WP_Error {
		global $wpdb;

		if ( ! current_user_can( 'manage_options' ) ) {
			return new WP_Error( 'roxyplayer_permission', __( 'You cannot modify playlists.', 'roxyplayer-lite' ) );
		}

		if ( $id < 0 || ! Schema::transactional() ) {
			return self::storage_error();
		}

		$name        = self::clean( $input['name'] ?? '', 720 );
		$description = self::clean( $input['description'] ?? '', 16000, true );
		$tracks      = $input['tracks'] ?? null;

		if ( is_wp_error( $name ) || is_wp_error( $description ) || ! is_string( $name ) || '' === $name || mb_strlen( $name ) > 180 || ! is_array( $tracks ) || count( $tracks ) > self::MAX_TRACKS || ! array_is_list( $tracks ) ) {
			return self::invalid();
		}

		$revision = $input['revision'] ?? null;
		if ( $id && ( ! is_string( $revision ) || ! preg_match( '/^[a-f0-9]{64}$/D', $revision ) ) ) {
			return self::conflict();
		}
		$tables = Schema::tables();

		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Atomic writes to plugin-owned InnoDB tables.
		if ( false === $wpdb->query( 'START TRANSACTION' ) ) {
			return self::failure();
		}

		$committed = false;
		try {
			$old      = array();
			$existing = array();
			if ( $id ) {
				$old = ( new Playlist_Repository() )->locked_snapshot( $id );
				if ( is_wp_error( $old ) ) {
					return $old;
				}
				if ( ! hash_equals( $old['revision'], $revision ) ) {
					return self::conflict();
				}
				$existing = array_column( $old['tracks'], null, 'id' );
			}

			// Prime only references that will actually need validation. Native
			// readability and MIME checks below still decide authorization.
			$references = array();
			$cover_id = self::id( $input['cover_attachment_id'] ?? 0 );
			if ( $cover_id && (int) ( $old['cover_attachment_id'] ?? 0 ) !== $cover_id ) {
				$references[] = $cover_id;
			}
			foreach ( $tracks as $track ) {
				if ( ! is_array( $track ) ) {
					return self::invalid();
				}
				$prior_id = self::id( $track['id'] ?? 0 );
				$prior = $existing[ $prior_id ] ?? array();
				foreach ( array( 'attachment_id', 'artwork_attachment_id' ) as $field ) {
					if ( 'attachment_id' === $field && 'media' !== ( $track['source_type'] ?? '' ) ) {
						continue;
					}
					$reference = self::id( $track[ $field ] ?? 0 );
					if ( $reference && (int) ( $prior[ $field ] ?? 0 ) !== $reference ) {
						$references[] = $reference;
					}
				}
			}
			Engine_Source::prime_attachments( $references, false );

			$cover = self::image( $input['cover_attachment_id'] ?? 0, (int) ( $old['cover_attachment_id'] ?? 0 ) );
			if ( is_wp_error( $cover ) ) {
				return $cover;
			}

			$normalized = array();
			foreach ( $tracks as $position => $track ) {
				if ( ! is_array( $track ) ) {
					return self::invalid();
				}
				$track_id = self::id( $track['id'] ?? 0 );
				if ( null === $track_id ) {
					return self::invalid();
				}
				if ( $track_id && ( ! isset( $existing[ $track_id ] ) || isset( $normalized[ 'existing-' . $track_id ] ) ) ) {
					return self::invalid();
				}
				$row = self::normalize_track( $track, $existing[ $track_id ] ?? array(), $position );
				if ( is_wp_error( $row ) ) {
					return $row;
				}
				$normalized[ $track_id ? 'existing-' . $track_id : 'new-' . $position ] = array( $track_id, $row );
			}

			$details = array(
				'name'                => $name,
				'description'         => $description ?? '',
				'cover_attachment_id' => $cover,
				'updated_at'          => current_time( 'mysql', true ),
			);

			if ( $id ) {
				// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Owned table mutation within transaction.
				if ( false === $wpdb->update( $tables['playlists'], $details, array( 'id' => $id ) ) ) {
					return self::failure();
				}
			} else {
				$details['created_at'] = $details['updated_at'];
				// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Owned table mutation within transaction.
				if ( false === $wpdb->insert( $tables['playlists'], $details ) ) {
					return self::failure();
				}
				$id = (int) $wpdb->insert_id;
				if ( $id < 1 || $id > self::MAX_ID ) {
					return self::failure();
				}
			}

			$new_rows = array();
			foreach ( $normalized as list( $track_id, $row ) ) {
				$row['playlist_id'] = $id;
				if ( $track_id ) {
					if ( self::unchanged_track( $row, $existing[ $track_id ] ) ) {
						unset( $existing[ $track_id ] );
						continue;
					}
					// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Keep stable entry IDs and prevent cross-playlist updates.
					$ok = $wpdb->update(
						$tables['tracks'],
						$row,
						array(
							'id'          => $track_id,
							'playlist_id' => $id,
						)
					);
					unset( $existing[ $track_id ] );
				} else {
					$new_rows[] = $row;
					continue;
				}
				if ( false === $ok ) {
					return self::failure();
				}
			}

			if ( ! self::insert_tracks( $tables['tracks'], $new_rows ) ) {
				return self::failure();
			}

			foreach ( array_chunk( array_keys( $existing ), Playlist_Repository::TRACK_BATCH_SIZE ) as $removed_ids ) {
				// A fixed batch shape, repeating an already selected ID, avoids
				// interpolated SQL while retaining the bounded, parent-scoped delete.
				$parameters = array_merge( array( $tables['tracks'], $id ), array_pad( $removed_ids, Playlist_Repository::TRACK_BATCH_SIZE, $removed_ids[0] ) );
				if ( 102 !== count( $parameters ) ) {
					return self::failure();
				}
				// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching, WordPress.DB.PreparedSQLPlaceholders.ReplacementsWrongNumber -- Atomic parent-scoped deletion; 102 parameters verified above. PHPCS cannot count the prepared argument array.
				if ( false === $wpdb->query( $wpdb->prepare( 'DELETE FROM %i WHERE playlist_id = %d AND id IN (%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d)', $parameters ) ) ) {
					return self::failure();
				}
			}

			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Finish atomic playlist save.
			$committed = false !== $wpdb->query( 'COMMIT' );
			return $committed ? $id : self::failure();
		} finally {
			if ( ! $committed ) {
				// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Roll back all partial writes.
				$wpdb->query( 'ROLLBACK' );
			}
			// Also invalidate after an uncertain commit or rollback; never reuse an old collection in this request.
			Engine_Source::invalidate_caches();
		}
	}

	/**
	 * Insert validated new tracks in bounded groups inside the existing transaction.
	 * Small or large-payload groups use the native single-row API. Fixed prepared
	 * placeholders preserve SQL NULL separately from an empty string.
	 *
	 * @param string $table Owned tracks table.
	 * @param array  $rows  Validated normalized rows in playlist order.
	 * @return bool Whether all rows were inserted.
	 */
	private static function insert_tracks( string $table, array $rows ): bool {
		global $wpdb;
		$nullable = array( 'attachment_id', 'external_url', 'title_override', 'artist_override', 'artwork_attachment_id', 'duration_seconds', 'auto_title', 'auto_artist' );
		foreach ( array_chunk( $rows, 8 ) as $group ) {
			$parameters = array( $table );
			$bytes = 0;
			foreach ( $group as $row ) {
				array_push( $parameters, $row['playlist_id'], $row['sort_order'], $row['source_type'] );
				foreach ( $nullable as $field ) {
					$value = $row[ $field ];
					$text = null === $value ? '' : ( 'duration_seconds' === $field ? number_format( (float) $value, 3, '.', '' ) : (string) $value );
					array_push( $parameters, null === $value ? 1 : 0, $text );
					$bytes += strlen( $text );
				}
			}
			if ( 8 !== count( $group ) || $bytes > 24 * 1024 ) {
				foreach ( $group as $row ) {
					// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Bounded fallback for owned child rows within the transaction.
					if ( false === $wpdb->insert( $table, $row ) ) {
						return false;
					}
				}
				continue;
			}
			if ( 153 !== count( $parameters ) ) {
				return false;
			}
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching, WordPress.DB.PreparedSQLPlaceholders.ReplacementsWrongNumber -- Fixed 8-row atomic insert; 153 prepared arguments verified above.
			if ( 8 !== $wpdb->query( $wpdb->prepare( 'INSERT INTO %i (playlist_id,sort_order,source_type,attachment_id,external_url,title_override,artist_override,artwork_attachment_id,duration_seconds,auto_title,auto_artist) VALUES (%d,%d,%s,IF(%d,NULL,%s),IF(%d,NULL,%s),IF(%d,NULL,%s),IF(%d,NULL,%s),IF(%d,NULL,%s),IF(%d,NULL,%s),IF(%d,NULL,%s),IF(%d,NULL,%s)),(%d,%d,%s,IF(%d,NULL,%s),IF(%d,NULL,%s),IF(%d,NULL,%s),IF(%d,NULL,%s),IF(%d,NULL,%s),IF(%d,NULL,%s),IF(%d,NULL,%s),IF(%d,NULL,%s)),(%d,%d,%s,IF(%d,NULL,%s),IF(%d,NULL,%s),IF(%d,NULL,%s),IF(%d,NULL,%s),IF(%d,NULL,%s),IF(%d,NULL,%s),IF(%d,NULL,%s),IF(%d,NULL,%s)),(%d,%d,%s,IF(%d,NULL,%s),IF(%d,NULL,%s),IF(%d,NULL,%s),IF(%d,NULL,%s),IF(%d,NULL,%s),IF(%d,NULL,%s),IF(%d,NULL,%s),IF(%d,NULL,%s)),(%d,%d,%s,IF(%d,NULL,%s),IF(%d,NULL,%s),IF(%d,NULL,%s),IF(%d,NULL,%s),IF(%d,NULL,%s),IF(%d,NULL,%s),IF(%d,NULL,%s),IF(%d,NULL,%s)),(%d,%d,%s,IF(%d,NULL,%s),IF(%d,NULL,%s),IF(%d,NULL,%s),IF(%d,NULL,%s),IF(%d,NULL,%s),IF(%d,NULL,%s),IF(%d,NULL,%s),IF(%d,NULL,%s)),(%d,%d,%s,IF(%d,NULL,%s),IF(%d,NULL,%s),IF(%d,NULL,%s),IF(%d,NULL,%s),IF(%d,NULL,%s),IF(%d,NULL,%s),IF(%d,NULL,%s),IF(%d,NULL,%s)),(%d,%d,%s,IF(%d,NULL,%s),IF(%d,NULL,%s),IF(%d,NULL,%s),IF(%d,NULL,%s),IF(%d,NULL,%s),IF(%d,NULL,%s),IF(%d,NULL,%s),IF(%d,NULL,%s))', $parameters ) ) ) {
				return false;
			}
		}
		return true;
	}

	/**
	 * Duplicate data and references without copying or revalidating media files.
	 *
	 * @param int $id Source playlist.
	 * @return int|WP_Error New ID or error.
	 */
	public function duplicate( int $id ): int|WP_Error {
		global $wpdb;

		if ( ! current_user_can( 'manage_options' ) ) {
			return new WP_Error( 'roxyplayer_permission', __( 'You cannot modify playlists.', 'roxyplayer-lite' ) );
		}

		if ( $id < 1 || ! Schema::transactional() ) {
			return self::storage_error();
		}

		$tables = Schema::tables();
		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Atomic copy of owned records.
		if ( false === $wpdb->query( 'START TRANSACTION' ) ) {
			return self::failure();
		}
		$committed = false;
		try {
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Serialize source edits with the parent lock.
			$source = $wpdb->get_row( $wpdb->prepare( 'SELECT name, description, cover_attachment_id FROM %i WHERE id = %d FOR UPDATE', $tables['playlists'], $id ), ARRAY_A );
			if ( ! is_array( $source ) ) {
				return self::failure();
			}
			// Guard the same supported track limit used by saves and rendering.
			// The parent lock serializes plugin writes; read at most one row
			// beyond the existing limit instead of loading the whole playlist.
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Bounded check inside the copy transaction.
			$overflow = $wpdb->get_var( $wpdb->prepare( 'SELECT id FROM %i WHERE playlist_id = %d ORDER BY sort_order ASC, id ASC LIMIT 1 OFFSET %d', $tables['tracks'], $id, self::MAX_TRACKS ) );
			if ( $wpdb->last_error ) {
				return self::failure();
			}
			if ( null !== $overflow ) {
				return new WP_Error( 'roxyplayer_playlist_limit', __( 'Playlist exceeds the supported size.', 'roxyplayer-lite' ) );
			}
			/* translators: %s: original playlist name. */
			$source['name']       = mb_substr( sprintf( __( '%s (copy)', 'roxyplayer-lite' ), mb_substr( $source['name'], 0, 160 ) ), 0, 180 );
			$source['created_at'] = current_time( 'mysql', true );
			$source['updated_at'] = $source['created_at'];
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Duplicate parent reference.
			if ( false === $wpdb->insert( $tables['playlists'], $source ) ) {
				return self::failure();
			}
			$new_id = (int) $wpdb->insert_id;
			if ( $new_id < 1 || $new_id > self::MAX_ID ) {
				return self::failure();
			}
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Copy references in one bounded-table operation; media untouched.
			if ( false === $wpdb->query( $wpdb->prepare( 'INSERT INTO %i (playlist_id, sort_order, source_type, attachment_id, external_url, title_override, artist_override, artwork_attachment_id, duration_seconds, auto_title, auto_artist) SELECT %d, sort_order, source_type, attachment_id, external_url, title_override, artist_override, artwork_attachment_id, duration_seconds, auto_title, auto_artist FROM %i WHERE playlist_id = %d ORDER BY sort_order, id', $tables['tracks'], $new_id, $tables['tracks'], $id ) ) ) {
				return self::failure();
			}
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Finish atomic duplication.
			$committed = false !== $wpdb->query( 'COMMIT' );
			return $committed ? $new_id : self::failure();
		} finally {
			if ( ! $committed ) {
				// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Roll back partial duplication.
				$wpdb->query( 'ROLLBACK' );
			}
			// Also invalidate after an uncertain commit or rollback; never reuse an old collection in this request.
			Engine_Source::invalidate_caches();
		}
	}

	/**
	 * Delete an owned playlist and its entries, not source attachments.
	 *
	 * @param int $id Playlist ID.
	 * @return true|WP_Error Result.
	 */
	public function delete( int $id ): true|WP_Error {
		global $wpdb;

		if ( ! current_user_can( 'manage_options' ) ) {
			return new WP_Error( 'roxyplayer_permission', __( 'You cannot modify playlists.', 'roxyplayer-lite' ) );
		}

		if ( $id < 1 || ! Schema::transactional() ) {
			return self::storage_error();
		}

		$tables = Schema::tables();
		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Atomic deletion of owned data.
		if ( false === $wpdb->query( 'START TRANSACTION' ) ) {
			return self::failure();
		}
		$committed = false;
		try {
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Lock parent against concurrent saves.
			$found = $wpdb->get_var( $wpdb->prepare( 'SELECT id FROM %i WHERE id = %d FOR UPDATE', $tables['playlists'], $id ) );
			if ( ! $found ) {
				return self::failure();
			}
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Only plugin-owned child rows.
			if ( false === $wpdb->delete( $tables['tracks'], array( 'playlist_id' => $id ) ) ) {
				return self::failure();
			}
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Only plugin-owned parent row.
			if ( 1 !== $wpdb->delete( $tables['playlists'], array( 'id' => $id ) ) ) {
				return self::failure();
			}
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Finish deletion.
			$committed = false !== $wpdb->query( 'COMMIT' );
			return $committed ? true : self::failure();
		} finally {
			if ( ! $committed ) {
				// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Restore partial deletion.
				$wpdb->query( 'ROLLBACK' );
			}
			// Also invalidate after an uncertain commit or rollback; never reuse an old collection in this request.
			Engine_Source::invalidate_caches();
		}
	}

	/**
	 * Return a safe validation error.
	 *
	 * @return WP_Error Error.
	 */
	private static function invalid(): WP_Error {
		return new WP_Error( 'roxyplayer_invalid_playlist', __( 'Check the playlist name, track information, media references and audio URLs.', 'roxyplayer-lite' ) );
	}

	/**
	 * Return the safe optimistic-revision conflict response.
	 *
	 * @return WP_Error
	 */
	private static function conflict(): WP_Error {
		return new WP_Error( 'roxyplayer_playlist_conflict', __( 'This playlist changed after you opened it, or your editor is out of date. Your changes were not applied. Copy any unsaved edits you need, reload the playlist and reconcile the changes before saving.', 'roxyplayer-lite' ) );
	}

	/**
	 * Report unavailable or nontransactional plugin storage without exposing database details.
	 *
	 * @return WP_Error
	 */
	private static function storage_error(): WP_Error {
		return new WP_Error( 'roxyplayer_storage_unavailable', __( 'RoxyPlayer requires its supported schema and transactional tables before saving changes.', 'roxyplayer-lite' ) );
	}

	/**
	 * Return a safe persistence error.
	 *
	 * @return WP_Error Error.
	 */
	private static function failure(): WP_Error {
		// A connection failure at COMMIT can leave the result unknown.
		// Do not claim a rollback was confirmed when it was only attempted.
		return new WP_Error( 'roxyplayer_playlist_write', __( 'RoxyPlayer could not confirm the requested change. Reload the playlist and check its saved state before trying again.', 'roxyplayer-lite' ) );
	}
}
