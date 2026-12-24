<?php
/**
 * Native block registration and authenticated interactive preview data.
 *
 * @package DJRoxyPlayer
 */

namespace DJRoxyPlayer;

defined( 'ABSPATH' ) || exit;

/** Register and render native player blocks and authorized editor previews. */
final class Blocks {
	public const EDITOR             = 'djroxyplayer-block-editor';
	public const STYLE              = 'djroxyplayer-block-style';
	public const SINGLE             = 'djroxyplayer/single-player';
	public const PLAYLIST           = 'djroxyplayer/playlist-player';
	public const POPOUT             = 'djroxyplayer/popout-player';
	public const REST_NS            = Contract::REST_NAMESPACE;
	public const SINGLE_PATH        = '/single-preview';
	public const PLAYLIST_PATH      = '/playlist-preview';
	public const SEARCH_PATH        = '/playlist-search';
	private const MAX_PREVIEW_BYTES = 16384;
	/**
	 * Whether the current editor has already received its configuration.
	 *
	 * @var bool
	 */
	private static bool $editor_config_added = false;

	/** Register core block metadata and versioned, shared assets on init. */
	public static function register(): void {
		$plugin = dirname( __DIR__ ) . '/djroxyplayer-lite.php';
		$path   = dirname( __DIR__ ) . '/blocks/single-player';
		Engine::register();
		wp_register_style( self::STYLE, plugins_url( 'assets/block.css', $plugin ), array( Engine::STYLE ), Engine::VERSION );
		wp_register_style( self::EDITOR, plugins_url( 'assets/block-editor.css', $plugin ), array(), Engine::VERSION );
		wp_register_script(
			self::EDITOR,
			plugins_url( 'assets/block-editor.js', $plugin ),
			array( 'wp-blocks', 'wp-block-editor', 'wp-components', 'wp-element', 'wp-i18n', 'wp-api-fetch' ),
			Engine::VERSION,
			true
		);
		wp_set_script_translations( self::EDITOR, 'djroxyplayer-lite' );
		$types = array(
			'single-player'   => 'render_single',
			'playlist-player' => 'render_playlist',
			'popout-player'   => 'render_popout',
		);
		foreach ( $types as $suffix => $callback ) {
			$registered = register_block_type( dirname( $path ) . '/' . $suffix, array( 'render_callback' => array( self::class, $callback ) ) );
			if ( $registered instanceof \WP_Block_Type ) {
				// Preserve already published dynamic blocks; only the new names are insertable.
				$legacy_args = get_object_vars( $registered );
				unset( $legacy_args['name'] );
				$legacy_args['supports']['inserter'] = false;
				register_block_type( 'roxyplayer/' . $suffix, $legacy_args );
			}
		}
		add_action( 'enqueue_block_editor_assets', array( self::class, 'editor_config' ) );
	}

	/** Read editor configuration only on actual editor screens, not unrelated frontend requests. */
	public static function editor_config(): void {
		if ( self::$editor_config_added ) {
			return;
		}
		$plugin = dirname( __DIR__ ) . '/djroxyplayer-lite.php';

		Messages::enqueue();
		// Native server metadata is the source of the editor attributes and supports.
		$config = array(
			'blockName'               => self::SINGLE,
			'playlistBlockName'       => self::PLAYLIST,
			'popoutBlockName'         => self::POPOUT,
			'launcherRules'           => self::launcher_rules(),
			'engineUrl'               => add_query_arg( 'ver', Engine::VERSION, plugins_url( 'assets/engine.js', $plugin ) ),
			'demoUrl'                 => add_query_arg( 'ver', Engine::VERSION, plugins_url( 'assets/engine-demo.js', $plugin ) ),
			'brandUrl'                => plugins_url( 'assets/brand.svg', $plugin ),
			'popupUrl'                => Engine::popup_url(),
			'previewPath'             => '/' . self::REST_NS . self::SINGLE_PATH,
			'playlistPreviewPath'     => '/' . self::REST_NS . self::PLAYLIST_PATH,
			'playlistSearchPath'      => '/' . self::REST_NS . self::SEARCH_PATH,
			'playlistSearchMaxLength' => Playlist_Repository::MAX_SEARCH_LENGTH,
			'manageUrl'               => current_user_can( 'manage_options' ) ? admin_url( 'admin.php?page=djroxyplayer' ) : '',
			'appearance'              => Settings::resolve(),
			'appearanceRules'         => array(
				'themes'         => Contract::THEMES,
				'waveStyles'     => Contract::WAVE_STYLES,
				'cornerRadii'    => Contract::PLAYER_RADII,
				'waveHeightMin'  => Contract::WAVE_HEIGHT_MIN,
				'waveHeightMax'  => Contract::WAVE_HEIGHT_MAX,
				'waveHeightStep' => Contract::WAVE_HEIGHT_STEP,
			),
			'urlMaxLength'            => Contract::MAX_URL_LENGTH,
			'metadataMaxLength'       => Contract::MAX_METADATA_LENGTH,
		);
		$json   = wp_json_encode( $config, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT );
		if ( false !== $json ) {
			self::$editor_config_added = wp_add_inline_script( self::EDITOR, 'const djroxyplayerBlockConfig = Object.freeze(' . $json . ');', 'before' );
		}
	}

