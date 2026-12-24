<?php
/**
 * Versioned, site-scoped database foundation.
 *
 * @package DJRoxyPlayer
 */

namespace DJRoxyPlayer;

use WP_Error;

defined( 'ABSPATH' ) || exit;

/**
 * Owns only the two approved DJRoxy Player tables.
 */
final class Schema {

	public const VERSION           = 1;
	public const OPTION            = 'djroxyplayer_schema_version';
	public const CACHE_GROUP       = 'djroxyplayer_playlists';
	public const CACHE_VERSION_KEY = 'version';

	/**
	 * Resolve identifiers from the current site, never from request data.
	 *
	 * @return array<string,string> Table identifiers.
	 */
	public static function tables(): array {
		global $wpdb;

		return array(
			'playlists' => $wpdb->prefix . 'djroxy_playlists',
			'tracks'    => $wpdb->prefix . 'djroxy_playlist_tracks',
		);
	}

	/**
	 * Install or verify the initial schema without downgrading newer data.
	 *
	 * @return true|WP_Error Installation result.
	 */
	public static function install(): true|WP_Error {
		global $wpdb;

		if ( Legacy_Migration::legacy_active() ) {
			return new WP_Error( 'djroxyplayer_legacy_active', __( 'Deactivate RoxyPlayer Lite before activating DJRoxy Player Lite.', 'djroxyplayer-lite' ) );
		}

		$installed = (int) get_option( self::OPTION, 0 );
		if ( $installed > self::VERSION ) {
			return new WP_Error( 'djroxyplayer_newer_schema', __( 'DJRoxy Player data uses a newer schema. Install a compatible version.', 'djroxyplayer-lite' ) );
		}

		if ( self::VERSION !== $installed ) {
			$migrated = Legacy_Migration::run();
			if ( is_wp_error( $migrated ) ) {
				return $migrated;
			}
		}

		$complete = self::is_complete();
		if ( ! $complete ) {
			$tables    = self::tables();
			$playlists = $tables['playlists'];
			$tracks    = $tables['tracks'];
			$collate   = $wpdb->get_charset_collate();

			require_once ABSPATH . 'wp-admin/includes/upgrade.php';

			// Identifiers are derived exclusively from the trusted WP table prefix.
			// dbDelta requires its canonical CREATE TABLE formatting.
			\dbDelta(
				array(
					"CREATE TABLE $playlists (
id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
name varchar(255) NOT NULL,
description text NOT NULL,
cover_attachment_id bigint(20) unsigned DEFAULT NULL,
created_at datetime NOT NULL,
updated_at datetime NOT NULL,
PRIMARY KEY  (id),
KEY name (name(191))
) ENGINE=InnoDB $collate;",
					"CREATE TABLE $tracks (
id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
playlist_id bigint(20) unsigned NOT NULL,
sort_order int(10) unsigned NOT NULL,
source_type varchar(16) NOT NULL,
attachment_id bigint(20) unsigned DEFAULT NULL,
external_url text DEFAULT NULL,
title_override text DEFAULT NULL,
artist_override text DEFAULT NULL,
artwork_attachment_id bigint(20) unsigned DEFAULT NULL,
duration_seconds decimal(12,3) unsigned DEFAULT NULL,
auto_title text DEFAULT NULL,
auto_artist text DEFAULT NULL,
PRIMARY KEY  (id),
KEY playlist_order (playlist_id,sort_order,id),
KEY attachment_id (attachment_id)
) ENGINE=InnoDB $collate;",
				)
			);
			$complete = self::is_complete();
		}

		if ( ! $complete || ! self::transactional_tables() || ! Settings::initialize() ) {
			return new WP_Error( 'djroxyplayer_schema_incomplete', __( 'DJRoxy Player could not initialize its database. Check database permissions and retry activation.', 'djroxyplayer-lite' ) );
		}

		update_option( self::OPTION, self::VERSION, false );

		if ( self::VERSION !== (int) get_option( self::OPTION, 0 ) ) {
			return new WP_Error( 'djroxyplayer_schema_version', __( 'DJRoxy Player could not save its database version.', 'djroxyplayer-lite' ) );
		}

		return true;
	}

	/** A downgraded Lite must not mutate a newer shared data contract. */
	public static function newer(): bool {
		return (int) get_option( self::OPTION, 0 ) > self::VERSION;
	}

	/** Do not read an uninitialized or unknown newer shared schema. */
	public static function available(): bool {
		return self::VERSION === (int) get_option( self::OPTION, 0 );
	}

	/** Do not promise atomic writes against a nontransactional storage engine. */
	public static function transactional(): bool {
		return self::available() && self::transactional_tables();
	}

	/**
	 * Confirm that both persisted plugin tables use InnoDB before allowing atomic writes.
	 *
	 * @return bool
	 */
	private static function transactional_tables(): bool {
		global $wpdb;
		$tables = self::tables();
		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Live engine check before the transaction; caching could permit non-atomic writes.
		$rows = $wpdb->get_results( $wpdb->prepare( 'SHOW TABLE STATUS WHERE Name IN (%s, %s)', $tables['playlists'], $tables['tracks'] ), ARRAY_A );
		if ( $wpdb->last_error || ! is_array( $rows ) || count( $rows ) !== count( $tables ) ) {
			return false;
		}
		$engines = array_column( $rows, 'Engine', 'Name' );
		foreach ( $tables as $table ) {
			if ( 0 !== strcasecmp( (string) ( $engines[ $table ] ?? '' ), 'InnoDB' ) ) {
				return false;
			}
		}
		return true;
	}

	/**
	 * Check required columns and indexes during activation/migration only.
	 *
	 * @return bool Whether the schema is usable.
	 */
	public static function is_complete(): bool {
		$tables = self::tables();

		return self::verify_table(
			$tables['playlists'],
			array( 'id', 'name', 'description', 'cover_attachment_id', 'created_at', 'updated_at' ),
			array(
				'PRIMARY' => array( 'id' ),
				'name'    => array( 'name' ),
			)
		) && self::verify_table(
			$tables['tracks'],
			array( 'id', 'playlist_id', 'sort_order', 'source_type', 'attachment_id', 'external_url', 'title_override', 'artist_override', 'artwork_attachment_id', 'duration_seconds', 'auto_title', 'auto_artist' ),
			array(
				'PRIMARY'        => array( 'id' ),
				'playlist_order' => array( 'playlist_id', 'sort_order', 'id' ),
				'attachment_id'  => array( 'attachment_id' ),
			)
		);
	}

	/**
	 * Verify an owned table and its index column ordering.
	 *
	 * @param string              $table   Trusted current-site table name.
	 * @param string[]            $columns Required column names.
	 * @param array<string,array> $indexes Required index column lists.
	 * @return bool Whether the required structure exists.
	 */
	private static function verify_table( string $table, array $columns, array $indexes ): bool {
		global $wpdb;

		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Schema inspection is limited to activation and migrations.
		$exists = $wpdb->get_var( $wpdb->prepare( 'SHOW TABLES LIKE %s', $wpdb->esc_like( $table ) ) );
		if ( $wpdb->last_error || $table !== $exists ) {
			return false;
		}

		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Verify actual persisted schema, not a stale cache.
		$actual = $wpdb->get_col( $wpdb->prepare( 'SHOW COLUMNS FROM %i', $table ) );
		if ( $wpdb->last_error || ! is_array( $actual ) || array_diff( $columns, $actual ) ) {
			return false;
		}

		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Verify actual persisted indexes.
		$rows = $wpdb->get_results( $wpdb->prepare( 'SHOW INDEX FROM %i', $table ), ARRAY_A );
		if ( $wpdb->last_error || ! is_array( $rows ) ) {
			return false;
		}
		$actual_indexes = array();

		foreach ( $rows as $row ) {
			$actual_indexes[ $row['Key_name'] ][ (int) $row['Seq_in_index'] ] = $row['Column_name'];
		}

		foreach ( $indexes as $name => $expected ) {
			$actual_index = $actual_indexes[ $name ] ?? array();
			ksort( $actual_index );
			if ( array_values( $actual_index ) !== $expected ) {
				return false;
			}
		}

		return true;
	}

	/**
	 * Remove only the two owned tables after explicit uninstall opt-in.
	 *
	 * @return bool Whether both drops succeeded.
	 */
	public static function drop(): bool {
		global $wpdb;

		if ( ! \defined( 'WP_UNINSTALL_PLUGIN' ) ) {
			return false;
		}

		if ( self::newer() ) {
			return false;
		}
		$tables = self::tables();

		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.SchemaChange -- Explicit opt-in uninstall of the owned child table; object cache invalidated below.
		if ( false === $wpdb->query( $wpdb->prepare( 'DROP TABLE IF EXISTS %i', $tables['tracks'] ) ) ) {
			return false;
		}

		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.SchemaChange -- Explicit opt-in uninstall of the owned parent table; object cache invalidated below.
		$dropped = false !== $wpdb->query( $wpdb->prepare( 'DROP TABLE IF EXISTS %i', $tables['playlists'] ) );
		wp_cache_delete( self::CACHE_VERSION_KEY, self::CACHE_GROUP );

		return $dropped;
	}
}
