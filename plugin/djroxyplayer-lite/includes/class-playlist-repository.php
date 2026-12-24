<?php
/**
 * Bounded, site-scoped read services for the future Playlist Manager.
 *
 * @package DJRoxyPlayer
 */

namespace DJRoxyPlayer;

use WP_Error;

defined( 'ABSPATH' ) || exit;

require_once __DIR__ . '/class-schema.php';

/**
 * Shared data access contract. Write operations belong to RP-02.
 */
final class Playlist_Repository {

	public const PAGE_SIZE         = 25;
	public const MAX_PAGE_NUMBER   = 1000000;
	public const MAX_SEARCH_LENGTH = 180;
	public const TRACK_BATCH_SIZE  = 100;
	public const CACHE_GROUP       = Schema::CACHE_GROUP;
	public const CACHE_VERSION_KEY = Schema::CACHE_VERSION_KEY;
	private const MAX_PAGE_SIZE    = 100;
	private const CACHE_TTL        = HOUR_IN_SECONDS;

	/**
	 * Read the current site-local cache generation for playlist queries.
	 *
	 * @return string
	 */
	private static function cache_version(): string {
		$version = wp_cache_get( self::CACHE_VERSION_KEY, self::CACHE_GROUP );
		if ( is_string( $version ) && '' !== $version ) {
			return $version;
		}
		$version = wp_generate_uuid4();
		wp_cache_set( self::CACHE_VERSION_KEY, $version, self::CACHE_GROUP, self::CACHE_TTL );
		return $version;
	}

	/**
	 * Invalidate cached playlist reads after cooperating mutations or table removal.
	 *
	 * @return void
	 */
	public static function invalidate_cache(): void {
		wp_cache_delete( self::CACHE_VERSION_KEY, self::CACHE_GROUP );
	}

	/**
	 * Retrieve one playlist by stable ID.
	 *
	 * @param int $playlist_id Playlist ID.
	 * @return array|null|WP_Error Row, missing record, or database error.
	 */
	public function find( int $playlist_id ): array|null|WP_Error {
		global $wpdb;

		if ( ! Schema::available() ) {
			return $this->error();
		}

		if ( $playlist_id < 1 ) {
			return null;
		}

		$cache_key = 'find_' . self::cache_version() . '_' . $playlist_id;
		$found     = false;
		$cached    = wp_cache_get( $cache_key, self::CACHE_GROUP, false, $found );
		if ( $found && ( is_array( $cached ) || null === $cached ) ) {
			return $cached;
		}

		$tables = Schema::tables();

		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery -- Plugin-owned table read cached via WordPress object cache and invalidated on mutations.
		$row = $wpdb->get_row( $wpdb->prepare( 'SELECT id, name, description, cover_attachment_id, created_at, updated_at FROM %i WHERE id = %d', $tables['playlists'], $playlist_id ), ARRAY_A );
		if ( $wpdb->last_error ) {
			return $this->error();
		}

		wp_cache_set( $cache_key, $row, self::CACHE_GROUP, self::CACHE_TTL );
		return $row;
	}

