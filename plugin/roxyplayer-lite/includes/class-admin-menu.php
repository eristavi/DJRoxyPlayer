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
		$settings_hook = add_submenu_page( 'roxyplayer', $settings, $settings, 'manage_options', 'roxyplayer-settings', array( self::class, 'settings' ) );
		if ( $settings_hook ) {
			Settings_Admin::assets( $settings_hook, $plugin_file );
		}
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
	 * Render the approved Settings Design Studio.
	 *
	 * @return void
	 */
	public static function settings(): void {
		Settings_Admin::render();
	}
}
