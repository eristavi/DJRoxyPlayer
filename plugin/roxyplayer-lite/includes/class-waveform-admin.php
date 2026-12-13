<?php
/**
 * Native administrative import screen, separate from the appearance studio.
 *
 * @package RoxyPlayer
 */

namespace RoxyPlayer;

defined( 'ABSPATH' ) || exit;

/** Own the authorized waveform management screen and browser generation requests. */
final class Waveform_Admin {
	private const NONCE = 'roxyplayer_waveforms';

	/**
	 * Register the waveform management actions.
	 *
	 * @return void
	 */
	public static function register(): void {
		add_action( 'wp_ajax_roxyplayer_waveform_prepare', array( self::class, 'prepare_generation' ) );
		add_action( 'wp_ajax_roxyplayer_waveform_save_generated', array( self::class, 'save_generated' ) );
	}

	/** Only exact HTTP method tokens are accepted; never normalize an invalid one. */
	private static function request_method(): string {
		// phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- Exact GET/POST allowlist below; cleaning an invalid method could make it valid.
		$method = isset( $_SERVER['REQUEST_METHOD'] ) && is_string( $_SERVER['REQUEST_METHOD'] ) ? wp_unslash( $_SERVER['REQUEST_METHOD'] ) : '';
		return in_array( $method, array( 'GET', 'POST' ), true ) ? $method : '';
	}

	/**
	 * Authorize a browser waveform preparation request.
	 *
	 * @return void
	 */
	public static function prepare_generation(): void {
		self::generation_request( false );
	}

	/**
	 * Authorize a completed browser waveform submission.
	 *
	 * @return void
	 */
	public static function save_generated(): void {
		self::generation_request( true );
	}

	/**
	 * Keep all request reads after the same capability and AJAX nonce gate.
	 *
	 * @param bool $save Whether the request saves generated peaks instead of preparing a source.
	 * @return void
	 */
	private static function generation_request( bool $save ): void {
		if ( 'POST' !== self::request_method() || ! current_user_can( 'manage_options' ) || ! check_ajax_referer( self::NONCE, '_ajax_nonce', false ) ) {
			wp_send_json_error(
				array(
					'code'    => 'roxyplayer_authorization',
					'message' => __( 'Waveform generation is not authorized. Refresh this page.', 'roxyplayer-lite' ),
				),
				403
			);
		}
		// phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- Waveforms::generation_source requires an exact media/url value.
		$kind = isset( $_POST['waveform_source'] ) && is_string( $_POST['waveform_source'] ) ? wp_unslash( $_POST['waveform_source'] ) : '';
		// phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- Playlist_Writer::id below rejects malformed and overflowing IDs without coercion.
		$raw_id = isset( $_POST['attachment_id'] ) && is_string( $_POST['attachment_id'] ) ? wp_unslash( $_POST['attachment_id'] ) : '';
		$id     = Playlist_Writer::id( $raw_id ) ?? 0;
		// phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- Playlist_Writer::url validates exact URLs in generation_source; text cleanup could alter signed URLs.
		$url = isset( $_POST['audio_url'] ) && is_string( $_POST['audio_url'] ) ? wp_unslash( $_POST['audio_url'] ) : '';
		if ( $save ) {
			// phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- The source-bound ticket is verified exactly by authorized_generation_source, including expiry and HMAC.
			$ticket = isset( $_POST['ticket'] ) && is_string( $_POST['ticket'] ) ? wp_unslash( $_POST['ticket'] ) : '';
			// phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- Waveforms::parse_import validates size, JSON structure and every peak; do not corrupt JSON before decoding.
			$json   = isset( $_POST['waveform_json'] ) && is_string( $_POST['waveform_json'] ) ? wp_unslash( $_POST['waveform_json'] ) : '';
			$result = Waveforms::save_generated( $kind, $id, $url, $ticket, $json );
		} else {
			$result = Waveforms::prepare_generation( $kind, $id, $url );
		}
		if ( is_wp_error( $result ) ) {
			wp_send_json_error(
				array(
					'code'    => $result->get_error_code(),
					'message' => $result->get_error_message(),
				),
				'roxyplayer_waveform_busy' === $result->get_error_code() ? 409 : 400
			);
		}
		if ( $save ) {
			wp_send_json_success( array( 'message' => __( 'Waveform generated and saved. Refresh pages using this recording to see the saved waveform.', 'roxyplayer-lite' ) ) );
		}
		wp_send_json_success( $result );
	}

