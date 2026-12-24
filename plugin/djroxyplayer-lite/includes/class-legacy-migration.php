<?php
/**
 * Site-local upgrade from the previous RoxyPlayer Lite storage contract.
 *
 * @package DJRoxyPlayer
 */

namespace DJRoxyPlayer;

use WP_Error;

defined( 'ABSPATH' ) || exit;

/** Move existing owned identifiers without changing stored values or media. */
final class Legacy_Migration {

	/** Previous plugin must be inactive before its database identifiers move. */
	public static function legacy_active(): bool {
		$legacy  = 'roxyplayer-lite/roxyplayer-lite.php';
		$active  = (array) get_option( 'active_plugins', array() );
		$network = is_multisite() ? (array) get_site_option( 'active_sitewide_plugins', array() ) : array();

		return in_array( $legacy, $active, true ) || isset( $network[ $legacy ] ) || class_exists( 'RoxyPlayer\Schema', false );
	}

	/** Return an actionable error without exposing database internals. */
	private static function failure(): WP_Error {
		return new WP_Error( 'djroxyplayer_migration_failed', __( 'DJRoxy Player could not safely migrate existing data. Back up the database, deactivate the old plugin, check for conflicting storage and retry activation.', 'djroxyplayer-lite' ) );
	}

	/**
	 * Move legacy storage. Each completed operation is safely resumable.
	 *
	 * @return true|WP_Error Migration result.
	 */
	public static function run(): true|WP_Error {
		if ( ! add_option( 'djroxyplayer_migration_lock', 1, '', false ) ) {
			return self::failure();
		}
		try {
			return self::move_storage();
		} finally {
			delete_option( 'djroxyplayer_migration_lock' );
		}
	}

