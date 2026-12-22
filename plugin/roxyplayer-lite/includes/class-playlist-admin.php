<?php
/**
 * Playlist Manager native admin controller and view data.
 *
 * @package RoxyPlayer
 */

namespace RoxyPlayer;

defined( 'ABSPATH' ) || exit;

/**
 * Registers only manager-specific assets and authorized mutations.
 */
final class Playlist_Admin {

	/**
	 * Register the authenticated request handler.
	 *
	 * @return void
	 */
	public static function register(): void {
		add_action( 'wp_ajax_roxyplayer_playlist_mutation', array( self::class, 'mutate' ) );
		add_filter( 'wp_prepare_attachment_for_js', array( self::class, 'media_picker_title' ), 10, 3 );
	}

	/**
	 * Include the embedded song title in the authorized native media picker.
	 *
	 * Core omits the title from its JavaScript ID3 field list; its top-level
	 * title is the attachment post title, not necessarily the song title.
	 * Use the metadata already read by WordPress without reopening the audio.
	 *
	 * @param array    $response   Native attachment response.
	 * @param \WP_Post $attachment Attachment represented by the response.
	 * @param mixed    $metadata   Native attachment metadata.
	 * @return array Response with an owned field for readable audio only.
	 */
	public static function media_picker_title( array $response, \WP_Post $attachment, mixed $metadata ): array {
		if ( ! is_admin() || ! current_user_can( 'manage_options' ) ||
			! str_starts_with( (string) $attachment->post_mime_type, 'audio/' ) ||
			! Engine_Source::readable_attachment( (int) $attachment->ID, true ) ) {
			return $response;
		}

		$response['roxyplayer_song_title'] = Engine_Source::song_title( is_array( $metadata ) ? ( $metadata['title'] ?? null ) : null );
		return $response;
	}

	/**
	 * Load assets only for the actual Playlist Manager screen.
	 *
	 * @param string $hook Registered menu hook.
	 * @param string $plugin_file Main plugin file.
	 * @return void
	 */
	public static function assets( string $hook, string $plugin_file ): void {
		add_action(
			'admin_enqueue_scripts',
			static function ( string $screen ) use ( $hook, $plugin_file ): void {
				if ( $screen !== $hook ) {
					return;
				}
				wp_enqueue_media();
				Admin_Menu::enqueue_common_assets( $plugin_file );
				wp_enqueue_style( 'roxyplayer-playlists', plugins_url( 'assets/playlists.css', $plugin_file ), array( Admin_Menu::STYLE ), Engine::VERSION );
				wp_enqueue_script( 'roxyplayer-playlists', plugins_url( 'assets/playlists.js', $plugin_file ), array( 'media-views', 'wp-i18n' ), Engine::VERSION, true );
				wp_set_script_translations( 'roxyplayer-playlists', 'roxyplayer-lite' );
			}
		);
	}

	/**
	 * Process JSON payloads from the manager, never public requests.
	 *
	 * @return void
	 */
	public static function mutate(): void {
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_send_json_error(
				array(
					'code'    => 'roxyplayer_permission',
					'message' => __( 'Permission denied.', 'roxyplayer-lite' ),
				),
				403
			);
		}
		$method = isset( $_SERVER['REQUEST_METHOD'] ) && is_string( $_SERVER['REQUEST_METHOD'] ) ? (string) filter_var( wp_unslash( $_SERVER['REQUEST_METHOD'] ), FILTER_VALIDATE_REGEXP, array( 'options' => array( 'regexp' => '/^(?:GET|POST)$/D' ) ) ) : '';
		if ( 'POST' !== $method ) {
			wp_send_json_error(
				array(
					'code'    => 'roxyplayer_method',
					'message' => __( 'A POST request is required.', 'roxyplayer-lite' ),
				),
				405
			);
		}
		if ( ! check_ajax_referer( 'roxyplayer_playlist_mutation', 'nonce', false ) ) {
			wp_send_json_error(
				array(
					'code'    => 'roxyplayer_authorization',
					'message' => __( 'Playlist authorization expired. Copy unsaved edits and reload the page.', 'roxyplayer-lite' ),
				),
				403
			);
		}

		if ( Schema::VERSION !== (int) get_option( Schema::OPTION, 0 ) ) {
			wp_send_json_error(
				array(
					'code'    => 'roxyplayer_storage_unavailable',
					'message' => __( 'The RoxyPlayer database is unavailable or incompatible.', 'roxyplayer-lite' ),
				),
				409
			);
		}