	/**
	 * Load waveform management assets on the owned administration screen.
	 *
	 * @param string $hook        Current WordPress administration screen hook.
	 * @param string $plugin_file Main plugin entry file used to resolve asset URLs.
	 * @return void
	 */
	public static function assets( string $hook, string $plugin_file ): void {
		add_action(
			'load-' . $hook,
			static function () use ( $plugin_file ): void {
				add_action(
					'admin_enqueue_scripts',
					static function () use ( $plugin_file ): void {
						Admin_Menu::enqueue_common_assets( $plugin_file );
						wp_enqueue_media();
						wp_enqueue_script( 'roxyplayer-waveforms-admin', plugins_url( 'assets/waveforms-admin.js', $plugin_file ), array( 'media-editor' ), Engine::VERSION, true );
						wp_localize_script(
							'roxyplayer-waveforms-admin',
							'roxyplayerWaveformGeneration',
							array(
								'ajaxUrl'    => admin_url( 'admin-ajax.php' ),
								'workerUrl'  => add_query_arg( 'ver', Engine::VERSION, plugins_url( 'assets/waveform-mp3-worker.js', $plugin_file ) ),
								'timeout'    => Waveforms::GENERATE_TIMEOUT * 1000,
								'generation' => Waveforms::generation_contract(),
								'strings'    => array(
									'prepare'     => __( 'Checking audio source…', 'roxyplayer-lite' ),
									'autoBusy'    => __( 'Automatic waveform generation is active on this page. Pause it before starting a manual job.', 'roxyplayer-lite' ),
									'scan'        => __( 'Scanning MP3 frames…', 'roxyplayer-lite' ),
									'decode'      => __( 'Decoding audio and collecting peaks…', 'roxyplayer-lite' ),
									'save'        => __( 'Saving waveform…', 'roxyplayer-lite' ),
									'saveUnknown' => __( 'The save response could not be confirmed. Use Check saved waveform before generating again.', 'roxyplayer-lite' ),
									'cancel'      => __( 'Generation cancelled. No waveform was saved.', 'roxyplayer-lite' ),
									'unsupported' => __( 'Incremental MP3 generation is not supported in this browser. Use a compatible secure browser or import a precomputed waveform.', 'roxyplayer-lite' ),
									'request'     => __( 'The waveform request failed. Refresh the page and try again.', 'roxyplayer-lite' ),
									'timeout'     => __( 'The generation time limit was reached. No partial waveform was saved.', 'roxyplayer-lite' ),
									'network'     => __( 'The audio host must support consistent, readable byte ranges. Check CORS and source validators for external URLs.', 'roxyplayer-lite' ),
									'changed'     => __( 'The audio source changed or its HTTP validators are inconsistent. No waveform was saved.', 'roxyplayer-lite' ),
									'format'      => __( 'This MP3 structure is unsupported or incomplete. Import a precomputed waveform instead.', 'roxyplayer-lite' ),
									'limit'       => __( 'The MP3 exceeds the generator resource limits (1 GiB or eight hours). Import a precomputed waveform instead.', 'roxyplayer-lite' ),
									'decoder'     => __( 'The browser decoder could not produce a complete, consistent waveform. No waveform was saved.', 'roxyplayer-lite' ),
									'duration'    => __( 'The decoded recording duration is inconsistent with its source metadata. No waveform was saved.', 'roxyplayer-lite' ),
									'error'       => __( 'Waveform generation failed. Existing saved data is unchanged unless the save request already completed.', 'roxyplayer-lite' ),
								),
							)
						);
					}
				);
			}
		);
	}

	/**
	 * Called with the exact JSON and upload metadata read after check_admin_referer.
	 *
	 * @param string $json Exact submitted waveform JSON.
	 * @param mixed  $file Native temporary upload metadata, or null when no file was selected.
	 * @return string|\WP_Error
	 */
	private static function import_json( string $json, mixed $file ): string|\WP_Error {
		if ( strlen( $json ) > Waveforms::MAX_IMPORT_BYTES ) {
			return new \WP_Error( 'roxyplayer_waveform_size', __( 'The waveform JSON exceeds 8 KiB.', 'roxyplayer-lite' ) );
		}
		if ( null !== $file && ( ! is_array( $file ) || ! isset( $file['error'] ) || ! is_int( $file['error'] ) ) ) {
			return new \WP_Error( 'roxyplayer_waveform_upload', __( 'Invalid waveform file.', 'roxyplayer-lite' ) );
		}
		if ( is_array( $file ) && UPLOAD_ERR_NO_FILE !== $file['error'] ) {
			if ( '' !== trim( $json ) || UPLOAD_ERR_OK !== $file['error'] ||
				! is_string( $file['tmp_name'] ?? null ) || ! is_int( $file['size'] ?? null ) ||
				$file['size'] < 1 || $file['size'] > Waveforms::MAX_IMPORT_BYTES || ! is_uploaded_file( $file['tmp_name'] ) ) {
				return new \WP_Error( 'roxyplayer_waveform_upload', __( 'Select one JSON file up to 8 KiB, or paste JSON instead.', 'roxyplayer-lite' ) );
			}
			// phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents -- Verified PHP temporary upload, not a URL; bounded to the import limit plus one byte.
			$json = file_get_contents( $file['tmp_name'], false, null, 0, Waveforms::MAX_IMPORT_BYTES + 1 );
			if ( false === $json || strlen( $json ) > Waveforms::MAX_IMPORT_BYTES ) {
				return new \WP_Error( 'roxyplayer_waveform_upload', __( 'The waveform file could not be read safely.', 'roxyplayer-lite' ) );
			}
		}
		return $json;
	}

