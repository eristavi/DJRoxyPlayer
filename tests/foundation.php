<?php
/**
 * Real WordPress/WP-CLI integration assertions for RP-01.
 *
 * Executed only in the isolated CI database.
 */

use DJRoxyPlayer\Lifecycle;
use DJRoxyPlayer\Playlist_Repository;
use DJRoxyPlayer\Schema;
use DJRoxyPlayer\Settings;

function djroxyplayer_ci_assert( bool $condition, string $message ): void {
	if ( ! $condition ) {
		WP_CLI::error( $message );
	}
}

function djroxyplayer_ci_table_exists( string $name ): bool {
	global $wpdb;
	return $name === $wpdb->get_var( $wpdb->prepare( 'SHOW TABLES LIKE %s', $wpdb->esc_like( $name ) ) );
}

function djroxyplayer_ci_preserved( bool $expected ): void {
	global $wpdb;
	foreach ( array( 'djroxy_playlists', 'djroxy_playlist_tracks' ) as $suffix ) {
		djroxyplayer_ci_assert( $expected === djroxyplayer_ci_table_exists( $wpdb->prefix . $suffix ), 'Unexpected table preservation state: ' . $suffix );
	}
	djroxyplayer_ci_assert( $expected === ( false !== get_option( 'djroxyplayer_settings' ) ), 'Unexpected settings preservation state.' );
	djroxyplayer_ci_assert( $expected === ( false !== get_option( 'djroxyplayer_schema_version' ) ), 'Unexpected schema version preservation state.' );
	djroxyplayer_ci_assert( $expected === ( false !== get_option( 'djroxyplayer_delete_on_uninstall' ) ), 'Unexpected uninstall preference preservation state.' );
}

global $wpdb;
$mode = $args[0] ?? '';

