<?php
/**
 * Native WordPress menu registration.
 *
 * @package RoxyPlayer
 */

namespace RoxyPlayer;

defined( 'ABSPATH' ) || exit;

/**
 * Registers only the two approved menu destinations.
 */
final class Admin_Menu {

	/**
	 * Register the approved menu structure and supplied logo.
	 *
	 * @param string $plugin_file Main plugin file.
	 * @return void
	 */
	public static function register( string $plugin_file ): void {
		$playlists = __( 'Playlists', 'roxyplayer-lite' );
		$settings  = __( 'Settings', 'roxyplayer-lite' );

		$hook = add_menu_page(
			$playlists,
			'RoxyPlayer',
			'manage_options',
			'roxyplayer',
			array( self::class, 'playlists' ),
			plugins_url( 'assets/menu-icon.svg', $plugin_file )
		);

		Playlist_Admin::assets( $hook, $plugin_file );

		add_submenu_page( 'roxyplayer', $playlists, $playlists, 'manage_options', 'roxyplayer', array( self::class, 'playlists' ) );
		add_submenu_page( 'roxyplayer', $settings, $settings, 'manage_options', 'roxyplayer-settings', array( self::class, 'settings' ) );
	}

	/**
	 * Render the approved Playlist Manager.
	 *
	 * @return void
	 */
	public static function playlists(): void {
		Playlist_Admin::render();
	}

	/**
	 * Development-only landing screen; approved Design Studio is RP-04.
	 *
	 * @return void
	 */
	public static function settings(): void {
		self::foundation_screen( __( 'Settings', 'roxyplayer-lite' ) );
	}

	/**
	 * Display a native, clearly identified foundation status.
	 *
	 * @param string $title Approved screen title.
	 * @return void
	 */
	private static function foundation_screen( string $title ): void {
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_die( esc_html__( 'You do not have permission to access this screen.', 'roxyplayer-lite' ) );
		}

		echo '<div class="wrap"><h1>' . esc_html( $title ) . '</h1>';
		wp_admin_notice(
			esc_html__( 'Development build. The approved Settings Design Studio is not yet implemented.', 'roxyplayer-lite' ),
			array( 'type' => 'info' )
		);
		echo '</div>';
	}
}