	/**
	 * Read one consistent, bounded editor snapshot under the same parent lock
	 * used by the writer. No media or external I/O while the lock is held.
	 * Caller of locked_snapshot must own a transaction.
	 *
	 * @param int $playlist_id Stable playlist ID.
	 * @return array|WP_Error
	 */
	public function locked_snapshot( int $playlist_id ): array|WP_Error {
		global $wpdb;
		if ( $playlist_id < 1 ) {
			return $this->error();
		}
		$tables = Schema::tables();
		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Live parent row lock in the caller's transaction; a cached row cannot acquire a lock.
		$parent = $wpdb->get_row( $wpdb->prepare( 'SELECT id, name, description, cover_attachment_id, created_at, updated_at FROM %i WHERE id = %d FOR UPDATE', $tables['playlists'], $playlist_id ), ARRAY_A );
		if ( $wpdb->last_error || ! is_array( $parent ) ) {
			return new WP_Error( 'djroxyplayer_playlist_conflict', __( 'The playlist no longer exists or could not be read. Reload the page before editing.', 'djroxyplayer-lite' ) );
		}
		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Live ordered locked snapshot; the revision must describe persisted data, not cached tracks.
		$tracks = $wpdb->get_results( $wpdb->prepare( 'SELECT id, playlist_id, sort_order, source_type, attachment_id, external_url, title_override, artist_override, artwork_attachment_id, duration_seconds, auto_title, auto_artist FROM %i WHERE playlist_id = %d ORDER BY sort_order ASC, id ASC LIMIT %d FOR UPDATE', $tables['tracks'], $playlist_id, Playlist_Writer::MAX_TRACKS + 1 ), ARRAY_A );
		if ( $wpdb->last_error || ! is_array( $tracks ) ) {
			return $this->error();
		}
		if ( count( $tracks ) > Playlist_Writer::MAX_TRACKS ) {
			return new WP_Error( 'djroxyplayer_playlist_limit', __( 'This playlist exceeds the supported editor size.', 'djroxyplayer-lite' ) );
		}
		// Exact persisted fields and order, not derived media data or a
		// second-resolution timestamp alone. The hash is a revision, not auth.
		$parent['revision'] = hash( 'sha256', (string) wp_json_encode( array( $parent, $tracks ) ) );
		$parent['tracks']   = $tracks;
		return $parent;
	}

	/**
	 * Read a consistent editor snapshot under a transaction and release its locks.
	 *
	 * @param int $playlist_id Stable playlist ID.
	 * @return array|WP_Error
	 */
	public function editor_snapshot( int $playlist_id ): array|WP_Error {
		if ( ! Schema::transactional() ) {
			return $this->error();
		}
		return Playlist_Transaction::execute( fn() => $this->locked_snapshot( $playlist_id ), fn() => $this->error() );
	}

	/**
	 * Return a bounded page in stable order.
	 *
	 * @param int    $page     One-based page number.
	 * @param int    $per_page Requested page size.
	 * @param string $search   Optional playlist name/description search.
	 * @return array|WP_Error Rows or database error.
	 */
	public function list_page( int $page = 1, int $per_page = self::PAGE_SIZE, string $search = '' ): array|WP_Error {
		global $wpdb;

		if ( ! Schema::available() ) {
			return $this->error();
		}

		$tables   = Schema::tables();
		$per_page = min( self::MAX_PAGE_SIZE, max( 1, $per_page ) );
		$offset   = ( min( self::MAX_PAGE_NUMBER, max( 1, $page ) ) - 1 ) * $per_page;
		$search   = mb_substr( sanitize_text_field( $search ), 0, self::MAX_SEARCH_LENGTH );

		$cache_key = 'list_' . self::cache_version() . '_' . hash( 'sha256', $per_page . ':' . $offset . ':' . $search );
		$found     = false;
		$cached    = wp_cache_get( $cache_key, self::CACHE_GROUP, false, $found );
		if ( $found && is_array( $cached ) ) {
			return $cached;
		}

		$like = '%' . $wpdb->esc_like( $search ) . '%';
		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery -- Bounded plugin-owned data read cached via WordPress object cache and invalidated on mutations.
		$rows = $wpdb->get_results( $wpdb->prepare( "SELECT id, name, description, cover_attachment_id, created_at, updated_at FROM %i WHERE (%s = '' OR name LIKE %s OR description LIKE %s) ORDER BY id DESC LIMIT %d OFFSET %d", $tables['playlists'], $search, $like, $like, $per_page, $offset ), ARRAY_A );
		if ( $wpdb->last_error || ! is_array( $rows ) ) {
			return $this->error();
		}

		wp_cache_set( $cache_key, $rows, self::CACHE_GROUP, self::CACHE_TTL );
		return $rows;
	}