		$data = isset( $_POST['payload'] ) && is_string( $_POST['payload'] )
			? filter_var( wp_unslash( $_POST['payload'] ), FILTER_CALLBACK, array( 'options' => array( self::class, 'decode_request' ) ) )
			: self::decode_request( '' );
		if ( is_wp_error( $data ) ) {
			wp_send_json_error(
				array( 'code' => $data->get_error_code(), 'message' => $data->get_error_message() ),
				'roxyplayer_request_size' === $data->get_error_code() ? 413 : 400
			);
		}
		if ( ! is_array( $data ) ) {
			wp_send_json_error( array( 'code' => 'roxyplayer_invalid_request', 'message' => __( 'Invalid playlist request.', 'roxyplayer-lite' ) ), 400 );
		}

		$id = Playlist_Writer::id( $data['id'] ?? 0 );
		if ( null === $id || ( 'save' !== ( $data['operation'] ?? '' ) && 0 === $id ) ) {
			wp_send_json_error(
				array(
					'code'    => 'roxyplayer_invalid_playlist',
					'message' => __( 'Invalid playlist ID.', 'roxyplayer-lite' ),
				),
				400
			);
		}
		$writer = new Playlist_Writer();
		$result = match ( $data['operation'] ?? '' ) {
			'save'      => $writer->save( $id, $data ),
			'duplicate' => $writer->duplicate( $id ),
			'delete'    => $writer->delete( $id ),
			default     => new \WP_Error( 'roxyplayer_invalid_operation', __( 'Unknown playlist operation.', 'roxyplayer-lite' ) ),
		};

