<?php
/**
 * Real WordPress transactional Playlist Manager integration.
 */

use DJRoxyPlayer\Playlist_Repository;
use DJRoxyPlayer\Playlist_Writer;

wp_set_current_user( get_user_by( 'login', 'ci_admin' )->ID );

function rpci_playlist_assert( bool $condition, string $message ): void {
	if ( ! $condition ) {
		WP_CLI::error( $message );
	}
}

$writer = new Playlist_Writer();
$repo = new Playlist_Repository();
$audio = (int) get_option( 'rpci_fixture_attachment' );
$image = wp_insert_attachment( array( 'post_title' => 'CI image', 'post_mime_type' => 'image/png', 'post_status' => 'inherit' ), false, 0, true );
rpci_playlist_assert( is_int( $image ) && $image > 0, 'Image reference fixture failed.' );

$input = array(
	'name' => 'RP-02 100% playlist',
	'description' => 'First line' . "\n" . 'Second line',
	'cover_attachment_id' => $image,
	'tracks' => array(
		array( 'source_type' => 'media', 'attachment_id' => $audio, 'title_override' => 'Edited title', 'artist_override' => 'Artist', 'artwork_attachment_id' => $image, 'duration_seconds' => 135.5 ),
		array( 'source_type' => 'url', 'external_url' => 'https://example.test/track.mp3', 'auto_title' => 'Detected', 'duration_seconds' => null ),
	),
);
$id = $writer->save( 0, $input );
rpci_playlist_assert( is_int( $id ) && $id > 0, 'Create failed.' );
$row = $repo->find( $id );
$tracks = $repo->tracks( $id );
rpci_playlist_assert( is_array( $row ) && $row['name'] === $input['name'] && (int) $row['cover_attachment_id'] === $image, 'Playlist details were not saved.' );
rpci_playlist_assert( is_array( $tracks ) && count( $tracks ) === 2 && $tracks[0]['title_override'] === 'Edited title' && (int) $tracks[0]['artwork_attachment_id'] === $image, 'Track overrides failed.' );
rpci_playlist_assert( $repo->summary( $id ) === array( 'track_count' => 2, 'known_seconds' => 135.5, 'unknown_count' => 1 ), 'Duration summary mismatch.' );
$first_id = (int) $tracks[0]['id'];
$second_id = (int) $tracks[1]['id'];
$input['revision'] = $repo->editor_snapshot( $id )['revision'];
$stale = $input;
$input['tracks'] = array_reverse( $tracks );
$input['tracks'][0]['title_override'] = 'URL override';
$input['tracks'][1]['artwork_attachment_id'] = null;
rpci_playlist_assert( $writer->save( $id, $input ) === $id, 'Edit failed.' );
$edited = $repo->tracks( $id );
$stale['name'] = 'Must not overwrite newer edit';
$conflict = $writer->save( $id, $stale );
rpci_playlist_assert( is_wp_error( $conflict ) && 'djroxyplayer_playlist_conflict' === $conflict->get_error_code(), 'Stale editor revision accepted.' );
$input['revision'] = $repo->editor_snapshot( $id )['revision'];
rpci_playlist_assert( (int) $edited[0]['id'] === $second_id && (int) $edited[1]['id'] === $first_id, 'Reorder lost stable IDs.' );
rpci_playlist_assert( $edited[0]['title_override'] === 'URL override' && $edited[1]['artwork_attachment_id'] === null, 'Metadata or original artwork restoration failed.' );

$duplicate = $writer->duplicate( $id );
rpci_playlist_assert( is_int( $duplicate ) && $duplicate !== $id, 'Duplicate failed.' );
$copied = $repo->tracks( $duplicate );
rpci_playlist_assert( count( $copied ) === 2 && $copied[0]['title_override'] === 'URL override' && (int) $copied[1]['attachment_id'] === $audio && (int) $copied[0]['id'] !== $second_id, 'Duplicate did not preserve independent references.' );

$bad = $input;
$bad['name'] = 'Must not persist';
$bad['tracks'][0]['external_url'] = 'javascript:alert(1)';
$rejected = $writer->save( $id, $bad );
rpci_playlist_assert( is_wp_error( $rejected ) && 'djroxyplayer_invalid_playlist' === $rejected->get_error_code(), 'Invalid URL accepted.' );
rpci_playlist_assert( $repo->find( $id )['name'] === $input['name'], 'Failed validation modified playlist.' );
$bad = $input;
$bad['tracks'][0]['id'] = $copied[0]['id'];
$rejected = $writer->save( $id, $bad );
rpci_playlist_assert( is_wp_error( $rejected ) && 'djroxyplayer_invalid_playlist' === $rejected->get_error_code(), 'Foreign track ID accepted.' );
$bad = $input;
$bad['tracks'][1]['attachment_id'] = $image;
$rejected = $writer->save( $id, $bad );
rpci_playlist_assert( is_wp_error( $rejected ) && 'djroxyplayer_invalid_playlist' === $rejected->get_error_code(), 'Image accepted as audio.' );
rpci_playlist_assert( count( $repo->tracks( $id ) ) === 2, 'Validation failure changed tracks.' );

$input['tracks'] = array( $edited[0] );
rpci_playlist_assert( $writer->save( $id, $input ) === $id && count( $repo->tracks( $id ) ) === 1, 'Remove track failed.' );
rpci_playlist_assert( get_post_type( $audio ) === 'attachment' && get_post_type( $image ) === 'attachment', 'Media deleted with track.' );
rpci_playlist_assert( $writer->delete( $id ) === true && $repo->find( $id ) === null && count( $repo->tracks( $id ) ) === 0, 'Delete did not remove owned rows.' );
rpci_playlist_assert( count( $repo->tracks( $duplicate ) ) === 2, 'Delete affected duplicate.' );
rpci_playlist_assert( $writer->delete( $duplicate ) === true, 'Duplicate cleanup failed.' );
rpci_playlist_assert( get_post_type( $audio ) === 'attachment' && get_post_type( $image ) === 'attachment', 'Media deleted with playlist.' );

WP_CLI::success( 'RP-02 mixed source create/edit/reorder/duplicate/rollback/delete and attachment preservation.' );
