<?php
/**
 * Approved playlist overview/editor adapted to the native WordPress admin.
 *
 * @package RoxyPlayer
 */

namespace RoxyPlayer;

defined( 'ABSPATH' ) || exit;
?>
<div class="wrap roxyplayer-root roxyplayer-admin">
	<div class="roxyplayer-brandline"><img src="<?php echo esc_url( $brand ); ?>" alt="" width="38" height="38"><strong>RoxyPlayer</strong></div>
	<nav class="roxyplayer-tabs" aria-label="<?php esc_attr_e( 'RoxyPlayer navigation', 'roxyplayer-lite' ); ?>">
		<a href="<?php echo esc_url( $base ); ?>" aria-current="page"><?php esc_html_e( 'Playlists', 'roxyplayer-lite' ); ?></a>
		<a href="<?php echo esc_url( admin_url( 'admin.php?page=roxyplayer-settings' ) ); ?>"><?php esc_html_e( 'Settings', 'roxyplayer-lite' ); ?></a>
	</nav>
	<div class="roxyplayer-notice" data-roxyplayer-notice role="status"<?php echo $saved ? '' : ' hidden'; ?>>
		<?php if ( $saved ) : ?>
			<?php esc_html_e( 'Playlist saved.', 'roxyplayer-lite' ); ?>
		<?php endif; ?>
	</div>
	<?php if ( ! $is_editor ) : ?>
		<div class="roxyplayer-page-head">
			<div><h1><?php esc_html_e( 'Playlists', 'roxyplayer-lite' ); ?></h1><p><?php esc_html_e( 'Create and manage playlists for your RoxyPlayer blocks.', 'roxyplayer-lite' ); ?></p></div>
			<a class="button button-primary" href="<?php echo esc_url( $create ); ?>"><span class="dashicons dashicons-plus-alt2" aria-hidden="true"></span><?php esc_html_e( 'Add Playlist', 'roxyplayer-lite' ); ?></a>
		</div>
		<section class="roxyplayer-panel" aria-label="<?php esc_attr_e( 'Playlist list', 'roxyplayer-lite' ); ?>">
			<div class="roxyplayer-list-toolbar">
				<span><?php /* translators: %d: count of playlists shown. */ echo esc_html( sprintf( _n( '%d playlist shown', '%d playlists shown', count( $result ), 'roxyplayer-lite' ), count( $result ) ) ); ?></span>
				<form method="get" class="roxyplayer-search">
					<input type="hidden" name="page" value="roxyplayer">
					<input type="search" name="s" value="<?php echo esc_attr( $search ); ?>" placeholder="<?php esc_attr_e( 'Search playlists…', 'roxyplayer-lite' ); ?>" aria-label="<?php esc_attr_e( 'Search playlists', 'roxyplayer-lite' ); ?>">
					<button class="button"><?php esc_html_e( 'Search', 'roxyplayer-lite' ); ?></button>
				</form>
			</div>
			<?php if ( $result ) : ?>
				<table class="roxyplayer-playlists-table" role="table" aria-label="<?php esc_attr_e( 'Playlists', 'roxyplayer-lite' ); ?>">
					<thead role="rowgroup"><tr role="row"><th scope="col" role="columnheader"><?php esc_html_e( 'Playlist', 'roxyplayer-lite' ); ?></th><th scope="col" role="columnheader"><?php esc_html_e( 'Tracks', 'roxyplayer-lite' ); ?></th><th scope="col" role="columnheader"><?php esc_html_e( 'Duration', 'roxyplayer-lite' ); ?></th><th scope="col" role="columnheader"><?php esc_html_e( 'Actions', 'roxyplayer-lite' ); ?></th></tr></thead>
					<tbody role="rowgroup">
					<?php foreach ( $result as $roxyplayer_playlist ) : ?>
						<?php $roxyplayer_edit = add_query_arg( 'id', (int) $roxyplayer_playlist['id'], add_query_arg( 'view', 'edit', $base ) ); ?>
						<tr role="row">
							<td role="cell"><div class="roxyplayer-namecell"><img class="roxyplayer-list-cover" src="<?php echo esc_url( $roxyplayer_playlist['cover'] ? $roxyplayer_playlist['cover'] : $brand ); ?>" alt="" width="52" height="52"><div class="roxyplayer-names"><a class="roxyplayer-playlist-link" href="<?php echo esc_url( $roxyplayer_edit ); ?>"><?php echo esc_html( $roxyplayer_playlist['name'] ); ?></a>
									<?php if ( '' !== $roxyplayer_playlist['description'] ) : ?>
										<div class="roxyplayer-description" title="<?php echo esc_attr( $roxyplayer_playlist['description'] ); ?>"><?php echo esc_html( $roxyplayer_playlist['description'] ); ?></div>
									<?php endif; ?>
								</div></div></td>
							<td role="cell" class="roxyplayer-num" data-roxyplayer-label="<?php esc_attr_e( 'Tracks', 'roxyplayer-lite' ); ?>"><?php echo esc_html( $roxyplayer_playlist['summary']['track_count'] ); ?></td>
							<td role="cell" class="roxyplayer-num" data-roxyplayer-label="<?php esc_attr_e( 'Duration', 'roxyplayer-lite' ); ?>"><?php echo esc_html( Playlist_Admin::duration( $roxyplayer_playlist['summary'] ) ); ?></td>
							<td role="cell"><div class="roxyplayer-list-actions">
								<a href="<?php echo esc_url( $roxyplayer_edit ); ?>"><span class="dashicons dashicons-edit" aria-hidden="true"></span><?php esc_html_e( 'Edit', 'roxyplayer-lite' ); ?></a>
								<button type="button" class="roxyplayer-link" data-roxyplayer-action="duplicate" data-roxyplayer-id="<?php echo esc_attr( $roxyplayer_playlist['id'] ); ?>"><span class="dashicons dashicons-admin-page" aria-hidden="true"></span><?php esc_html_e( 'Duplicate', 'roxyplayer-lite' ); ?></button>
								<button type="button" class="roxyplayer-link roxyplayer-danger" data-roxyplayer-action="delete" data-roxyplayer-id="<?php echo esc_attr( $roxyplayer_playlist['id'] ); ?>" data-roxyplayer-name="<?php echo esc_attr( $roxyplayer_playlist['name'] ); ?>"><span class="dashicons dashicons-trash" aria-hidden="true"></span><?php esc_html_e( 'Delete', 'roxyplayer-lite' ); ?></button>
							</div></td>
						</tr>
					<?php endforeach; ?>
					</tbody>
				</table>
			<?php else : ?>
				<div class="roxyplayer-list-empty"><span class="dashicons dashicons-playlist-audio" aria-hidden="true"></span><h3><?php echo '' === $search ? esc_html__( 'No playlists yet', 'roxyplayer-lite' ) : esc_html__( 'No matching playlists', 'roxyplayer-lite' ); ?></h3><p><?php esc_html_e( 'Create your first playlist using the Media Library or a direct audio URL.', 'roxyplayer-lite' ); ?></p><a class="button" href="<?php echo esc_url( $create ); ?>"><?php esc_html_e( 'Add Playlist', 'roxyplayer-lite' ); ?></a></div>
			<?php endif; ?>
			<div class="roxyplayer-list-footer">
				<div>
					<?php if ( $page > 1 ) : ?>
						<a href="<?php echo esc_url( add_query_arg( 'paged', $page - 1, add_query_arg( 's', $search, $base ) ) ); ?>"><?php esc_html_e( 'Previous', 'roxyplayer-lite' ); ?></a> &nbsp;
					<?php endif; ?>
					<?php /* translators: %d: page number. */ echo esc_html( sprintf( __( 'Page %d', 'roxyplayer-lite' ), $page ) ); ?>
					<?php if ( Playlist_Repository::PAGE_SIZE === count( $result ) ) : ?>
						&nbsp; <a href="<?php echo esc_url( add_query_arg( 'paged', $page + 1, add_query_arg( 's', $search, $base ) ) ); ?>"><?php esc_html_e( 'Next', 'roxyplayer-lite' ); ?></a>
					<?php endif; ?>
				</div>
				<span><?php esc_html_e( 'Media Library files and online audio sources are not duplicated.', 'roxyplayer-lite' ); ?></span>
			</div>
		</section>
		<dialog class="roxyplayer-dialog roxyplayer-delete-dialog" data-roxyplayer-delete aria-labelledby="roxyplayer-delete-title">
			<div class="roxyplayer-dialog-body"><h2 id="roxyplayer-delete-title"><?php esc_html_e( 'Delete playlist?', 'roxyplayer-lite' ); ?></h2><p data-roxyplayer-delete-message></p><p><?php esc_html_e( 'Audio files and artwork in the Media Library will not be deleted.', 'roxyplayer-lite' ); ?></p></div>
			<form method="dialog" class="roxyplayer-dialog-footer"><button class="button" value="cancel" autofocus><?php esc_html_e( 'Cancel', 'roxyplayer-lite' ); ?></button><button class="button roxyplayer-delete-confirm" value="delete"><?php esc_html_e( 'Delete Playlist', 'roxyplayer-lite' ); ?></button></form>
		</dialog>
	<?php else : ?>
		<div class="roxyplayer-breadcrumb"><a href="<?php echo esc_url( $base ); ?>"><?php esc_html_e( 'Playlists', 'roxyplayer-lite' ); ?></a> › <?php echo $id ? esc_html__( 'Edit Playlist', 'roxyplayer-lite' ) : esc_html__( 'Create Playlist', 'roxyplayer-lite' ); ?></div>
		<form data-roxyplayer-editor>
			<div class="roxyplayer-page-head"><div><h1><?php echo $id ? esc_html__( 'Edit Playlist', 'roxyplayer-lite' ) : esc_html__( 'Create Playlist', 'roxyplayer-lite' ); ?></h1><p><?php esc_html_e( 'Choose your audio and arrange it in playback order.', 'roxyplayer-lite' ); ?></p></div><div class="roxyplayer-save-group"><span class="roxyplayer-state" data-roxyplayer-state><?php echo $id ? esc_html__( 'Saved', 'roxyplayer-lite' ) : esc_html__( 'Unsaved changes', 'roxyplayer-lite' ); ?></span><button class="button button-primary" type="submit"><?php esc_html_e( 'Save Playlist', 'roxyplayer-lite' ); ?></button></div></div>
			<section class="roxyplayer-panel"><div class="roxyplayer-panel-head"><h2><?php esc_html_e( 'Playlist details', 'roxyplayer-lite' ); ?></h2></div>
				<div class="roxyplayer-details">
					<div class="roxyplayer-cover-area">
						<div class="roxyplayer-cover-preview" data-roxyplayer-cover></div>
						<button class="button" type="button" data-roxyplayer-action="cover"><?php esc_html_e( 'Select cover', 'roxyplayer-lite' ); ?></button>
						<button class="roxyplayer-link" type="button" data-roxyplayer-action="remove-cover" hidden><?php esc_html_e( 'Remove cover', 'roxyplayer-lite' ); ?></button>
					</div>
					<div class="roxyplayer-fields">
						<label><?php esc_html_e( 'Playlist name', 'roxyplayer-lite' ); ?> <span class="roxyplayer-danger">*</span><input type="text" name="name" maxlength="180" required value="<?php echo esc_attr( $result['name'] ); ?>" placeholder="<?php esc_attr_e( 'Enter playlist name', 'roxyplayer-lite' ); ?>"></label>
						<label><?php esc_html_e( 'Description', 'roxyplayer-lite' ); ?> <span class="roxyplayer-optional"><?php esc_html_e( '(optional)', 'roxyplayer-lite' ); ?></span><textarea name="description" rows="3" maxlength="4000" placeholder="<?php esc_attr_e( 'Describe this playlist…', 'roxyplayer-lite' ); ?>"><?php echo esc_textarea( $result['description'] ); ?></textarea></label>
					</div>
				</div>
			</section>
			<section class="roxyplayer-panel">
				<div class="roxyplayer-panel-head"><div><h2><?php esc_html_e( 'Tracks', 'roxyplayer-lite' ); ?></h2><div class="roxyplayer-summary" data-roxyplayer-summary aria-live="polite"></div></div><div class="roxyplayer-source-actions"><button type="button" class="button" data-roxyplayer-action="media"><span class="dashicons dashicons-open-folder" aria-hidden="true"></span><?php esc_html_e( 'Media Library', 'roxyplayer-lite' ); ?></button><button type="button" class="button" data-roxyplayer-action="url"><span class="dashicons dashicons-admin-links" aria-hidden="true"></span><?php esc_html_e( 'From URL', 'roxyplayer-lite' ); ?></button></div></div>
				<div class="roxyplayer-edit-note"><?php esc_html_e( 'Click the vinyl, track name or artist to edit. Artwork stays inside the record. Changes apply only to this playlist.', 'roxyplayer-lite' ); ?></div>
				<div class="roxyplayer-tablewrap"><table class="roxyplayer-tracks-table" role="table" aria-label="<?php esc_attr_e( 'Tracks', 'roxyplayer-lite' ); ?>"><thead role="rowgroup"><tr role="row"><th scope="col" role="columnheader"><span class="screen-reader-text"><?php esc_html_e( 'Reorder', 'roxyplayer-lite' ); ?></span></th><th scope="col" role="columnheader">#</th><th scope="col" role="columnheader"><?php esc_html_e( 'Track / Artist', 'roxyplayer-lite' ); ?></th><th scope="col" role="columnheader"><?php esc_html_e( 'Duration', 'roxyplayer-lite' ); ?></th><th scope="col" role="columnheader"><?php esc_html_e( 'Actions', 'roxyplayer-lite' ); ?></th></tr></thead><tbody role="rowgroup" data-roxyplayer-tracks></tbody></table>
				<div class="roxyplayer-list-empty" data-roxyplayer-empty><span class="dashicons dashicons-format-audio" aria-hidden="true"></span><h3><?php esc_html_e( 'No tracks yet', 'roxyplayer-lite' ); ?></h3><?php esc_html_e( 'Add audio from the Media Library or a direct audio URL.', 'roxyplayer-lite' ); ?></div></div>
				<div class="roxyplayer-track-footer"><span><?php esc_html_e( 'Drag tracks to reorder, or use the up and down arrows.', 'roxyplayer-lite' ); ?></span><div class="roxyplayer-source-actions"><button type="button" class="button" data-roxyplayer-action="media"><?php esc_html_e( 'Media Library', 'roxyplayer-lite' ); ?></button><button type="button" class="button" data-roxyplayer-action="url"><?php esc_html_e( 'From URL', 'roxyplayer-lite' ); ?></button></div></div>
			</section>
			<div class="roxyplayer-bottomline"><p><?php esc_html_e( 'Removing a track does not delete its original audio file. Online audio stays at its source.', 'roxyplayer-lite' ); ?></p><button class="button button-primary" type="submit"><?php esc_html_e( 'Save Playlist', 'roxyplayer-lite' ); ?></button></div>
		</form>
		<dialog class="roxyplayer-dialog roxyplayer-url-dialog" data-roxyplayer-url-dialog aria-labelledby="roxyplayer-url-title">
			<form data-roxyplayer-url-form>
				<div class="roxyplayer-dialog-body"><h2 id="roxyplayer-url-title"><?php esc_html_e( 'Add audio from URL', 'roxyplayer-lite' ); ?></h2>
					<div class="roxyplayer-fields"><label><?php esc_html_e( 'Audio URL', 'roxyplayer-lite' ); ?> <span class="roxyplayer-danger">*</span><input name="url" type="url" required maxlength="<?php echo esc_attr( (string) Contract::MAX_URL_LENGTH ); ?>" placeholder="https://example.com/music/track.mp3"></label><p><?php esc_html_e( 'Use a direct HTTP(S) audio file URL, not a streaming service page. HTTPS is recommended.', 'roxyplayer-lite' ); ?></p>
						<div class="roxyplayer-url-fields"><label><?php esc_html_e( 'Track name (optional)', 'roxyplayer-lite' ); ?><input type="text" name="title" maxlength="<?php echo esc_attr( (string) Contract::MAX_METADATA_LENGTH ); ?>" placeholder="<?php esc_attr_e( 'Auto-detect or enter title', 'roxyplayer-lite' ); ?>"></label><label><?php esc_html_e( 'Artist (optional)', 'roxyplayer-lite' ); ?><input type="text" name="artist" maxlength="<?php echo esc_attr( (string) Contract::MAX_METADATA_LENGTH ); ?>" placeholder="<?php esc_attr_e( 'Auto-detect or enter artist', 'roxyplayer-lite' ); ?>"></label></div>
						<p><?php esc_html_e( 'Audio remains on the original server. RoxyPlayer will try to read its duration and embedded MP3 metadata. Some hosts restrict metadata, waveform and scratch access; ordinary playback may still work.', 'roxyplayer-lite' ); ?></p><div data-roxyplayer-url-status role="status"></div>
					</div>
				</div>
				<div class="roxyplayer-dialog-footer"><button type="button" class="button" data-roxyplayer-action="test-url"><?php esc_html_e( 'Test URL', 'roxyplayer-lite' ); ?></button><button type="button" class="button" data-roxyplayer-action="cancel-url"><?php esc_html_e( 'Cancel', 'roxyplayer-lite' ); ?></button><button class="button button-primary" type="submit" data-roxyplayer-url-submit><?php esc_html_e( 'Add Track', 'roxyplayer-lite' ); ?></button></div>
			</form>
		</dialog>
	<?php endif; ?>
	<?php // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- JSON is hex-escaped for a non-executable script data element. ?>
	<script type="application/json" data-roxyplayer-config><?php echo wp_json_encode( $data, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT ); ?></script>
</div>
