<?php
/**
 * Isolated WP-CLI integration fixture: simulate existing RoxyPlayer storage.
 * Run after foundation.php seed on the disposable CI installation only.
 */

use DJRoxyPlayer\Blocks;
use DJRoxyPlayer\Playlist_Repository;
use DJRoxyPlayer\Schema;
use DJRoxyPlayer\Settings;
use DJRoxyPlayer\Waveforms;
use DJRoxyPlayer\Waveform_Queue;

function rpci_rebrand_assert( bool $condition, string $message ): void {
	if ( ! $condition ) {
		WP_CLI::error( $message );
	}
}

global $wpdb;
rpci_rebrand_assert( 'rpci_' === $wpdb->prefix, 'Migration fixture requires the disposable CI table prefix.' );
$id         = (int) get_option( 'rpci_fixture_playlist' );
$attachment = (int) get_option( 'rpci_fixture_attachment' );
$repo       = new Playlist_Repository();
$playlist   = $repo->find( $id );
$tracks     = $repo->tracks( $id );
$settings   = get_option( Settings::OPTION );
$tables     = Schema::tables();
$legacy     = array( $wpdb->prefix . 'roxy_playlists', $wpdb->prefix . 'roxy_playlist_tracks' );

rpci_rebrand_assert( is_array( $playlist ) && is_array( $tracks ) && $attachment > 0, 'Seed missing.' );
rpci_rebrand_assert( false !== $wpdb->query( $wpdb->prepare( 'RENAME TABLE %i TO %i, %i TO %i', $tables['playlists'], $legacy[0], $tables['tracks'], $legacy[1] ) ), 'Could not simulate old tables.' );
add_option( 'roxyplayer_settings', $settings, '', false );
add_option( 'roxyplayer_delete_on_uninstall', 0, '', false );
add_option( 'roxyplayer_schema_version', Schema::VERSION, '', false );
delete_option( Schema::OPTION );

// Both option names exist: fail closed before renaming any tables.
rpci_rebrand_assert( is_wp_error( Schema::install() ), 'Conflicting settings were accepted.' );
rpci_rebrand_assert( $legacy[0] === $wpdb->get_var( $wpdb->prepare( 'SHOW TABLES LIKE %s', $wpdb->esc_like( $legacy[0] ) ) ), 'Conflict unexpectedly moved the legacy table.' );
delete_option( Settings::OPTION );
delete_option( Settings::DELETE_OPTION );

$waveform = array(
	'version'   => 1,
	'algorithm' => Waveforms::ALGORITHM,
	'duration'  => 125.5,
	'data'      => base64_encode( str_repeat( chr( 128 ), 180 ) ),
	'revision'  => str_repeat( 'a', 64 ),
	'created'   => time(),
	'expires'   => 0,
);
$epoch = str_repeat( 'b', 64 );
update_post_meta( $attachment, '_roxyplayer_waveform_v1', $waveform );
update_post_meta( $attachment, '_roxyplayer_waveform_epoch_v1', $epoch );
update_post_meta( $attachment, '_roxyplayer_waveform_pending_v1', 'legacy-pending-fixture' );
update_post_meta( $attachment, '_roxyplayer_waveform_failed_v1', array( 'reason' => 'fixture' ) );
$external = array( 'fixture' => $waveform );
add_option( 'roxyplayer_external_waveforms_v1', $external, '', false );