	/**
	 * Read the manager's bounded page and its current track summaries together.
	 * The derived table limits parents before joining the indexed child rows.
	 *
	 * @param int    $page   One-based page number.
	 * @param string $search Optional playlist name/description search.
	 * @return array|WP_Error
	 */
	public function overview_page( int $page, string $search ): array|WP_Error {
		global $wpdb;
		if ( ! Schema::available() ) {
			return $this->error();
		}
		$tables = Schema::tables();
		$offset = ( min( self::MAX_PAGE_NUMBER, max( 1, $page ) ) - 1 ) * self::PAGE_SIZE;
		$search = mb_substr( sanitize_text_field( $search ), 0, self::MAX_SEARCH_LENGTH );

		$cache_key = 'overview_' . self::cache_version() . '_' . hash( 'sha256', $offset . ':' . $search );
		$found     = false;
		$cached    = wp_cache_get( $cache_key, self::CACHE_GROUP, false, $found );
		if ( $found && is_array( $cached ) ) {
			return $cached;
		}

		$like = '%' . $wpdb->esc_like( $search ) . '%';
		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery -- Bounded page and indexed child aggregates cached via WordPress object cache and invalidated on mutations.
		$rows = $wpdb->get_results(
			$wpdb->prepare(
				"SELECT p.id, p.name, p.description, p.cover_attachment_id, p.created_at, p.updated_at,
				 totals.track_count, totals.known_seconds, totals.unknown_count
				 FROM %i AS p INNER JOIN
				 (SELECT selected.id AS playlist_id, COUNT(t.id) AS track_count,
				  COALESCE(SUM(t.duration_seconds), 0) AS known_seconds,
				  COUNT(t.id) - COUNT(t.duration_seconds) AS unknown_count
				  FROM (SELECT id FROM %i WHERE (%s = '' OR name LIKE %s OR description LIKE %s)
				  ORDER BY id DESC LIMIT %d OFFSET %d) AS selected
				  LEFT JOIN %i AS t ON t.playlist_id = selected.id
				  GROUP BY selected.id) AS totals ON p.id = totals.playlist_id
				  ORDER BY p.id DESC",
				$tables['playlists'],
				$tables['playlists'],
				$search,
				$like,
				$like,
				self::PAGE_SIZE,
				$offset,
				$tables['tracks']
			),
			ARRAY_A
		);
		if ( $wpdb->last_error || ! is_array( $rows ) ) {
			return $this->error();
		}

		wp_cache_set( $cache_key, $rows, self::CACHE_GROUP, self::CACHE_TTL );
		return $rows;
	}

	/**
	 * Read a bounded set of ordered playlist entries.
	 *
	 * @param int $playlist_id Parent playlist ID.
	 * @param int $limit       Requested maximum entries.
	 * @param int $offset      Zero-based offset.
	 * @return array|WP_Error Ordered entries or database error.
	 */
	public function tracks( int $playlist_id, int $limit = self::TRACK_BATCH_SIZE, int $offset = 0 ): array|WP_Error {
		global $wpdb;

		if ( ! Schema::available() ) {
			return $this->error();
		}

		if ( $playlist_id < 1 ) {
			return array();
		}

		$tables = Schema::tables();
		$limit  = min( self::TRACK_BATCH_SIZE, max( 1, $limit ) );
		$offset = max( 0, $offset );

		$cache_key = 'tracks_' . self::cache_version() . '_' . $playlist_id . '_' . $limit . '_' . $offset;
		$found     = false;
		$cached    = wp_cache_get( $cache_key, self::CACHE_GROUP, false, $found );
		if ( $found && is_array( $cached ) ) {
			return $cached;
		}

		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery -- Bounded read uses the playlist_order index and is cached via WordPress object cache.
		$rows = $wpdb->get_results( $wpdb->prepare( 'SELECT id, playlist_id, sort_order, source_type, attachment_id, external_url, title_override, artist_override, artwork_attachment_id, duration_seconds, auto_title, auto_artist FROM %i WHERE playlist_id = %d ORDER BY sort_order ASC, id ASC LIMIT %d OFFSET %d', $tables['tracks'], $playlist_id, $limit, $offset ), ARRAY_A );
		if ( $wpdb->last_error || ! is_array( $rows ) ) {
			return $this->error();
		}

		wp_cache_set( $cache_key, $rows, self::CACHE_GROUP, self::CACHE_TTL );
		return $rows;
	}

