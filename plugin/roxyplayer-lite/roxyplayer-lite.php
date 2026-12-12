<?php
/**
 * Plugin Name: RoxyPlayer Lite
 * Description: WordPress-native audio playlist management and player foundation.
 * Version: 0.0.2
 * Requires at least: 6.9
 * Requires PHP: 8.3
 * Author: Revaz Eristavi
 * License: GPL-2.0-or-later
 * License URI: https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain: roxyplayer-lite
 *
 * @package RoxyPlayer
 */

namespace RoxyPlayer;

defined( 'ABSPATH' ) || exit;

require_once __DIR__ . '/includes/class-settings.php';
require_once __DIR__ . '/includes/class-schema.php';
require_once __DIR__ . '/includes/class-lifecycle.php';
require_once __DIR__ . '/includes/class-playlist-repository.php';
require_once __DIR__ . '/includes/class-playlist-writer.php';
require_once __DIR__ . '/includes/class-playlist-admin.php';
require_once __DIR__ . '/includes/class-admin-menu.php';

Playlist_Admin::register();

register_activation_hook( __FILE__, array( Lifecycle::class, 'activate' ) );
add_action( 'admin_init', array( Lifecycle::class, 'maybe_upgrade' ) );

add_action(
	'admin_menu',
	static function (): void {
		Admin_Menu::register( __FILE__ );
	}
);

add_action(
	'wp_initialize_site',
	static function ( \WP_Site $site ): void {
		Lifecycle::initialize_network_site( $site, plugin_basename( __FILE__ ) );
	},
	100
);

// No deactivation work is necessary: this version has no scheduled tasks,
// temporary storage or frontend assets. Persistent data must be retained.