	/**
	 * Normalize an attribute identifier without accepting malformed IDs.
	 *
	 * @param mixed $value Submitted identifier.
	 * @return int
	 */
	private static function id( mixed $value ): int {
		return is_int( $value ) ? ( Playlist_Writer::id( $value ) ?? 0 ) : 0;
	}

	/**
	 * Translate only the owned single-track attributes to the shared source contract.
	 *
	 * @param array $attributes Native block attributes.
	 * @param bool  $preview    Whether an authorized editor preview is requested.
	 * @return array
	 */
	private static function single_track( array $attributes, bool $preview = false ): array {
		$kind = $attributes['sourceType'] ?? '';
		$row  = array(
			'source_type'           => in_array( $kind, array( 'media', 'url' ), true ) ? $kind : '',
			'attachment_id'         => 'media' === $kind ? self::id( $attributes['audioId'] ?? 0 ) : 0,
			'external_url'          => 'url' === $kind && is_string( $attributes['audioUrl'] ?? null ) ? $attributes['audioUrl'] : '',
			'title_override'        => is_string( $attributes['titleOverride'] ?? null ) ? $attributes['titleOverride'] : null,
			'artist_override'       => is_string( $attributes['artistOverride'] ?? null ) ? $attributes['artistOverride'] : null,
			'artwork_attachment_id' => self::id( $attributes['artworkId'] ?? 0 ),
		);

		return ( new Engine_Source() )->track( $row, $preview );
	}

	/**
	 * Dynamic output always resolves current options and public media references.
	 *
	 * @param array $attributes Native block attributes.
	 * @return string
	 */
	public static function render_single( array $attributes ): string {
		$track     = self::single_track( $attributes );
		$overrides = is_array( $attributes['appearance'] ?? null ) ? $attributes['appearance'] : array();
		$wrapper   = get_block_wrapper_attributes( array( 'class' => 'djroxyplayer-single-block wp-block-djroxyplayer-single-player' ) );

		if ( empty( $track['src'] ) ) {
			return '<div ' . $wrapper . '><p class="djroxyplayer-block-unavailable" role="status">' .
				esc_html__( 'Audio unavailable.', 'djroxyplayer-lite' ) . '</p></div>';
		}

		// get_block_wrapper_attributes returns escaped native wrapper attributes;
		// Engine::render safely encodes its inert configuration.
		return '<div ' . $wrapper . '>' . Engine::render(
			array(
				'playlist' => false,
				'tracks'   => array( $track ),
			),
			$overrides
		) . '</div>';
	}