		if ( is_wp_error( $result ) ) {
			$code = $result->get_error_code();
			wp_send_json_error(
				array(
					'message' => $result->get_error_message(),
					'code'    => $code,
				),
				'roxyplayer_playlist_conflict' === $code ? 409 : 400
			);
		}
		wp_send_json_success( array( 'id' => true === $result ? $id : $result ) );
	}

	/**
	 * Decode the exact request once and validate its envelope before dispatch.
	 * The writer still validates every persisted field, reference and revision.
	 *
	 * @param string $raw Unslashed request JSON.
	 * @return array|\WP_Error
	 */
	private static function decode_request( string $raw ): array|\WP_Error {
		if ( strlen( $raw ) > 4000000 ) {
			return new \WP_Error( 'roxyplayer_request_size', __( 'Playlist request is too large.', 'roxyplayer-lite' ) );
		}
		$data = json_decode( $raw, true, 16 );
		if ( ! is_array( $data ) || array_is_list( $data ) || ! in_array( $data['operation'] ?? null, array( 'save', 'duplicate', 'delete' ), true ) ) {
			return new \WP_Error( 'roxyplayer_invalid_request', __( 'Invalid playlist request.', 'roxyplayer-lite' ) );
		}
		if ( 'save' === $data['operation'] && ( ! is_array( $data['tracks'] ?? null ) || ! array_is_list( $data['tracks'] ) || count( $data['tracks'] ) > Playlist_Writer::MAX_TRACKS ) ) {
			return new \WP_Error( 'roxyplayer_invalid_playlist', __( 'Invalid playlist request.', 'roxyplayer-lite' ) );
		}
		return $data;
	}

	/**
	 * Resolve a media reference without exposing unreadable attachments.
	 *
	 * @param int $id Attachment ID.
	 * @return array|null Media details.
	 */
	private static function media( int $id ): ?array {
		if ( ! $id ) {
			return null;
		}
		$post = Engine_Source::readable_attachment( $id, true );
		if ( ! $post ) {
			return null;
		}

		$metadata = wp_get_attachment_metadata( $id );
		$metadata = is_array( $metadata ) ? $metadata : array();
		$url      = wp_get_attachment_url( $id );
		$cover_id = wp_attachment_is_image( $id ) ? $id : (int) get_post_thumbnail_id( $id );
		$cover    = ( new Engine_Source() )->image( $cover_id, true, 'thumbnail' );

		return array(
			'id'       => $id,
			'title'    => Engine_Source::song_title( $metadata['title'] ?? null ) ?? '',
			'artist'   => $metadata['artist'] ?? '',
			'filename' => $url ? rawurldecode( wp_basename( (string) wp_parse_url( $url, PHP_URL_PATH ) ) ) : $post->post_title,
			'duration' => isset( $metadata['length'] ) && is_numeric( $metadata['length'] ) ? (float) $metadata['length'] : null,
			'cover'    => $cover ? $cover : '',
			'url'      => $url ? $url : '',
		);
	}

	/**
	 * Return summary rows and image data for a bounded page in two queries.
	 *
	 * @param array $rows Playlist rows.
	 * @return array|\WP_Error Rows with counts and duration.
	 */
	private static function overview( array $rows ): array|\WP_Error {
		global $wpdb;

		if ( ! $rows ) {
			return array();
		}

		$tables = Schema::tables();
		$ids    = array_map( 'intval', array_column( $rows, 'id' ) );
		// A page never exceeds PAGE_SIZE. Repeat an already selected ID for the
		// unused slots: the SQL shape stays literal and the result set unchanged.
		if ( count( $ids ) > Playlist_Repository::PAGE_SIZE ) {
			return new \WP_Error( 'roxyplayer_list_failed', __( 'Could not load playlist totals.', 'roxyplayer-lite' ) );
		}
		$parameters = array_merge( array( $tables['tracks'] ), array_pad( $ids, Playlist_Repository::PAGE_SIZE, $ids[0] ) );
		if ( 26 !== count( $parameters ) ) {
			return new \WP_Error( 'roxyplayer_list_failed', __( 'Could not load playlist totals.', 'roxyplayer-lite' ) );
		}
		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching, WordPress.DB.PreparedSQLPlaceholders.ReplacementsWrongNumber -- Fresh totals; exactly 26 parameters verified above. PHPCS cannot count the prepared argument array.
		$counts = $wpdb->get_results( $wpdb->prepare( 'SELECT playlist_id, COUNT(*) AS track_count, COALESCE(SUM(duration_seconds), 0) AS known_seconds, COUNT(*) - COUNT(duration_seconds) AS unknown_count FROM %i WHERE playlist_id IN (%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d) GROUP BY playlist_id', $parameters ), ARRAY_A );
		if ( $wpdb->last_error ) {
			return new \WP_Error( 'roxyplayer_list_failed', __( 'Could not load playlist totals.', 'roxyplayer-lite' ) );
		}
		$counts = array_column( $counts, null, 'playlist_id' );
		Engine_Source::prime_attachments( array_column( $rows, 'cover_attachment_id' ) );
		foreach ( $rows as &$row ) {
			$row['summary'] = $counts[ $row['id'] ] ?? array(
				'track_count'   => 0,
				'known_seconds' => 0,
				'unknown_count' => 0,
			);
			$cover          = self::media( (int) $row['cover_attachment_id'] );
			$row['cover']   = $cover['cover'] ?? '';
		}
		unset( $row );

		return $rows;
	}

	/**
	 * Build editor data, preserving existing missing references.
	 *
	 * @param int $id Playlist ID or zero.
	 * @return array|\WP_Error Editor state.
	 */
	private static function editor( int $id ): array|\WP_Error {
		$repo = new Playlist_Repository();
		if ( ! $id ) {
			return array(
				'id'                  => 0,
				'name'                => '',
				'description'         => '',
				'cover_attachment_id' => null,
				'cover'               => '',
				'tracks'              => array(),
			);
		}

		$row = $repo->editor_snapshot( $id );
		if ( is_wp_error( $row ) ) {
			return $row;
		}
		$tracks = $row['tracks'];

		// The editor transaction is already complete; prime only bounded native media caches.
		Engine_Source::prime_attachments( array_merge( array( $row['cover_attachment_id'] ), array_column( $tracks, 'attachment_id' ), array_column( $tracks, 'artwork_attachment_id' ) ) );
		$media = array();
		foreach ( $tracks as &$track ) {
			foreach ( array( 'attachment_id', 'artwork_attachment_id' ) as $key ) {
				$attachment_id = (int) $track[ $key ];
				if ( $attachment_id && ! array_key_exists( $attachment_id, $media ) ) {
					$media[ $attachment_id ] = self::media( $attachment_id );
				}
			}
			$track['media'] = $media[ (int) $track['attachment_id'] ] ?? null;
			$track['art']   = $media[ (int) $track['artwork_attachment_id'] ]['cover'] ?? '';
		}
		unset( $track );
		$cover         = self::media( (int) $row['cover_attachment_id'] );
		$row['cover']  = $cover['cover'] ?? '';
		$row['tracks'] = $tracks;

		return $row;
	}

	/**
	 * Render the actual approved manager using the native admin shell.
	 *
	 * @return void
	 */
	public static function render(): void {
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_die( esc_html__( 'Permission denied.', 'roxyplayer-lite' ) );
		}

		// Read-only navigation parameters. Mutations use a separate nonce-protected handler.
		// phpcs:disable WordPress.Security.NonceVerification.Recommended -- Read-only screen routing.
		$mode = isset( $_GET['view'] ) && is_string( $_GET['view'] ) ? sanitize_key( wp_unslash( $_GET['view'] ) ) : '';
		$raw_id = isset( $_GET['id'] ) && is_string( $_GET['id'] ) ? (string) filter_var( wp_unslash( $_GET['id'] ), FILTER_VALIDATE_REGEXP, array( 'options' => array( 'regexp' => '/^(?:0|[1-9][0-9]{0,15})$/D' ) ) ) : '0';
		$id     = Playlist_Writer::id( $raw_id ) ?? 0;
		if ( 'edit' === $mode && ! $id ) {
			wp_admin_notice( esc_html__( 'Invalid playlist ID.', 'roxyplayer-lite' ), array( 'type' => 'error' ) );
			return;
		}
		$search = isset( $_GET['s'] ) && is_string( $_GET['s'] ) ? mb_substr( sanitize_text_field( wp_unslash( $_GET['s'] ) ), 0, Playlist_Repository::MAX_SEARCH_LENGTH ) : '';
		$raw_page = isset( $_GET['paged'] ) && is_string( $_GET['paged'] ) ? (string) filter_var( wp_unslash( $_GET['paged'] ), FILTER_VALIDATE_REGEXP, array( 'options' => array( 'regexp' => '/^(?:0|[1-9][0-9]{0,15})$/D' ) ) ) : '1';
		$page     = min( Playlist_Repository::MAX_PAGE_NUMBER, max( 1, Playlist_Writer::id( $raw_page ) ?? 1 ) );
		$raw_saved = isset( $_GET['saved'] ) && is_string( $_GET['saved'] ) ? (string) filter_var( wp_unslash( $_GET['saved'] ), FILTER_VALIDATE_REGEXP, array( 'options' => array( 'regexp' => '/^(?:0|[1-9][0-9]{0,15})$/D' ) ) ) : '0';
		$saved     = 'edit' === $mode && $id && 1 === Playlist_Writer::id( $raw_saved );
		// phpcs:enable WordPress.Security.NonceVerification.Recommended

		$is_editor = in_array( $mode, array( 'create', 'edit' ), true );
		$base      = admin_url( 'admin.php?page=roxyplayer' );
		$brand     = plugins_url( 'assets/brand.svg', dirname( __DIR__ ) . '/roxyplayer-lite.php' );
		$repo      = new Playlist_Repository();
		$data      = array(
			'ajax'              => admin_url( 'admin-ajax.php' ),
			'base'              => $base,
			'brand'             => $brand,
			'nonce'             => wp_create_nonce( 'roxyplayer_playlist_mutation' ),
			'limit'             => Playlist_Writer::MAX_TRACKS,
			'urlMaxLength'      => Contract::MAX_URL_LENGTH,
			'metadataMaxLength' => Contract::MAX_METADATA_LENGTH,
			'metadataUrl'       => add_query_arg( 'ver', Engine::VERSION, plugins_url( 'assets/engine-media.js', dirname( __DIR__ ) . '/roxyplayer-lite.php' ) ),
		);

		if ( $is_editor ) {
			$result = self::editor( 'edit' === $mode ? $id : 0 );
		} else {
			$result = $repo->list_page( $page, Playlist_Repository::PAGE_SIZE, $search );
			if ( ! is_wp_error( $result ) ) {
				$result = self::overview( $result );
			}
		}

		if ( is_wp_error( $result ) ) {
			wp_admin_notice( esc_html( $result->get_error_message() ), array( 'type' => 'error' ) );
			return;
		}

		$data['mode'] = $is_editor ? 'editor' : 'overview';
		if ( $is_editor ) {
			$data['playlist'] = $result;
		}
		$create = add_query_arg( 'view', 'create', $base );

		require dirname( __DIR__ ) . '/views/playlists.php';
	}

	/**
	 * Format a known total with a separate count of unknown durations.
	 *
	 * @param array $summary Aggregate values.
	 * @return string Display text.
	 */
	public static function duration( array $summary ): string {
		$seconds = (int) round( (float) $summary['known_seconds'] );
		$time    = $seconds >= 3600 ? sprintf( '%d:%02d:%02d', intdiv( $seconds, 3600 ), intdiv( $seconds % 3600, 60 ), $seconds % 60 ) : sprintf( '%d:%02d', intdiv( $seconds, 60 ), $seconds % 60 );
		$unknown = (int) $summary['unknown_count'];
		if ( $unknown ) {
			/* translators: %d: number of tracks whose duration is unknown. */
			return $time . ' + ' . sprintf( _n( '%d unknown', '%d unknown', $unknown, 'roxyplayer-lite' ), $unknown );
		}
		return $time;
	}
}
