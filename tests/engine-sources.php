<?php
/**
 * Real WordPress source adapter and non-disclosure regression.
 */

use DJRoxyPlayer\Engine_Source;
use DJRoxyPlayer\Engine;
use DJRoxyPlayer\Playlist_Writer;

function rpci_engine_assert( bool $condition, string $message ): void {
	if ( ! $condition ) {
		WP_CLI::error( $message );
	}
}

wp_set_current_user( get_user_by( 'login', 'ci_admin' )->ID );
$public = (int) get_option( 'rpci_fixture_attachment' );
update_post_meta( $public, '_wp_attached_file', 'ci-audio.mp3' );
$adapter = new Engine_Source();
$public_track = $adapter->track( array( 'source_type' => 'media', 'attachment_id' => $public, 'title_override' => 'Manual title', 'artist_override' => '' ) );
rpci_engine_assert( '' !== $public_track['src'] && 'Manual title' === $public_track['titleOverride'] && '' === $public_track['artistOverride'], 'Public media or explicit overrides lost.' );

// Live native metadata, not the attachment post title or an old snapshot.
$original_metadata = wp_get_attachment_metadata( $public );
$metadata = is_array( $original_metadata ) ? $original_metadata : array();
$metadata['title'] = 'Embedded song title';
wp_update_attachment_metadata( $public, $metadata );
$automatic = array( 'source_type' => 'media', 'attachment_id' => $public, 'auto_title' => 'Old snapshot' );
$track = $adapter->track( $automatic );
rpci_engine_assert( 'Embedded song title' === $track['autoTitle'] && null === $track['titleOverride'], 'Native song tag did not win.' );
$metadata['title'] = '0';
wp_update_attachment_metadata( $public, $metadata );
rpci_engine_assert( '0' === $adapter->track( $automatic )['autoTitle'], 'Valid numeric-looking song title lost.' );
$metadata['title'] = "  \t ";
wp_update_attachment_metadata( $public, $metadata );
$track = $adapter->track( $automatic );
rpci_engine_assert( null === $track['autoTitle'] && 'ci-audio' === $track['fallbackTitle'], 'Blank title did not use the filename fallback.' );
$automatic['title_override'] = 'Explicit custom title';
rpci_engine_assert( 'Explicit custom title' === $adapter->track( $automatic )['titleOverride'], 'Manual override lost.' );
wp_update_attachment_metadata( $public, $original_metadata );

$parent = wp_insert_post( array( 'post_title' => 'Protected CI parent', 'post_status' => 'private', 'post_type' => 'post' ), true );
$private = wp_insert_attachment( array( 'post_title' => 'Private audio metadata', 'post_mime_type' => 'audio/mpeg', 'post_status' => 'inherit', 'post_parent' => $parent ), false, $parent, true );
update_post_meta( $private, '_wp_attached_file', 'private-audio.mp3' );
$record = array( 'source_type' => 'media', 'attachment_id' => $private, 'title_override' => 'Must not leak' );
$hidden = $adapter->track( $record );
rpci_engine_assert( '' === $hidden['src'] && null === $hidden['titleOverride'] && null === $hidden['autoTitle'], 'Private media leaked to public player.' );
$preview = $adapter->track( $record, true );
rpci_engine_assert( '' !== $preview['src'], 'Authorized editor preview lost access.' );
wp_set_current_user( 0 );
$anonymous = ( new Engine_Source() )->track( $record, true );
rpci_engine_assert( '' === $anonymous['src'], 'Unauthorized preview exposed private media.' );

$unsafe = $adapter->track( array( 'source_type' => 'url', 'external_url' => 'javascript:alert(1)' ) );
rpci_engine_assert( '' === $unsafe['src'], 'Unsafe URL accepted.' );
$probe_count = 0;
add_filter( 'pre_http_request', static function ( $pre ) use ( &$probe_count ) { ++$probe_count; return $pre; } );
$remote = $adapter->track( array( 'source_type' => 'url', 'external_url' => 'https://audio.example.org/test.mp3', 'auto_title' => 'Detected', 'duration_seconds' => null ) );
rpci_engine_assert( 'https://audio.example.org/test.mp3' === $remote['src'] && null === $remote['duration'] && 0 === $probe_count, 'Remote resolution requested data or invented duration.' );

wp_set_current_user( get_user_by( 'login', 'ci_admin' )->ID );
$writer = new Playlist_Writer();
$id = $writer->save( 0, array(
	'name' => 'CI engine collection',
	'tracks' => array(
		array( 'source_type' => 'media', 'attachment_id' => $public, 'title_override' => 'First' ),
		array( 'source_type' => 'url', 'external_url' => 'https://audio.example.org/second.mp3', 'title_override' => 'Second' ),
	),
) );
rpci_engine_assert( is_int( $id ), 'Fixture save failed.' );
$collection = $adapter->playlist( $id );
rpci_engine_assert( is_array( $collection ) && count( $collection['tracks'] ) === 2 && 'First' === $collection['tracks'][0]['titleOverride'] && 'Second' === $collection['tracks'][1]['titleOverride'], 'Engine collection order or override mismatch.' );
rpci_engine_assert( str_contains( Engine::popup_url(), 'djroxyplayer_window=1' ), 'Native receiver URL missing.' );
$writer->delete( $id );
wp_delete_post( $parent, true );
wp_delete_attachment( $private, true );
WP_CLI::success( 'RP-03 native public/private source, override, order and no-server-fetch checks.' );