	/**
	 * Dynamic playlist: resolve the saved ID and current global settings on each render.
	 *
	 * @param array $attributes Native block attributes.
	 * @return string
	 */
	public static function render_playlist( array $attributes ): string {
		$id         = self::id( $attributes['playlistId'] ?? 0 );
		$collection = $id ? ( new Engine_Source() )->playlist( $id ) : null;
		$wrapper    = get_block_wrapper_attributes( array( 'class' => 'djroxyplayer-playlist-block wp-block-djroxyplayer-playlist-player' ) );
		if ( ! is_array( $collection ) || ! array_filter( $collection['tracks'], static fn( array $track ): bool => ! empty( $track['src'] ) ) ) {
			return '<div ' . $wrapper . '><p class="djroxyplayer-block-unavailable" role="status">' .
				esc_html__( 'Playlist unavailable or empty.', 'djroxyplayer-lite' ) . '</p></div>';
		}
		$collection['showName']  = false !== ( $attributes['showPlaylistName'] ?? true );
		$collection['showCover'] = false !== ( $attributes['showPlaylistCover'] ?? true );
		$collection['shuffle']   = true === ( $attributes['shuffleDefault'] ?? false );
		$overrides               = is_array( $attributes['appearance'] ?? null ) ? $attributes['appearance'] : array();
		return '<div ' . $wrapper . '>' . Engine::render( $collection, $overrides ) . '</div>';
	}

	/** Launcher-only choices are separate from the shared player appearance. */
	private static function launcher_rules(): array {
		return array(
			'types'     => array( 'button', 'artwork' ),
			'sizes'     => array( 'small', 'medium', 'large' ),
			'radii'     => array( 4, 18, 28 ),
			'artStyles' => array( 'vinyl', 'album', 'custom' ),
			'positions' => array( 'left', 'center', 'right' ),
			'artMin'    => 100,
			'artMax'    => 360,
			'artStep'   => 10,
			'textMax'   => 80,
			'defaults'  => array(
				'type'     => 'button',
				'text'     => __( 'Listen Now', 'djroxyplayer-lite' ),
				'size'     => 'medium',
				'radius'   => 18,
				'artStyle' => 'vinyl',
				'artSize'  => 200,
				'position' => 'center',
			),
			'labels'    => array(
				'open'        => __( 'Opens in a separate window', 'djroxyplayer-lite' ),
				'unavailable' => __( 'Audio unavailable. Select an available source.', 'djroxyplayer-lite' ),
				'track'       => __( 'Audio recording', 'djroxyplayer-lite' ),
				'playlist'    => __( 'Playlist', 'djroxyplayer-lite' ),
				'loading'     => __( 'Loading player…', 'djroxyplayer-lite' ),
			),
		);
	}

	/**
	 * Accept an allowed launcher value or use the supplied fallback.
	 *
	 * @param mixed $value    Candidate launcher setting.
	 * @param array $choices  Allowed launcher values.
	 * @param mixed $fallback Fallback value when the supplied choice is invalid.
	 * @return mixed
	 */
	private static function launcher_choice( mixed $value, array $choices, mixed $fallback ): mixed {
		return in_array( $value, $choices, true ) ? $value : $fallback;
	}