// The seed attachment was created under DJRoxy, so its native upload hook
// may have queued current-namespace metadata. A real legacy-only installation
// has none of those destination keys. Exercise the conflict first, then clear
// only synthetic destination metadata on this explicitly disposable CI media.
$current_marker = 'current-pending-conflict-fixture';
update_post_meta( $attachment, Waveform_Queue::PENDING, $current_marker );
$conflict = Schema::install();
rpci_rebrand_assert( is_wp_error( $conflict ) && 'djroxyplayer_migration_failed' === $conflict->get_error_code(), 'Conflicting waveform metadata was accepted.' );
rpci_rebrand_assert( $legacy[0] === $wpdb->get_var( $wpdb->prepare( 'SHOW TABLES LIKE %s', $wpdb->esc_like( $legacy[0] ) ) ) && $legacy[1] === $wpdb->get_var( $wpdb->prepare( 'SHOW TABLES LIKE %s', $wpdb->esc_like( $legacy[1] ) ) ), 'Metadata conflict unexpectedly moved legacy tables.' );
rpci_rebrand_assert( $current_marker === get_post_meta( $attachment, Waveform_Queue::PENDING, true ) && 'legacy-pending-fixture' === get_post_meta( $attachment, '_roxyplayer_waveform_pending_v1', true ), 'Metadata conflict overwrote either pending record.' );
foreach ( array( Waveforms::META, Waveforms::EPOCH_META, Waveform_Queue::PENDING, Waveform_Queue::FAILED ) as $destination_key ) {
	delete_post_meta( $attachment, $destination_key );
	rpci_rebrand_assert( ! metadata_exists( 'post', $attachment, $destination_key ), 'Could not isolate legacy fixture metadata.' );
}

$migrated = Schema::install();
rpci_rebrand_assert( true === $migrated, 'Legacy migration failed: ' . ( is_wp_error( $migrated ) ? $migrated->get_error_code() : 'unexpected result' ) . '.' );
rpci_rebrand_assert( Schema::available() && Schema::is_complete(), 'New schema missing.' );
rpci_rebrand_assert( $playlist === $repo->find( $id ) && $tracks === $repo->tracks( $id ), 'Playlist IDs, data or track order changed.' );
rpci_rebrand_assert( $settings === get_option( Settings::OPTION ), 'Legacy appearance lost.' );
rpci_rebrand_assert( $waveform === get_post_meta( $attachment, Waveforms::META, true ), 'Legacy waveform bytes changed.' );
rpci_rebrand_assert( $epoch === get_post_meta( $attachment, Waveforms::EPOCH_META, true ), 'Legacy epoch lost.' );
rpci_rebrand_assert( 'legacy-pending-fixture' === get_post_meta( $attachment, Waveform_Queue::PENDING, true ), 'Pending marker lost.' );
rpci_rebrand_assert( array( 'reason' => 'fixture' ) === get_post_meta( $attachment, Waveform_Queue::FAILED, true ), 'Failed marker lost.' );
rpci_rebrand_assert( $external === get_option( Waveforms::EXTERNAL_OPTION ), 'External waveform map lost.' );
rpci_rebrand_assert( '' === get_post_meta( $attachment, '_roxyplayer_waveform_v1', true ), 'Legacy waveform key was not moved.' );
rpci_rebrand_assert( true === Schema::install(), 'Repeat activation was not idempotent.' );

$record = new ReflectionMethod( Waveforms::class, 'record' );
rpci_rebrand_assert( $waveform === $record->invoke( null, $waveform ), 'Legacy Base64 waveform no longer validates.' );
$waveform['data'] = bin2hex( str_repeat( chr( 128 ), 180 ) );
rpci_rebrand_assert( $waveform === $record->invoke( null, $waveform ), 'Hexadecimal waveform no longer validates.' );

$registry = WP_Block_Type_Registry::get_instance();
foreach ( array( 'single-player', 'playlist-player', 'popout-player' ) as $suffix ) {
	$old = $registry->get_registered( 'roxyplayer/' . $suffix );
	$new = $registry->get_registered( 'djroxyplayer/' . $suffix );
	rpci_rebrand_assert( $old && $new && $old->attributes === $new->attributes && false === $old->supports['inserter'], 'Legacy block compatibility missing.' );
	rpci_rebrand_assert( $old->render_callback === $new->render_callback, 'Legacy block render path changed.' );
}

// Remove synthetic marker data only; retain real seed state for other tests.
delete_post_meta( $attachment, Waveforms::META );
delete_post_meta( $attachment, Waveforms::EPOCH_META );
delete_post_meta( $attachment, Waveform_Queue::PENDING );
delete_post_meta( $attachment, Waveform_Queue::FAILED );
delete_option( Waveforms::EXTERNAL_OPTION );
delete_option( 'roxyplayer_schema_version' );
WP_CLI::success( 'Legacy database identifiers, records and Gutenberg aliases migrated.' );
