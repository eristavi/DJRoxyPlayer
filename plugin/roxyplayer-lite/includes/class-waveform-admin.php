<?php
/**
 * Native administrative import screen, separate from the appearance studio.
 * @package RoxyPlayer
 */

namespace RoxyPlayer;

defined( 'ABSPATH' ) || exit;

final class Waveform_Admin {
	private const NONCE = 'roxyplayer_waveforms';

	public static function assets( string $hook, string $plugin_file ): void {
		add_action( 'load-' . $hook, static function () use ( $plugin_file ): void {
			add_action( 'admin_enqueue_scripts', static function () use ( $plugin_file ): void {
				Admin_Menu::enqueue_common_assets( $plugin_file );
				wp_enqueue_media();
				wp_enqueue_script( 'roxyplayer-waveforms-admin', plugins_url( 'assets/waveforms-admin.js', $plugin_file ), array( 'media-editor' ), Engine::VERSION, true );
			} );
		} );
	}

	private static function posted( string $key ): string {
		return isset( $_POST[ $key ] ) && is_string( $_POST[ $key ] ) ? wp_unslash( $_POST[ $key ] ) : '';
	}

	private static function import_json(): string|\WP_Error {
		$json = self::posted( 'waveform_json' );
		if ( strlen( $json ) > Waveforms::MAX_IMPORT_BYTES ) {
			return new \WP_Error( 'roxyplayer_waveform_size', __( 'The waveform JSON exceeds 8 KiB.', 'roxyplayer-lite' ) );
		}
		$file = $_FILES['waveform_file'] ?? null;
		if ( null !== $file && ( ! is_array( $file ) || ! isset( $file['error'] ) || ! is_int( $file['error'] ) ) ) {
			return new \WP_Error( 'roxyplayer_waveform_upload', __( 'Invalid waveform file.', 'roxyplayer-lite' ) );
		}
		if ( is_array( $file ) && UPLOAD_ERR_NO_FILE !== $file['error'] ) {
			if ( '' !== trim( $json ) || UPLOAD_ERR_OK !== $file['error'] ||
				! is_string( $file['tmp_name'] ?? null ) || ! is_int( $file['size'] ?? null ) ||
				$file['size'] < 1 || $file['size'] > Waveforms::MAX_IMPORT_BYTES || ! is_uploaded_file( $file['tmp_name'] ) ) {
				return new \WP_Error( 'roxyplayer_waveform_upload', __( 'Select one JSON file up to 8 KiB, or paste JSON instead.', 'roxyplayer-lite' ) );
			}
			$json = file_get_contents( $file['tmp_name'], false, null, 0, Waveforms::MAX_IMPORT_BYTES + 1 );
			if ( false === $json || strlen( $json ) > Waveforms::MAX_IMPORT_BYTES ) {
				return new \WP_Error( 'roxyplayer_waveform_upload', __( 'The waveform file could not be read safely.', 'roxyplayer-lite' ) );
			}
		}
		return $json;
	}