	/**
	 * Publish only a launcher. Never create an embedded audio element for this block.
	 *
	 * @param array $attributes Native block attributes.
	 * @return string
	 */
	public static function render_popout( array $attributes ): string {
		$source      = new Engine_Source();
		$is_playlist = ( $attributes['sourceMode'] ?? 'playlist' ) !== 'single';
		$collection  = $is_playlist
			? ( self::id( $attributes['playlistId'] ?? 0 ) ? $source->playlist( self::id( $attributes['playlistId'] ) ) : null )
			: array(
				'playlist' => false,
				'tracks'   => array( self::single_track( $attributes ) ),
			);
		$wrapper     = get_block_wrapper_attributes( array( 'class' => 'djroxyplayer-popout-block wp-block-djroxyplayer-popout-player' ) );
		if ( ! is_array( $collection ) || ! array_filter( $collection['tracks'], static fn( array $track ): bool => ! empty( $track['src'] ) ) ) {
			return '<div ' . $wrapper . '><p class="djroxyplayer-block-unavailable" role="status">' .
				esc_html__( 'Audio unavailable.', 'djroxyplayer-lite' ) . '</p></div>';
		}
		$rules     = self::launcher_rules();
		$defaults  = $rules['defaults'];
		$color     = is_string( $attributes['buttonColor'] ?? null ) ? sanitize_hex_color( $attributes['buttonColor'] ) : null;
		$text      = is_string( $attributes['buttonText'] ?? null ) ? mb_substr( sanitize_text_field( $attributes['buttonText'] ), 0, $rules['textMax'] ) : '';
		$art_size  = $attributes['artSize'] ?? $defaults['artSize'];
		$art_size  = is_int( $art_size ) && $art_size >= $rules['artMin'] && $art_size <= $rules['artMax'] && 0 === ( $art_size - $rules['artMin'] ) % $rules['artStep'] ? $art_size : $defaults['artSize'];
		$launcher  = array(
			'type'       => self::launcher_choice( $attributes['launcherType'] ?? null, $rules['types'], $defaults['type'] ),
			'text'       => $text,
			'size'       => self::launcher_choice( $attributes['buttonSize'] ?? null, $rules['sizes'], $defaults['size'] ),
			'radius'     => self::launcher_choice( $attributes['buttonRadius'] ?? null, $rules['radii'], $defaults['radius'] ),
			'color'      => is_string( $color ) && 7 === strlen( $color ) ? $color : '',
			'artStyle'   => self::launcher_choice( $attributes['artStyle'] ?? null, $rules['artStyles'], $defaults['artStyle'] ),
			'artSize'    => $art_size,
			'position'   => self::launcher_choice( $attributes['launcherPosition'] ?? null, $rules['positions'], $defaults['position'] ),
			'imageUrl'   => 'artwork' === ( $attributes['launcherType'] ?? '' ) && 'custom' === ( $attributes['artStyle'] ?? '' ) ? $source->image( self::id( $attributes['launcherArtworkId'] ?? 0 ), false ) : '',
			'brandUrl'   => plugins_url( 'assets/brand.svg', dirname( __DIR__ ) . '/djroxyplayer-lite.php' ),
			'showStatus' => false !== ( $attributes['showStatus'] ?? true ),
			'rules'      => $rules,
		);
		$overrides = is_array( $attributes['appearance'] ?? null ) ? $attributes['appearance'] : array();
		return '<div ' . $wrapper . '>' . Engine::render_launcher( $collection, $overrides, $launcher ) . '</div>';
	}

	/** Native REST authentication and edit capability; not a public media API. */
	public static function rest_routes(): void {
		register_rest_route(
			self::REST_NS,
			self::SINGLE_PATH,
			array(
				'methods'             => \WP_REST_Server::CREATABLE,
				'permission_callback' => array( self::class, 'can_preview' ),
				'callback'            => array( self::class, 'preview_single' ),
			)
		);
		foreach ( array(
			self::SEARCH_PATH   => 'search_playlists',
			self::PLAYLIST_PATH => 'preview_playlist',
		) as $route => $callback ) {
			register_rest_route(
				self::REST_NS,
				$route,
				array(
					'methods'             => \WP_REST_Server::CREATABLE,
					'permission_callback' => array( self::class, 'can_preview' ),
					'callback'            => array( self::class, $callback ),
				)
			);
		}
	}

	/**
	 * Check the current editor's capability to access the preview request.
	 *
	 * @param \WP_REST_Request $request Native REST request.
	 * @return bool
	 */
	public static function can_preview( \WP_REST_Request $request ): bool {
		if ( ! is_user_logged_in() ) {
			return false;
		}
		$post_id = Playlist_Writer::id( $request->get_param( 'postId' ) ?? 0 );
		if ( null === $post_id ) {
			return false;
		}
		if ( $post_id ) {
			return current_user_can( 'edit_post', $post_id );
		}
		return current_user_can( 'edit_posts' ) || current_user_can( 'edit_pages' ) || current_user_can( 'edit_theme_options' );
	}

	/**
	 * Return only normalized playback data and effective global appearance.
	 * The source adapter performs attachment and parent read-capability checks.
	 * No remote URL is fetched, no writes occur, and private responses are not cached.
	 *
	 * @param \WP_REST_Request $request Native REST request.
	 * @return \WP_REST_Response|\WP_Error
	 */
	public static function preview_single( \WP_REST_Request $request ): \WP_REST_Response|\WP_Error {
		if ( strlen( $request->get_body() ) > self::MAX_PREVIEW_BYTES ) {
			return new \WP_Error( 'djroxyplayer_preview_size', __( 'Preview request is too large.', 'djroxyplayer-lite' ), array( 'status' => 413 ) );
		}
		$attributes = $request->get_param( 'attributes' );
		if ( ! is_array( $attributes ) ) {
			return new \WP_Error( 'djroxyplayer_preview_attributes', __( 'Invalid audio preview request.', 'djroxyplayer-lite' ), array( 'status' => 400 ) );
		}

		$response = new \WP_REST_Response(
			array(
				'track'      => self::single_track( $attributes, true ),
				'appearance' => Settings::resolve(),
			)
		);
		$response->header( 'Cache-Control', 'private, no-store, max-age=0' );
		return $response;
	}