	/**
	 * Render the authorized waveform management screen and process its native form.
	 *
	 * @return void
	 */
	public static function render(): void {
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_die( esc_html__( 'You cannot manage waveforms.', 'roxyplayer-lite' ), '', array( 'response' => 403 ) );
		}
		$kind   = 'media';
		$id     = 0;
		$url    = '';
		$result = null;
		$record = null;
		$method = self::request_method();
		if ( 'GET' === $method && isset( $_GET['attachment_id'] ) && is_string( $_GET['attachment_id'] ) ) {
			// phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized, WordPress.Security.NonceVerification.Recommended -- Read-only attachment selection; strict ID validation and capability check follow.
			$selected = Playlist_Writer::id( wp_unslash( $_GET['attachment_id'] ) ) ?? 0;
			if ( Waveforms::can_edit_attachment( $selected ) ) {
				$id     = $selected;
				$record = Waveforms::attachment_record( $id, true );
			}
		}
		if ( 'POST' === $method ) {
			check_admin_referer( self::NONCE );
			// phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- Exact media/url allowlist below.
			$kind = isset( $_POST['waveform_source'] ) && is_string( $_POST['waveform_source'] ) ? wp_unslash( $_POST['waveform_source'] ) : '';
			// phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- Exact inspect/import/remove allowlist below.
			$action = isset( $_POST['waveform_action'] ) && is_string( $_POST['waveform_action'] ) ? wp_unslash( $_POST['waveform_action'] ) : '';
			// phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- Strict Playlist_Writer::id validation below; no coercion.
			$raw_id = isset( $_POST['attachment_id'] ) && is_string( $_POST['attachment_id'] ) ? wp_unslash( $_POST['attachment_id'] ) : '';
			$id     = Playlist_Writer::id( $raw_id ) ?? 0;
			// phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- Playlist_Writer::url validates protocol, host, length and forbidden characters before normalizing the URL.
			$raw_url = Playlist_Writer::url( isset( $_POST['audio_url'] ) && is_string( $_POST['audio_url'] ) ? wp_unslash( $_POST['audio_url'] ) : '' );
			$url     = is_wp_error( $raw_url ) ? '' : $raw_url;
			if ( ! in_array( $kind, array( 'media', 'url' ), true ) ||
				! in_array( $action, array( 'inspect', 'import', 'remove' ), true ) ||
				( 'media' === $kind && ! Waveforms::can_edit_attachment( $id ) ) ||
				( 'url' === $kind && '' === $url ) ) {
				$result = new \WP_Error( 'roxyplayer_waveform_source', __( 'Select an editable audio attachment or enter a valid direct audio URL.', 'roxyplayer-lite' ) );
			} elseif ( 'import' === $action ) {
				// phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- Import size and parsed JSON schema are verified without modifying the payload.
				$json = isset( $_POST['waveform_json'] ) && is_string( $_POST['waveform_json'] ) ? wp_unslash( $_POST['waveform_json'] ) : '';
				// phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- import_json verifies upload error, size, actual PHP temporary upload and bounded reads; never text-sanitize the temporary path.
				$file   = $_FILES['waveform_file'] ?? null;
				$json   = self::import_json( $json, $file );
				$data   = is_wp_error( $json ) ? $json : Waveforms::parse_import( $json );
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
			<p><?php esc_html_e( 'Generate or import a waveform once for a recording. All RoxyPlayer blocks can reuse it without decoding the entire file.', 'roxyplayer-lite' ); ?></p>
			<?php if ( is_wp_error( $result ) || is_string( $result ) ) : ?>
				<div class="notice <?php echo is_wp_error( $result ) ? 'notice-error' : 'notice-success'; ?> inline"><p><?php echo esc_html( is_wp_error( $result ) ? $result->get_error_message() : $result ); ?></p></div>
			<?php endif; ?>
			<?php if ( $id || 'POST' === $method ) : ?>
				<p data-roxyplayer-saved-status><strong><?php esc_html_e( 'Saved waveform:', 'roxyplayer-lite' ); ?></strong>
					<?php if ( $record ) : ?>
						<?php
						/* translators: %1$s: localized recording duration in seconds; %2$d: number of waveform peaks. */
						echo esc_html( sprintf( __( 'Available — %1$s seconds, %2$d peaks.', 'roxyplayer-lite' ), number_format_i18n( $record['duration'], 2 ), Waveforms::POINTS ) );
						?>
						<?php if ( $record['expires'] ) : ?>
							<?php
							/* translators: %s: localized date and time when the saved waveform expires. */
							echo esc_html( sprintf( __( 'Expires %s.', 'roxyplayer-lite' ), wp_date( get_option( 'date_format' ) . ' ' . get_option( 'time_format' ), $record['expires'] ) ) );
							?>
						<?php endif; ?>
					<?php elseif ( 'media' === $kind && $id && Waveforms::can_edit_attachment( $id ) && Waveform_Queue::pending( $id ) ) : ?>
						<?php esc_html_e( 'Pending automatic generation. Playback remains available.', 'roxyplayer-lite' ); ?>
					<?php elseif ( 'media' === $kind && $id && Waveforms::can_edit_attachment( $id ) && metadata_exists( 'post', $id, Waveform_Queue::FAILED ) ) : ?>
						<?php esc_html_e( 'Automatic generation did not complete. Generate again manually or import a precomputed waveform.', 'roxyplayer-lite' ); ?>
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
						<td><input id="roxy-waveform-id" name="attachment_id" type="number" min="1" step="1" class="small-text" value="<?php echo esc_attr( $id ? $id : '' ); ?>">
							<button type="button" class="button" data-roxyplayer-pick-audio data-title="<?php esc_attr_e( 'Select one audio recording', 'roxyplayer-lite' ); ?>" data-button="<?php esc_attr_e( 'Use this audio', 'roxyplayer-lite' ); ?>"><?php esc_html_e( 'Select audio', 'roxyplayer-lite' ); ?></button>
							<p data-roxyplayer-picked-title><?php echo esc_html( $id && Waveforms::can_edit_attachment( $id ) ? get_the_title( $id ) : '' ); ?></p>
							<p class="description"><?php esc_html_e( 'Select an existing Media Library audio file or enter its attachment ID. Local replacement or media metadata changes invalidate its saved waveform.', 'roxyplayer-lite' ); ?></p></td></tr>
					<tr data-roxyplayer-url-row><th scope="row"><label for="roxy-waveform-url"><?php esc_html_e( 'Direct audio URL', 'roxyplayer-lite' ); ?></label></th>
						<td><input id="roxy-waveform-url" name="audio_url" type="url" class="large-text" maxlength="<?php echo esc_attr( (string) Contract::MAX_URL_LENGTH ); ?>" value="<?php echo esc_attr( $url ); ?>">
							<p class="description"><?php esc_html_e( 'Use the exact versioned URL used by the player. External records expire after seven days; remove or reimport after a source change. No remote file is downloaded by the server. Peak data can be shared by published embeds using this URL.', 'roxyplayer-lite' ); ?></p></td></tr>
					<tr><th scope="row"><?php esc_html_e( 'Generate MP3 waveform', 'roxyplayer-lite' ); ?></th>
						<td>
							<button type="button" class="button button-primary" data-roxyplayer-generate><?php esc_html_e( 'Generate and save waveform', 'roxyplayer-lite' ); ?></button>
							<button type="button" class="button" data-roxyplayer-cancel-generation disabled><?php esc_html_e( 'Cancel', 'roxyplayer-lite' ); ?></button>
							<p data-roxyplayer-generation-progress hidden><progress max="100" value="0" aria-label="<?php esc_attr_e( 'Waveform generation progress', 'roxyplayer-lite' ); ?>"></progress> <span data-roxyplayer-generation-percent></span></p>
							<p role="status" aria-live="polite" data-roxyplayer-generation-status></p>
							<p class="description"><?php esc_html_e( 'Runs on this browser, not the server. Keep this page open. The MP3 is scanned and decoded in two bounded passes, so analysis may transfer approximately twice the audio size. Maximum 1 GiB, eight hours and 30 minutes of processing. Requires a secure browser with MP3 WebCodecs and consistent byte-range support. External URLs require CORS and a readable strong ETag. Existing saved data is replaced only after successful generation.', 'roxyplayer-lite' ); ?></p>
						</td></tr>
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
			<p><?php esc_html_e( 'New MP3 uploads are queued for automatic browser generation. You can also generate or import a waveform manually on this screen. Native playback remains independent.', 'roxyplayer-lite' ); ?></p>
		</div>
		<?php
	}
}