	public static function render(): void {
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_die( esc_html__( 'You cannot manage waveforms.', 'roxyplayer-lite' ), '', array( 'response' => 403 ) );
		}
		$kind = 'media';
		$id = 0;
		$url = '';
		$result = null;
		$record = null;
		if ( 'POST' === ( $_SERVER['REQUEST_METHOD'] ?? '' ) ) {
			check_admin_referer( self::NONCE );
			$kind = self::posted( 'waveform_source' );
			$action = self::posted( 'waveform_action' );
			$id = Playlist_Writer::id( self::posted( 'attachment_id' ) ) ?? 0;
			$raw_url = Playlist_Writer::url( self::posted( 'audio_url' ) );
			$url = is_wp_error( $raw_url ) ? '' : $raw_url;
			if ( ! in_array( $kind, array( 'media', 'url' ), true ) ||
				! in_array( $action, array( 'inspect', 'import', 'remove' ), true ) ||
				( 'media' === $kind && ! Waveforms::can_edit_attachment( $id ) ) ||
				( 'url' === $kind && '' === $url ) ) {
				$result = new \WP_Error( 'roxyplayer_waveform_source', __( 'Select an editable audio attachment or enter a valid direct audio URL.', 'roxyplayer-lite' ) );
			} elseif ( 'import' === $action ) {
				$json = self::import_json();
				$data = is_wp_error( $json ) ? $json : Waveforms::parse_import( $json );
				$result = is_wp_error( $data ) ? $data : ( 'media' === $kind ? Waveforms::save_attachment( $id, $data ) : Waveforms::save_external( $url, $data ) );
				if ( true === $result ) {
					$result = __( 'Waveform saved. It will be reused by players referencing this source.', 'roxyplayer-lite' );
				}
			} elseif ( 'remove' === $action ) {
				$result = 'media' === $kind ? Waveforms::remove_attachment( $id ) : Waveforms::remove_external( $url );
				if ( true === $result ) {
					$result = __( 'Saved waveform removed. Audio files and playback are unchanged.', 'roxyplayer-lite' );
				}
			}
			if ( 'media' === $kind && Waveforms::can_edit_attachment( $id ) ) {
				$record = Waveforms::attachment_record( $id, true );
			} elseif ( 'url' === $kind && '' !== $url ) {
				$record = Waveforms::external_record( $url );
			}
		}
		?>
		<div class="wrap roxyplayer-admin" data-roxyplayer-waveform-admin>
			<h1><?php esc_html_e( 'Waveforms', 'roxyplayer-lite' ); ?></h1>
			<p><?php esc_html_e( 'Import a precomputed waveform once for a recording. All RoxyPlayer blocks can reuse it without decoding the entire file.', 'roxyplayer-lite' ); ?></p>
			<?php if ( is_wp_error( $result ) || is_string( $result ) ) : ?>
				<div class="notice <?php echo is_wp_error( $result ) ? 'notice-error' : 'notice-success'; ?> inline"><p><?php echo esc_html( is_wp_error( $result ) ? $result->get_error_message() : $result ); ?></p></div>
			<?php endif; ?>
			<?php if ( 'POST' === ( $_SERVER['REQUEST_METHOD'] ?? '' ) ) : ?>
				<p><strong><?php esc_html_e( 'Saved waveform:', 'roxyplayer-lite' ); ?></strong>
					<?php if ( $record ) : ?>
						<?php echo esc_html( sprintf( __( 'Available — %1$s seconds, %2$d peaks.', 'roxyplayer-lite' ), number_format_i18n( $record['duration'], 2 ), Waveforms::POINTS ) ); ?>
						<?php if ( $record['expires'] ) : ?>
							<?php echo esc_html( sprintf( __( 'Expires %s.', 'roxyplayer-lite' ), wp_date( get_option( 'date_format' ) . ' ' . get_option( 'time_format' ), $record['expires'] ) ) ); ?>
						<?php endif; ?>
					<?php else : ?>
						<?php esc_html_e( 'No valid saved waveform for the selected source.', 'roxyplayer-lite' ); ?>
					<?php endif; ?>
				</p>
			<?php endif; ?>
			<form method="post" enctype="multipart/form-data">
				<?php wp_nonce_field( self::NONCE ); ?>
				<table class="form-table" role="presentation">
					<tr><th scope="row"><label for="roxy-waveform-source"><?php esc_html_e( 'Audio source', 'roxyplayer-lite' ); ?></label></th>
						<td><select id="roxy-waveform-source" name="waveform_source">
							<option value="media" <?php selected( $kind, 'media' ); ?>><?php esc_html_e( 'Media Library', 'roxyplayer-lite' ); ?></option>
							<option value="url" <?php selected( $kind, 'url' ); ?>><?php esc_html_e( 'Direct URL', 'roxyplayer-lite' ); ?></option>
						</select></td></tr>
					<tr data-roxyplayer-media-row><th scope="row"><label for="roxy-waveform-id"><?php esc_html_e( 'Audio attachment', 'roxyplayer-lite' ); ?></label></th>
						<td><input id="roxy-waveform-id" name="attachment_id" type="number" min="1" step="1" class="small-text" value="<?php echo esc_attr( $id ?: '' ); ?>">
							<button type="button" class="button" data-roxyplayer-pick-audio data-title="<?php esc_attr_e( 'Select one audio recording', 'roxyplayer-lite' ); ?>" data-button="<?php esc_attr_e( 'Use this audio', 'roxyplayer-lite' ); ?>"><?php esc_html_e( 'Select audio', 'roxyplayer-lite' ); ?></button>
							<p data-roxyplayer-picked-title><?php echo esc_html( $id && Waveforms::can_edit_attachment( $id ) ? get_the_title( $id ) : '' ); ?></p>
							<p class="description"><?php esc_html_e( 'Select an existing Media Library audio file or enter its attachment ID. Local replacement or media metadata changes invalidate its saved waveform.', 'roxyplayer-lite' ); ?></p></td></tr>
					<tr data-roxyplayer-url-row><th scope="row"><label for="roxy-waveform-url"><?php esc_html_e( 'Direct audio URL', 'roxyplayer-lite' ); ?></label></th>
						<td><input id="roxy-waveform-url" name="audio_url" type="url" class="large-text" maxlength="4096" value="<?php echo esc_attr( $url ); ?>">
							<p class="description"><?php esc_html_e( 'Use the exact versioned URL used by the player. External records expire after seven days; remove or reimport after a source change. No remote file is downloaded by the server. Peak data can be shared by published embeds using this URL.', 'roxyplayer-lite' ); ?></p></td></tr>
					<tr><th scope="row"><label for="roxy-waveform-file"><?php esc_html_e( 'Waveform JSON file', 'roxyplayer-lite' ); ?></label></th>
						<td><input id="roxy-waveform-file" name="waveform_file" type="file" accept=".json,application/json">
							<p class="description"><?php esc_html_e( 'Import only a precomputed JSON waveform (maximum 8 KiB). The file is not retained and is not added to the Media Library.', 'roxyplayer-lite' ); ?></p></td></tr>
					<tr><th scope="row"><label for="roxy-waveform-json"><?php esc_html_e( 'Or paste JSON', 'roxyplayer-lite' ); ?></label></th>
						<td><textarea id="roxy-waveform-json" name="waveform_json" rows="7" class="large-text code" maxlength="<?php echo esc_attr( Waveforms::MAX_IMPORT_BYTES ); ?>"></textarea>
							<p class="description"><?php esc_html_e( 'Required format: version = 1, duration in seconds, peaks = exactly 180 real normalized values from 0 to 1. Optional algorithm: normalized-peak-180-v1. Select the corresponding recording. Imported peak accuracy depends on the generating tool.', 'roxyplayer-lite' ); ?></p></td></tr>
				</table>
				<p class="submit">
					<button type="submit" class="button button-primary" name="waveform_action" value="import"><?php esc_html_e( 'Import waveform', 'roxyplayer-lite' ); ?></button>
					<button type="submit" class="button" name="waveform_action" value="inspect" formnovalidate><?php esc_html_e( 'Check saved waveform', 'roxyplayer-lite' ); ?></button>
					<button type="submit" class="button" name="waveform_action" value="remove" formnovalidate data-roxyplayer-remove-waveform data-confirm="<?php esc_attr_e( 'Remove the saved waveform for this recording? The audio file will not be deleted.', 'roxyplayer-lite' ); ?>"><?php esc_html_e( 'Remove waveform', 'roxyplayer-lite' ); ?></button>
				</p>
			</form>
			<p><?php esc_html_e( 'Native audio playback does not depend on saved waveform data. Automatic incremental waveform generation is not included in this development version.', 'roxyplayer-lite' ); ?></p>
		</div>
		<?php
	}
}