	/**
	 * Authenticated, bounded search. Only IDs and labels are returned here.
	 *
	 * @param \WP_REST_Request $request Native REST request.
	 * @return \WP_REST_Response|\WP_Error
	 */
	public static function search_playlists( \WP_REST_Request $request ): \WP_REST_Response|\WP_Error {
		if ( strlen( $request->get_body() ) > self::MAX_PREVIEW_BYTES ) {
			return new \WP_Error( 'djroxyplayer_preview_size', __( 'Preview request is too large.', 'djroxyplayer-lite' ), array( 'status' => 413 ) );
		}
		$page   = $request->get_param( 'page' );
		$page   = is_int( $page ) ? min( Playlist_Repository::MAX_PAGE_NUMBER, max( 1, $page ) ) : 1;
		$search = $request->get_param( 'search' );
		$search = is_string( $search ) ? mb_substr( sanitize_text_field( $search ), 0, Playlist_Repository::MAX_SEARCH_LENGTH ) : '';
		$rows   = ( new Playlist_Repository() )->list_page( $page, Playlist_Repository::PAGE_SIZE, $search );
		if ( is_wp_error( $rows ) ) {
			return new \WP_Error( 'djroxyplayer_playlist_search', __( 'Could not load playlists.', 'djroxyplayer-lite' ), array( 'status' => 500 ) );
		}
		$items = array_map(
			static fn( array $row ): array => array(
				'id'   => (int) $row['id'],
				'name' => sanitize_text_field( $row['name'] ),
			),
			$rows
		);
		return self::private_response(
			array(
				'items'   => $items,
				'page'    => $page,
				'hasMore' => $page < Playlist_Repository::MAX_PAGE_NUMBER && count( $items ) === Playlist_Repository::PAGE_SIZE,
			)
		);
	}

	/**
	 * The selected playlist is resolved without creating or changing any records.
	 *
	 * @param \WP_REST_Request $request Native REST request.
	 * @return \WP_REST_Response|\WP_Error
	 */
	public static function preview_playlist( \WP_REST_Request $request ): \WP_REST_Response|\WP_Error {
		if ( strlen( $request->get_body() ) > self::MAX_PREVIEW_BYTES ) {
			return new \WP_Error( 'djroxyplayer_preview_size', __( 'Preview request is too large.', 'djroxyplayer-lite' ), array( 'status' => 413 ) );
		}
		$id = self::id( $request->get_param( 'playlistId' ) );
		if ( ! $id ) {
			return new \WP_Error( 'djroxyplayer_missing_playlist', __( 'Select an existing playlist.', 'djroxyplayer-lite' ), array( 'status' => 400 ) );
		}
		$collection = ( new Engine_Source() )->playlist( $id, true );
		if ( is_wp_error( $collection ) ) {
			$status = 'djroxyplayer_missing_playlist' === $collection->get_error_code() ? 404 : 422;
			return new \WP_Error( $collection->get_error_code(), $collection->get_error_message(), array( 'status' => $status ) );
		}
		$collection['durationLabel'] = Playlist_Admin::duration( $collection['summary'] );
		return self::private_response(
			array(
				'collection' => $collection,
				'appearance' => Settings::resolve(),
			)
		);
	}

	/**
	 * Return preview data in a private, non-cacheable REST response.
	 *
	 * @param array $data Normalized private response data.
	 * @return \WP_REST_Response
	 */
	private static function private_response( array $data ): \WP_REST_Response {
		$response = new \WP_REST_Response( $data );
		$response->header( 'Cache-Control', 'private, no-store, max-age=0' );
		return $response;
	}
}