	/**
	 * Perform the owned storage moves under the site-local migration lock.
	 *
	 * @return true|WP_Error Migration result.
	 */
	private static function move_storage(): true|WP_Error {
		global $wpdb;

		if ( self::legacy_active() || file_exists( WP_PLUGIN_DIR . '/roxyplayer-pro/roxyplayer-pro.php' ) ) {
			return self::failure();
		}
		if ( (int) get_option( 'roxyplayer_schema_version', 0 ) > Schema::VERSION ) {
			return self::failure();
		}

		$old    = array( $wpdb->prefix . 'roxy_playlists', $wpdb->prefix . 'roxy_playlist_tracks' );
		$new    = array_values( Schema::tables() );
		$counts = array();
		foreach ( array( $old, $new ) as $pair ) {
			$count = 0;
			foreach ( $pair as $table ) {
				// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Live schema inspection only during activation.
				$exists = $wpdb->get_var( $wpdb->prepare( 'SHOW TABLES LIKE %s', $wpdb->esc_like( $table ) ) );
				if ( $wpdb->last_error ) {
					return self::failure();
				}
				$count += $table === $exists ? 1 : 0;
			}
			$counts[] = $count;
		}

		// Never merge, overwrite or silently provision over an incomplete legacy pair.
		if ( 0 !== $counts[0] && ( 2 !== $counts[0] || 0 !== $counts[1] ) ) {
			return self::failure();
		}

		$options  = array(
			'roxyplayer_settings'              => Settings::OPTION,
			'roxyplayer_delete_on_uninstall'   => Settings::DELETE_OPTION,
			'roxyplayer_external_waveforms_v1' => Waveforms::EXTERNAL_OPTION,
		);
		$metadata = array(
			'_roxyplayer_waveform_v1'         => Waveforms::META,
			'_roxyplayer_waveform_epoch_v1'   => Waveforms::EPOCH_META,
			'_roxyplayer_waveform_pending_v1' => Waveform_Queue::PENDING,
			'_roxyplayer_waveform_failed_v1'  => Waveform_Queue::FAILED,
		);

		// Preflight conflicts before changing table names or stored values.
		foreach ( $options as $legacy => $current ) {
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Actual key existence matters, even for false-like serialized values.
			$total = $wpdb->get_var( $wpdb->prepare( 'SELECT COUNT(*) FROM %i WHERE option_name IN (%s, %s)', $wpdb->options, $legacy, $current ) );
			if ( $wpdb->last_error || (int) $total > 1 ) {
				return self::failure();
			}
		}

		foreach ( $metadata as $legacy => $current ) {
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Detect conflicting values on the same post before moving any metadata.
			$collision = $wpdb->get_var( $wpdb->prepare( 'SELECT a.meta_id FROM %i a INNER JOIN %i b ON a.post_id = b.post_id AND b.meta_key = %s WHERE a.meta_key = %s LIMIT 1', $wpdb->postmeta, $wpdb->postmeta, $current, $legacy ) );
			if ( $wpdb->last_error || null !== $collision ) {
				return self::failure();
			}
		}

		if ( 2 === $counts[0] ) {
			// One atomic MySQL/MariaDB rename preserves IDs, indexes and AUTO_INCREMENT.
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching, WordPress.DB.DirectDatabaseQuery.SchemaChange -- Explicit one-time upgrade of the two owned tables.
			if ( false === $wpdb->query( $wpdb->prepare( 'RENAME TABLE %i TO %i, %i TO %i', $old[0], $new[0], $old[1], $new[1] ) ) ) {
				return self::failure();
			}
			wp_cache_delete( 'version', Schema::CACHE_GROUP );
			wp_cache_delete( 'version', 'roxyplayer_playlists' );
		}

		foreach ( $options as $legacy => $current ) {
			// Move the exact serialized value and autoload flag, without decoding it.
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery -- Owned legacy option rename; clear the relevant native option caches immediately below.
			$result = $wpdb->query( $wpdb->prepare( 'UPDATE %i SET option_name = %s WHERE option_name = %s', $wpdb->options, $current, $legacy ) );
			wp_cache_delete( $legacy, 'options' );
			wp_cache_delete( $current, 'options' );
			wp_cache_delete( 'alloptions', 'options' );
			wp_cache_delete( 'notoptions', 'options' );
			if ( false === $result ) {
				return self::failure();
			}
		}

		foreach ( $metadata as $legacy => $current ) {
			if ( ! self::move_metadata( $legacy, $current ) ) {
				return self::failure();
			}
		}

		// The new schema version is committed only after Schema::install verifies
		// its tables and settings. Old transient guard/lease keys are not imported.
		return true;
	}

	/**
	 * Rename owned metadata in bounded batches, preserving exact stored bytes.
	 *
	 * @param string $legacy  Old metadata key.
	 * @param string $current New metadata key.
	 * @return bool Whether every row was moved.
	 */
	private static function move_metadata( string $legacy, string $current ): bool {
		global $wpdb;
		do {
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Live bounded list of metadata rows awaiting migration.
			$rows = $wpdb->get_results( $wpdb->prepare( 'SELECT DISTINCT post_id FROM %i WHERE meta_key = %s ORDER BY post_id ASC LIMIT 250', $wpdb->postmeta, $legacy ), ARRAY_A );
			if ( $wpdb->last_error || ! is_array( $rows ) ) {
				return false;
			}
			if ( ! $rows ) {
				return true;
			}
			$first = (int) $rows[0]['post_id'];
			$last  = (int) $rows[ count( $rows ) - 1 ]['post_id'];
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery -- Exact owned metadata-key rename; invalidate all touched native metadata caches immediately below.
			$result = $wpdb->query( $wpdb->prepare( 'UPDATE %i SET meta_key = %s WHERE meta_key = %s AND post_id BETWEEN %d AND %d', $wpdb->postmeta, $current, $legacy, $first, $last ) );
			foreach ( $rows as $row ) {
				wp_cache_delete( (int) $row['post_id'], 'post_meta' );
			}
			if ( false === $result || $result < count( $rows ) ) {
				return false;
			}
		} while ( true );
	}
}