	/**
	 * Read a complete bounded playback list from one ordered SQL statement.
	 * Fetch one extra row to reject over-limit collections, not truncate them.
	 * Preserve the stored duration/count semantics of summary().
	 *
	 * @param int $playlist_id Stable playlist ID.
	 * @return array|WP_Error
	 */
	public function playback_tracks( int $playlist_id ): array|WP_Error {
		global $wpdb;
		if ( ! Schema::available() || $playlist_id < 1 ) {
			return $this->error();
		}

		$cache_key = 'playback_' . self::cache_version() . '_' . $playlist_id;
		$found     = false;
		$cached    = wp_cache_get( $cache_key, self::CACHE_GROUP, false, $found );
		if ( $found && is_array( $cached ) ) {
			return $cached;
		}

		$tables = Schema::tables();
		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery -- Bounded owned-table read cached via WordPress object cache and invalidated on mutations.
		$rows = $wpdb->get_results( $wpdb->prepare( 'SELECT id, playlist_id, sort_order, source_type, attachment_id, external_url, title_override, artist_override, artwork_attachment_id, duration_seconds, auto_title, auto_artist FROM %i WHERE playlist_id = %d ORDER BY sort_order ASC, id ASC LIMIT %d', $tables['tracks'], $playlist_id, Playlist_Writer::MAX_TRACKS + 1 ), ARRAY_A );
		if ( $wpdb->last_error || ! is_array( $rows ) ) {
			return $this->error();
		}
		if ( count( $rows ) > Playlist_Writer::MAX_TRACKS ) {
			return new WP_Error( 'djroxyplayer_playlist_limit', __( 'Playlist exceeds the supported size.', 'djroxyplayer-lite' ) );
		}
		$milliseconds = 0.0;
		$unknown      = 0;
		foreach ( $rows as $row ) {
			if ( null === $row['duration_seconds'] ) {
				++$unknown;
			} else {
				$milliseconds += round( (float) $row['duration_seconds'] * 1000 );
			}
		}
		$result = array(
			'tracks'  => $rows,
			'summary' => array(
				'track_count'   => count( $rows ),
				'known_seconds' => $milliseconds / 1000,
				'unknown_count' => $unknown,
			),
		);
		wp_cache_set( $cache_key, $result, self::CACHE_GROUP, self::CACHE_TTL );
		return $result;
	}

	/**
	 * Derive duration and distinguish unknown entries from zero-length entries.
	 *
	 * @param int $playlist_id Parent playlist ID.
	 * @return array|WP_Error Count, known duration and unknown count, or error.
	 */
	public function summary( int $playlist_id ): array|WP_Error {
		global $wpdb;

		if ( ! Schema::available() ) {
			return $this->error();
		}

		$cache_key = 'summary_' . self::cache_version() . '_' . $playlist_id;
		$found     = false;
		$cached    = wp_cache_get( $cache_key, self::CACHE_GROUP, false, $found );
		if ( $found && is_array( $cached ) ) {
			return $cached;
		}

		$tables = Schema::tables();

		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery -- Aggregate derived from current playlist entries and cached via WordPress object cache.
		$row = $wpdb->get_row( $wpdb->prepare( 'SELECT COUNT(*) AS track_count, COALESCE(SUM(duration_seconds), 0) AS known_seconds, COUNT(*) - COUNT(duration_seconds) AS unknown_count FROM %i WHERE playlist_id = %d', $tables['tracks'], $playlist_id ), ARRAY_A );
		if ( $wpdb->last_error || ! is_array( $row ) ) {
			return $this->error();
		}

		$summary = array(
			'track_count'   => (int) $row['track_count'],
			'known_seconds' => (float) $row['known_seconds'],
			'unknown_count' => (int) $row['unknown_count'],
		);
		wp_cache_set( $cache_key, $summary, self::CACHE_GROUP, self::CACHE_TTL );
		return $summary;
	}

	/**
	 * Return a safe error without revealing SQL or connection details.
	 *
	 * @return WP_Error Database error.
	 */
	private function error(): WP_Error {
		return new WP_Error( 'djroxyplayer_database_read', __( 'DJRoxy Player could not read its playlist data.', 'djroxyplayer-lite' ) );
	}
}