switch ( $mode ) {
	case 'seed':
		djroxyplayer_ci_assert( Schema::is_complete(), 'Schema missing or incomplete.' );
		djroxyplayer_ci_assert( Schema::VERSION === (int) get_option( Schema::OPTION ), 'Schema version missing.' );
		djroxyplayer_ci_assert( Settings::DEFAULTS === Settings::read(), 'Approved defaults differ.' );
		djroxyplayer_ci_assert( ! Settings::should_delete(), 'Uninstall must preserve data by default.' );
		djroxyplayer_ci_assert( false !== has_action( 'admin_menu' ), 'Admin hook missing.' );

		$tables = Schema::tables();
		djroxyplayer_ci_assert( 'rpci_djroxy_playlists' === $tables['playlists'], 'Custom table prefix ignored.' );

		$attachment_id = wp_insert_attachment(
			array(
				'post_title'     => 'CI audio fixture',
				'post_mime_type' => 'audio/mpeg',
				'post_status'    => 'inherit',
			),
			false,
			0,
			true
		);
		djroxyplayer_ci_assert( is_int( $attachment_id ) && $attachment_id > 0, 'Media fixture creation failed.' );
		update_option( 'rpci_fixture_attachment', $attachment_id, false );

		djroxyplayer_ci_assert( 1 === $wpdb->insert( $tables['playlists'], array( 'name' => 'CI 100% playlist', 'description' => 'Foundation test', 'created_at' => '2026-01-01 00:00:00', 'updated_at' => '2026-01-01 00:00:00' ) ), 'Playlist fixture creation failed.' );
		$playlist_id = (int) $wpdb->insert_id;
		update_option( 'rpci_fixture_playlist', $playlist_id, false );

		djroxyplayer_ci_assert( 1 === $wpdb->insert( $tables['tracks'], array( 'playlist_id' => $playlist_id, 'sort_order' => 2, 'source_type' => 'media', 'attachment_id' => $attachment_id, 'duration_seconds' => 125.5 ) ), 'Media track insert failed.' );
		djroxyplayer_ci_assert( 1 === $wpdb->insert( $tables['tracks'], array( 'playlist_id' => $playlist_id, 'sort_order' => 1, 'source_type' => 'url', 'external_url' => 'https://example.test/audio.mp3' ) ), 'URL track insert failed.' );
		$repo = new Playlist_Repository();

		$find = $repo->find( $playlist_id );
		djroxyplayer_ci_assert( is_array( $find ) && 'CI 100% playlist' === $find['name'], 'Playlist read failed.' );
		djroxyplayer_ci_assert( null === $repo->find( 0 ), 'Invalid ID not rejected.' );
		$list = $repo->list_page( 1, 25, '100%' );
		djroxyplayer_ci_assert( is_array( $list ) && 1 === count( $list ), 'Escaped search failed.' );
		$tracks = $repo->tracks( $playlist_id );
		djroxyplayer_ci_assert( is_array( $tracks ) && 2 === count( $tracks ) && 'url' === $tracks[0]['source_type'], 'Track order/source read failed.' );
		djroxyplayer_ci_assert( null === $tracks[0]['duration_seconds'], 'Unknown duration lost.' );
		djroxyplayer_ci_assert( array( 'track_count' => 2, 'known_seconds' => 125.5, 'unknown_count' => 1 ) === $repo->summary( $playlist_id ), 'Derived duration/count incorrect.' );
		update_option( Settings::OPTION, array_replace( Settings::DEFAULTS, array( 'theme' => 'light', 'showArtwork' => false ) ), false );

		// A newer edition's schema must never be downgraded.
		update_option( Schema::OPTION, Schema::VERSION + 1, false );
		djroxyplayer_ci_assert( is_wp_error( Schema::install() ), 'Newer schema was accepted for downgrade.' );
		djroxyplayer_ci_assert( Schema::VERSION + 1 === (int) get_option( Schema::OPTION ), 'Newer schema version overwritten.' );
		delete_option( Schema::OPTION );
		djroxyplayer_ci_assert( true === Schema::install(), 'Existing schema could not be recognized.' );
		djroxyplayer_ci_assert( 'light' === Settings::read()['theme'], 'Existing settings overwritten.' );
		djroxyplayer_ci_assert( is_array( $repo->find( $playlist_id ) ), 'Existing playlist lost.' );

		// Representative server-side foundation measurements; no player assets exist yet.
		// The 1.0.11 read cache is request-local even without a persistent object cache.
		$repo->find( $playlist_id );
		$repo->tracks( $playlist_id );
		$repo->summary( $playlist_id );
		$start_queries = $wpdb->num_queries;
		$start_time = hrtime( true );
		for ( $i = 0; $i < 25; ++$i ) {
			$repo->find( $playlist_id );
			$repo->tracks( $playlist_id );
			$repo->summary( $playlist_id );
		}
		WP_CLI::log( sprintf( 'Foundation fixture: 25 read cycles, %d queries, %.3f ms, peak PHP bytes %d.', $wpdb->num_queries - $start_queries, ( hrtime( true ) - $start_time ) / 1000000, memory_get_peak_usage( true ) ) );
		djroxyplayer_ci_assert( 0 === $wpdb->num_queries - $start_queries, 'Unexpected additional database queries for the fixed read workload.' );
		break;

	case 'verify':
		djroxyplayer_ci_assert( Schema::is_complete(), 'Reactivation schema missing.' );
		$settings = Settings::read();
		djroxyplayer_ci_assert( 'light' === $settings['theme'] && false === $settings['showArtwork'], 'Persisted settings not retained.' );
		$repo = new Playlist_Repository();
		$id = (int) get_option( 'rpci_fixture_playlist' );
		djroxyplayer_ci_assert( is_array( $repo->find( $id ) ), 'Playlist did not survive reactivation.' );
		djroxyplayer_ci_assert( array( 'track_count' => 2, 'known_seconds' => 125.5, 'unknown_count' => 1 ) === $repo->summary( $id ), 'Track data lost.' );
		break;

	case 'preserved':
	case 'removed':
		djroxyplayer_ci_preserved( 'preserved' === $mode );
		djroxyplayer_ci_assert( 'attachment' === get_post_type( (int) get_option( 'rpci_fixture_attachment' ) ), 'Original media reference removed.' );
		if ( 'preserved' === $mode ) {
			$table = $wpdb->prefix . 'djroxy_playlists';
			djroxyplayer_ci_assert( 1 === (int) $wpdb->get_var( $wpdb->prepare( 'SELECT COUNT(*) FROM %i', $table ) ), 'Preserved table data lost.' );
		}
		break;

	case 'network-seed':
		djroxyplayer_ci_assert( is_multisite(), 'Multisite fixture unavailable.' );
		$origin = get_current_blog_id();
		$ids = get_sites( array( 'fields' => 'ids', 'number' => 100 ) );
		djroxyplayer_ci_assert( 3 === count( $ids ), 'Expected three test sites, including site added after activation.' );
		foreach ( $ids as $site_id ) {
			switch_to_blog( (int) $site_id );
			try {
				djroxyplayer_ci_assert( Schema::is_complete(), 'Network site schema missing.' );
				djroxyplayer_ci_assert( Settings::DEFAULTS === Settings::read(), 'Network site default settings incorrect.' );
				$tables = Schema::tables();
				djroxyplayer_ci_assert( 0 === (int) $wpdb->get_var( $wpdb->prepare( 'SELECT COUNT(*) FROM %i', $tables['playlists'] ) ), 'Cross-site data leakage.' );
				djroxyplayer_ci_assert( 1 === $wpdb->insert( $tables['playlists'], array( 'name' => 'Site ' . $site_id, 'description' => '', 'created_at' => '2026-01-01 00:00:00', 'updated_at' => '2026-01-01 00:00:00' ) ), 'Site fixture insert failed.' );
				update_option( Settings::DELETE_OPTION, '/second/' === get_site()->path ? 1 : 0, false );
			} finally {
				restore_current_blog();
			}
		}
		Lifecycle::activate( true );
		djroxyplayer_ci_assert( $origin === get_current_blog_id(), 'Network activation failed to restore context.' );
		break;

	case 'network-removed':
		foreach ( get_sites( array( 'fields' => 'ids', 'number' => 100 ) ) as $site_id ) {
			switch_to_blog( (int) $site_id );
			try {
				$preserve = '/second/' !== get_site()->path;
				djroxyplayer_ci_preserved( $preserve );
				if ( $preserve ) {
					djroxyplayer_ci_assert( 1 === (int) $wpdb->get_var( $wpdb->prepare( 'SELECT COUNT(*) FROM %i', $wpdb->prefix . 'djroxy_playlists' ) ), 'Opted-out site data lost.' );
				}
			} finally {
				restore_current_blog();
			}
		}
		break;

	default:
		WP_CLI::error( 'Unknown foundation test mode.' );
}

WP_CLI::success( 'RP-01 ' . $mode );
