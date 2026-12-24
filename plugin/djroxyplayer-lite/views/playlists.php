<?php
/**
 * Approved playlist overview/editor adapted to the native WordPress admin.
 *
 * @package DJRoxyPlayer
 */

namespace DJRoxyPlayer;

defined( 'ABSPATH' ) || exit;
?>
<div class="wrap djroxyplayer-root djroxyplayer-admin">
	<div class="djroxyplayer-brandline"><img src="<?php echo esc_url( $brand ); ?>" alt="" width="38" height="38"><strong>DJRoxy Player</strong></div>
	<nav class="djroxyplayer-tabs" aria-label="<?php esc_attr_e( 'DJRoxy Player navigation', 'djroxyplayer-lite' ); ?>">
		<a href="<?php echo esc_url( $base ); ?>" aria-current="page"><?php esc_html_e( 'Playlists', 'djroxyplayer-lite' ); ?></a>
		<a href="<?php echo esc_url( admin_url( 'admin.php?page=djroxyplayer-settings' ) ); ?>"><?php esc_html_e( 'Settings', 'djroxyplayer-lite' ); ?></a>
	</nav>
	<div class="djroxyplayer-notice" data-djroxyplayer-notice role="status"<?php echo $saved ? '' : ' hidden'; ?>>
		<?php if ( $saved ) : ?>
			<?php esc_html_e( 'Playlist saved.', 'djroxyplayer-lite' ); ?>
		<?php endif; ?>
	</div>
	<?php if ( ! $is_editor ) : ?>
		<div class="djroxyplayer-page-head">
			<div><h1><?php esc_html_e( 'Playlists', 'djroxyplayer-lite' ); ?></h1><p><?php esc_html_e( 'Create and manage playlists for your DJRoxy Player blocks.', 'djroxyplayer-lite' ); ?></p></div>
			<a class="button button-primary" href="<?php echo esc_url( $create ); ?>"><span class="dashicons dashicons-plus-alt2" aria-hidden="true"></span><?php esc_html_e( 'Add Playlist', 'djroxyplayer-lite' ); ?></a>
		</div>
		<section class="djroxyplayer-panel" aria-label="<?php esc_attr_e( 'Playlist list', 'djroxyplayer-lite' ); ?>">
			<div class="djroxyplayer-list-toolbar">
				<span><?php /* translators: %d: count of playlists shown. */ echo esc_html( sprintf( _n( '%d playlist shown', '%d playlists shown', count( $result ), 'djroxyplayer-lite' ), count( $result ) ) ); ?></span>
				<form method="get" class="djroxyplayer-search">
					<input type="hidden" name="page" value="djroxyplayer">
					<input type="search" name="s" value="<?php echo esc_attr( $search ); ?>" placeholder="<?php esc_attr_e( 'Search playlists…', 'djroxyplayer-lite' ); ?>" aria-label="<?php esc_attr_e( 'Search playlists', 'djroxyplayer-lite' ); ?>">
					<button class="button"><?php esc_html_e( 'Search', 'djroxyplayer-lite' ); ?></button>
				</form>
			</div>
			<?php if ( $result ) : ?>
				<table class="djroxyplayer-playlists-table" role="table" aria-label="<?php esc_attr_e( 'Playlists', 'djroxyplayer-lite' ); ?>">
					<thead role="rowgroup"><tr role="row"><th scope="col" role="columnheader"><?php esc_html_e( 'Playlist', 'djroxyplayer-lite' ); ?></th><th scope="col" role="columnheader"><?php esc_html_e( 'Tracks', 'djroxyplayer-lite' ); ?></th><th scope="col" role="columnheader"><?php esc_html_e( 'Duration', 'djroxyplayer-lite' ); ?></th><th scope="col" role="columnheader"><?php esc_html_e( 'Actions', 'djroxyplayer-lite' ); ?></th></tr></thead>
					<tbody role="rowgroup">
					<?php foreach ( $result as $djroxyplayer_playlist ) : ?>
						<?php $djroxyplayer_edit = add_query_arg( 'id', (int) $djroxyplayer_playlist['id'], add_query_arg( 'view', 'edit', $base ) ); ?>
						<tr role="row">
							<td role="cell"><div class="djroxyplayer-namecell"><img class="djroxyplayer-list-cover" src="<?php echo esc_url( $djroxyplayer_playlist['cover'] ? $djroxyplayer_playlist['cover'] : $brand ); ?>" alt="" width="52" height="52"><div class="djroxyplayer-names"><a class="djroxyplayer-playlist-link" href="<?php echo esc_url( $djroxyplayer_edit ); ?>"><?php echo esc_html( $djroxyplayer_playlist['name'] ); ?></a>
									<?php if ( '' !== $djroxyplayer_playlist['description'] ) : ?>
										<div class="djroxyplayer-description" title="<?php echo esc_attr( $djroxyplayer_playlist['description'] ); ?>"><?php echo esc_html( $djroxyplayer_playlist['description'] ); ?></div>
									<?php endif; ?>
								</div></div></td>
							<td role="cell" class="djroxyplayer-num" data-djroxyplayer-label="<?php esc_attr_e( 'Tracks', 'djroxyplayer-lite' ); ?>"><?php echo esc_html( $djroxyplayer_playlist['summary']['track_count'] ); ?></td>
							<td role="cell" class="djroxyplayer-num" data-djroxyplayer-label="<?php esc_attr_e( 'Duration', 'djroxyplayer-lite' ); ?>"><?php echo esc_html( Playlist_Admin::duration( $djroxyplayer_playlist['summary'] ) ); ?></td>
							<td role="cell"><div class="djroxyplayer-list-actions">
								<a href="<?php echo esc_url( $djroxyplayer_edit ); ?>"><span class="dashicons dashicons-edit" aria-hidden="true"></span><?php esc_html_e( 'Edit', 'djroxyplayer-lite' ); ?></a>
								<button type="button" class="djroxyplayer-link" data-djroxyplayer-action="duplicate" data-djroxyplayer-id="<?php echo esc_attr( $djroxyplayer_playlist['id'] ); ?>"><span class="dashicons dashicons-admin-page" aria-hidden="true"></span><?php esc_html_e( 'Duplicate', 'djroxyplayer-lite' ); ?></button>
								<button type="button" class="djroxyplayer-link djroxyplayer-danger" data-djroxyplayer-action="delete" data-djroxyplayer-id="<?php echo esc_attr( $djroxyplayer_playlist['id'] ); ?>" data-djroxyplayer-name="<?php echo esc_attr( $djroxyplayer_playlist['name'] ); ?>"><span class="dashicons dashicons-trash" aria-hidden="true"></span><?php esc_html_e( 'Delete', 'djroxyplayer-lite' ); ?></button>
							</div></td>
						</tr>
					<?php endforeach; ?>
					</tbody>
				</table>
			<?php else : ?>
				<div class="djroxyplayer-list-empty"><span class="dashicons dashicons-playlist-audio" aria-hidden="true"></span><h3><?php echo '' === $search ? esc_html__( 'No playlists yet', 'djroxyplayer-lite' ) : esc_html__( 'No matching playlists', 'djroxyplayer-lite' ); ?></h3><p><?php esc_html_e( 'Create your first playlist using the Media Library or a direct audio URL.', 'djroxyplayer-lite' ); ?></p><a class="button" href="<?php echo esc_url( $create ); ?>"><?php esc_html_e( 'Add Playlist', 'djroxyplayer-lite' ); ?></a></div>
			<?php endif; ?>
			<div class="djroxyplayer-list-footer">
				<div>
					<?php if ( $page > 1 ) : ?>
						<a href="<?php echo esc_url( add_query_arg( 'paged', $page - 1, add_query_arg( 's', $search, $base ) ) ); ?>"><?php esc_html_e( 'Previous', 'djroxyplayer-lite' ); ?></a> &nbsp;
					<?php endif; ?>
					<?php /* translators: %d: page number. */ echo esc_html( sprintf( __( 'Page %d', 'djroxyplayer-lite' ), $page ) ); ?>
					<?php if ( Playlist_Repository::PAGE_SIZE === count( $result ) ) : ?>
						&nbsp; <a href="<?php echo esc_url( add_query_arg( 'paged', $page + 1, add_query_arg( 's', $search, $base ) ) ); ?>"><?php esc_html_e( 'Next', 'djroxyplayer-lite' ); ?></a>
					<?php endif; ?>
				</div>
				<span><?php esc_html_e( 'Media Library files and online audio sources are not duplicated.', 'djroxyplayer-lite' ); ?></span>
			</div>
		</section>
		<dialog class="djroxyplayer-dialog djroxyplayer-delete-dialog" data-djroxyplayer-delete aria-labelledby="djroxyplayer-delete-title">
			<div class="djroxyplayer-dialog-body"><h2 id="djroxyplayer-delete-title"><?php esc_html_e( 'Delete playlist?', 'djroxyplayer-lite' ); ?></h2><p data-djroxyplayer-delete-message></p><p><?php esc_html_e( 'Audio files and artwork in the Media Library will not be deleted.', 'djroxyplayer-lite' ); ?></p></div>
			<form method="dialog" class="djroxyplayer-dialog-footer"><button class="button" value="cancel" autofocus><?php esc_html_e( 'Cancel', 'djroxyplayer-lite' ); ?></button><button class="button djroxyplayer-delete-confirm" value="delete"><?php esc_html_e( 'Delete Playlist', 'djroxyplayer-lite' ); ?></button></form>
		</dialog>
	<?php else : ?>
		<div class="djroxyplayer-breadcrumb"><a href="<?php echo esc_url( $base ); ?>"><?php esc_html_e( 'Playlists', 'djroxyplayer-lite' ); ?></a> › <?php echo $id ? esc_html__( 'Edit Playlist', 'djroxyplayer-lite' ) : esc_html__( 'Create Playlist', 'djroxyplayer-lite' ); ?></div>
		<form data-djroxyplayer-editor>
			<div class="djroxyplayer-page-head"><div><h1><?php echo $id ? esc_html__( 'Edit Playlist', 'djroxyplayer-lite' ) : esc_html__( 'Create Playlist', 'djroxyplayer-lite' ); ?></h1><p><?php esc_html_e( 'Choose your audio and arrange it in playback order.', 'djroxyplayer-lite' ); ?></p></div><div class="djroxyplayer-save-group"><span class="djroxyplayer-state" data-djroxyplayer-state><?php echo $id ? esc_html__( 'Saved', 'djroxyplayer-lite' ) : esc_html__( 'Unsaved changes', 'djroxyplayer-lite' ); ?></span><button class="button button-primary" type="submit"><?php esc_html_e( 'Save Playlist', 'djroxyplayer-lite' ); ?></button></div></div>
			<section class="djroxyplayer-panel"><div class="djroxyplayer-panel-head"><h2><?php esc_html_e( 'Playlist details', 'djroxyplayer-lite' ); ?></h2></div>
				<div class="djroxyplayer-details">
					<div class="djroxyplayer-cover-area">
						<div class="djroxyplayer-cover-preview" data-djroxyplayer-cover></div>
						<button class="button" type="button" data-djroxyplayer-action="cover"><?php esc_html_e( 'Select cover', 'djroxyplayer-lite' ); ?></button>
						<button class="djroxyplayer-link" type="button" data-djroxyplayer-action="remove-cover" hidden><?php esc_html_e( 'Remove cover', 'djroxyplayer-lite' ); ?></button>
					</div>
					<div class="djroxyplayer-fields">
						<label><?php esc_html_e( 'Playlist name', 'djroxyplayer-lite' ); ?> <span class="djroxyplayer-danger">*</span><input type="text" name="name" maxlength="180" required value="<?php echo esc_attr( $result['name'] ); ?>" placeholder="<?php esc_attr_e( 'Enter playlist name', 'djroxyplayer-lite' ); ?>"></label>
						<label><?php esc_html_e( 'Description', 'djroxyplayer-lite' ); ?> <span class="djroxyplayer-optional"><?php esc_html_e( '(optional)', 'djroxyplayer-lite' ); ?></span><textarea name="description" rows="3" maxlength="4000" placeholder="<?php esc_attr_e( 'Describe this playlist…', 'djroxyplayer-lite' ); ?>"><?php echo esc_textarea( $result['description'] ); ?></textarea></label>
					</div>
				</div>
			</section>
			<section class="djroxyplayer-panel">
				<div class="djroxyplayer-panel-head"><div><h2><?php esc_html_e( 'Tracks', 'djroxyplayer-lite' ); ?></h2><div class="djroxyplayer-summary" data-djroxyplayer-summary aria-live="polite"></div></div><div class="djroxyplayer-source-actions"><button type="button" class="button" data-djroxyplayer-action="media"><span class="dashicons dashicons-open-folder" aria-hidden="true"></span><?php esc_html_e( 'Media Library', 'djroxyplayer-lite' ); ?></button><button type="button" class="button" data-djroxyplayer-action="url"><span class="dashicons dashicons-admin-links" aria-hidden="true"></span><?php esc_html_e( 'From URL', 'djroxyplayer-lite' ); ?></button></div></div>
				<div class="djroxyplayer-edit-note"><?php esc_html_e( 'Click the vinyl, track name or artist to edit. Artwork stays inside the record. Changes apply only to this playlist.', 'djroxyplayer-lite' ); ?></div>
				<div class="djroxyplayer-tablewrap"><table class="djroxyplayer-tracks-table" role="table" aria-label="<?php esc_attr_e( 'Tracks', 'djroxyplayer-lite' ); ?>"><thead role="rowgroup"><tr role="row"><th scope="col" role="columnheader"><span class="screen-reader-text"><?php esc_html_e( 'Reorder', 'djroxyplayer-lite' ); ?></span></th><th scope="col" role="columnheader">#</th><th scope="col" role="columnheader"><?php esc_html_e( 'Track / Artist', 'djroxyplayer-lite' ); ?></th><th scope="col" role="columnheader"><?php esc_html_e( 'Duration', 'djroxyplayer-lite' ); ?></th><th scope="col" role="columnheader"><?php esc_html_e( 'Actions', 'djroxyplayer-lite' ); ?></th></tr></thead><tbody role="rowgroup" data-djroxyplayer-tracks></tbody></table>
				<div class="djroxyplayer-list-empty" data-djroxyplayer-empty><span class="dashicons dashicons-format-audio" aria-hidden="true"></span><h3><?php esc_html_e( 'No tracks yet', 'djroxyplayer-lite' ); ?></h3><?php esc_html_e( 'Add audio from the Media Library or a direct audio URL.', 'djroxyplayer-lite' ); ?></div></div>
				<div class="djroxyplayer-track-footer"><span><?php esc_html_e( 'Drag tracks to reorder, or use the up and down arrows.', 'djroxyplayer-lite' ); ?></span><div class="djroxyplayer-source-actions"><button type="button" class="button" data-djroxyplayer-action="media"><?php esc_html_e( 'Media Library', 'djroxyplayer-lite' ); ?></button><button type="button" class="button" data-djroxyplayer-action="url"><?php esc_html_e( 'From URL', 'djroxyplayer-lite' ); ?></button></div></div>
			</section>
			<div class="djroxyplayer-bottomline"><p><?php esc_html_e( 'Removing a track does not delete its original audio file. Online audio stays at its source.', 'djroxyplayer-lite' ); ?></p><button class="button button-primary" type="submit"><?php esc_html_e( 'Save Playlist', 'djroxyplayer-lite' ); ?></button></div>
		</form>
		<dialog class="djroxyplayer-dialog djroxyplayer-url-dialog" data-djroxyplayer-url-dialog aria-labelledby="djroxyplayer-url-title">
			<form data-djroxyplayer-url-form>
				<div class="djroxyplayer-dialog-body"><h2 id="djroxyplayer-url-title"><?php esc_html_e( 'Add audio from URL', 'djroxyplayer-lite' ); ?></h2>
					<div class="djroxyplayer-fields"><label><?php esc_html_e( 'Audio URL', 'djroxyplayer-lite' ); ?> <span class="djroxyplayer-danger">*</span><input name="url" type="url" required maxlength="<?php echo esc_attr( (string) Contract::MAX_URL_LENGTH ); ?>" placeholder="https://example.com/music/track.mp3"></label><p><?php esc_html_e( 'Use a direct HTTP(S) audio file URL, not a streaming service page. HTTPS is recommended.', 'djroxyplayer-lite' ); ?></p>
						<div class="djroxyplayer-url-fields"><label><?php esc_html_e( 'Track name (optional)', 'djroxyplayer-lite' ); ?><input type="text" name="title" maxlength="<?php echo esc_attr( (string) Contract::MAX_METADATA_LENGTH ); ?>" placeholder="<?php esc_attr_e( 'Auto-detect or enter title', 'djroxyplayer-lite' ); ?>"></label><label><?php esc_html_e( 'Artist (optional)', 'djroxyplayer-lite' ); ?><input type="text" name="artist" maxlength="<?php echo esc_attr( (string) Contract::MAX_METADATA_LENGTH ); ?>" placeholder="<?php esc_attr_e( 'Auto-detect or enter artist', 'djroxyplayer-lite' ); ?>"></label></div>
						<p><?php esc_html_e( 'Audio remains on the original server. DJRoxy Player will try to read its duration and embedded MP3 metadata. Some hosts restrict metadata, waveform and scratch access; ordinary playback may still work.', 'djroxyplayer-lite' ); ?></p><div data-djroxyplayer-url-status role="status"></div>
					</div>
				</div>
				<div class="djroxyplayer-dialog-footer"><button type="button" class="button" data-djroxyplayer-action="test-url"><?php esc_html_e( 'Test URL', 'djroxyplayer-lite' ); ?></button><button type="button" class="button" data-djroxyplayer-action="cancel-url"><?php esc_html_e( 'Cancel', 'djroxyplayer-lite' ); ?></button><button class="button button-primary" type="submit" data-djroxyplayer-url-submit><?php esc_html_e( 'Add Track', 'djroxyplayer-lite' ); ?></button></div>
			</form>
		</dialog>
	<?php endif; ?>
	<?php // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- JSON is hex-escaped for a non-executable script data element. ?>
	<script type="application/json" data-djroxyplayer-config><?php echo wp_json_encode( $data, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT ); ?></script>
</div>
