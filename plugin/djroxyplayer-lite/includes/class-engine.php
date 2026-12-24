<?php
/**
 * Shared player renderer and independent window.
 *
 * @package DJRoxyPlayer
 */

namespace DJRoxyPlayer;

defined( 'ABSPATH' ) || exit;

/**
 * Shared rendering contract for the Settings Studio and Gutenberg players.
 */
final class Engine {

	public const VERSION = Contract::RELEASE_VERSION;
	public const STYLE   = 'djroxyplayer-engine';
	public const MODULE  = 'djroxyplayer/engine';

	/**
	 * Plugin file used for native asset URL resolution.
	 *
	 * @return string Plugin entry point.
	 */
	private static function plugin_file(): string {
		return dirname( __DIR__ ) . '/djroxyplayer-lite.php';
	}

	/**
	 * Register owned assets without loading them on unrelated pages.
	 *
	 * @return void
	 */
	public static function register(): void {
		wp_register_style( self::STYLE, plugins_url( 'assets/engine.css', self::plugin_file() ), array(), self::VERSION );
		wp_register_script_module(
			self::MODULE,
			plugins_url( 'assets/engine.js', self::plugin_file() ),
			array(),
			self::VERSION,
			array( 'in_footer' => true )
		);
	}

	/**
	 * Enqueue assets only when a caller renders the actual player.
	 *
	 * @param int|null $count Known playlist track count, or null for a dynamic mount.
	 * @return void
	 */
	public static function enqueue( ?int $count = null ): void {
		self::register();
		Messages::enqueue( $count );
		wp_enqueue_style( self::STYLE );
		wp_enqueue_script_module( self::MODULE );
	}

	/**
	 * Return the native, same-site receiver route.
	 *
	 * @return string Pop-out URL.
	 */
	public static function popup_url(): string {
		return add_query_arg( 'djroxyplayer_window', '1', home_url( '/' ) );
	}

	/**
	 * Render one player, without introducing a shortcode, public playlist endpoint or new menu.
	 *
	 * @param array $collection Normalized Engine_Source collection.
	 * @param array $appearance Sparse validated appearance overrides supplied by the caller.
	 * @return string Owned markup, with inert JSON configuration.
	 */
	public static function render( array $collection, array $appearance = array() ): string {
		self::enqueue( count( $collection['tracks'] ?? array() ) );

		$config = self::configuration( $collection, $appearance );
		$json   = wp_json_encode( $config, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT );

		if ( false === $json ) {
			return '<p>' . esc_html__( 'Audio unavailable.', 'djroxyplayer-lite' ) . '</p>';
		}

		// JSON_HEX_* protects this inert data element, including closing script tags.
		// phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- The configuration is safely JSON encoded above.
		return '<div class="djroxyplayer-engine" data-djroxyplayer-engine><div class="djroxyplayer-player" data-djroxyplayer-deck></div><script type="application/json" data-djroxyplayer-config>' . $json . '</script></div>';
	}

	/**
	 * The embedded and launcher-only blocks use the same normalized source data.
	 *
	 * @param array $collection Normalized source collection.
	 * @param array $appearance Validated appearance overrides.
	 * @return array
	 */
	private static function configuration( array $collection, array $appearance ): array {
		return array(
			'playlist'   => ! empty( $collection['playlist'] ),
			'playlistId' => (int) ( $collection['playlistId'] ?? 0 ),
			'name'       => sanitize_text_field( $collection['name'] ?? '' ),
			'tracks'     => array_values( $collection['tracks'] ?? array() ),
			'appearance' => Settings::resolve( $appearance ),
			'popupUrl'   => self::popup_url(),
			'shuffle'    => ! empty( $collection['shuffle'] ),
			'showName'   => $collection['showName'] ?? true,
			'showCover'  => $collection['showCover'] ?? true,
			'cover'      => $collection['cover'] ?? '',
		);
	}

	/**
	 * Launcher-only markup: inert source configuration and an owned mount point.
	 *
	 * @param array $collection Normalized source collection.
	 * @param array $appearance Validated appearance overrides.
	 * @param array $launcher   Normalized launcher presentation options.
	 * @return string
	 */
	public static function render_launcher( array $collection, array $appearance, array $launcher ): string {
		self::enqueue( count( $collection['tracks'] ?? array() ) );
		$config             = self::configuration( $collection, $appearance );
		$config['launcher'] = $launcher;
		$json               = wp_json_encode( $config, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT );
		if ( false === $json ) {
			return '<p>' . esc_html__( 'Audio unavailable.', 'djroxyplayer-lite' ) . '</p>';
		}
		// phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- JSON_HEX_* above safely encodes the inert data.
		return '<div class="djroxyplayer-launcher" data-djroxyplayer-launcher><div data-djroxyplayer-launcher-view><p role="status">' .
			esc_html__( 'Loading player…', 'djroxyplayer-lite' ) . '</p></div><noscript><p>' .
			esc_html__( 'JavaScript is required to open the independent player.', 'djroxyplayer-lite' ) .
			'</p></noscript><script type="application/json" data-djroxyplayer-launcher-config>' . $json . '</script></div>';
	}

	/**
	 * Add an isolated, read-only native query route.
	 *
	 * @param array $vars Public query variables.
	 * @return array Query variables.
	 */
	public static function query_vars( array $vars ): array {
		$vars[] = 'djroxyplayer_window';
		$vars[] = 'roxyplayer_window';
		return $vars;
	}

	/**
	 * Serve only the receiver shell, not a public API exposing private playlists.
	 *
	 * @return void
	 */
	public static function maybe_popup(): void {
		if ( '1' !== get_query_var( 'djroxyplayer_window' ) && '1' !== get_query_var( 'roxyplayer_window' ) ) {
			return;
		}

		status_header( 200 );
		nocache_headers();
		header( 'Content-Type: text/html; charset=UTF-8' );
		header( 'Referrer-Policy: no-referrer' );
		send_frame_options_header();
		self::register();
		require dirname( __DIR__ ) . '/views/popout.php';
		exit;
	}
}
