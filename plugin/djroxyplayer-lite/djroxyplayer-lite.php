<?php
/**
 * Plugin Name: DJRoxy Player Lite
 * Description: WordPress-native audio playlists, shared player engine, global appearance settings and native Single, Playlist and Pop-out Player blocks.
 * Version: 1.1.3
 * Requires at least: 6.9
 * Requires PHP: 8.3
 * Author: Revaz Eristavi
 * Author URI: https://djroxy.com/
 * License: GPL-2.0-or-later
 * License URI: https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain: djroxyplayer-lite
 *
 * @package DJRoxyPlayer
 */

namespace DJRoxyPlayer;

defined( 'ABSPATH' ) || exit;

require_once __DIR__ . '/includes/class-contract.php';
require_once __DIR__ . '/includes/class-messages.php';
require_once __DIR__ . '/includes/class-settings.php';
require_once __DIR__ . '/includes/class-schema.php';
require_once __DIR__ . '/includes/class-legacy-migration.php';
require_once __DIR__ . '/includes/class-lifecycle.php';
require_once __DIR__ . '/includes/class-playlist-transaction.php';
require_once __DIR__ . '/includes/class-playlist-repository.php';
require_once __DIR__ . '/includes/class-playlist-writer.php';
require_once __DIR__ . '/includes/class-playlist-admin.php';
require_once __DIR__ . '/includes/class-admin-menu.php';
require_once __DIR__ . '/includes/class-settings-admin.php';

require_once __DIR__ . '/includes/class-engine-source.php';
require_once __DIR__ . '/includes/class-waveforms.php';
require_once __DIR__ . '/includes/class-waveform-import.php';
require_once __DIR__ . '/includes/class-waveform-queue.php';
require_once __DIR__ . '/includes/class-waveform-admin.php';
require_once __DIR__ . '/includes/class-engine.php';
require_once __DIR__ . '/includes/class-blocks.php';

register_activation_hook( __FILE__, array( Lifecycle::class, 'activate' ) );

if ( Legacy_Migration::legacy_active() ) {
	add_action(
		'admin_notices',
		static function (): void {
			wp_admin_notice( esc_html__( 'Deactivate RoxyPlayer Lite before activating DJRoxy Player Lite. No data has been migrated.', 'djroxyplayer-lite' ), array( 'type' => 'error' ) );
		}
	);
	return;
}

Engine_Source::register_cache_hooks();
Playlist_Admin::register();
Settings_Admin::register();
Waveforms::register();
Waveform_Admin::register();
Waveform_Queue::register( __FILE__ );

add_action( 'init', array( Blocks::class, 'register' ) );
add_action( 'rest_api_init', array( Blocks::class, 'rest_routes' ) );
add_filter( 'query_vars', array( Engine::class, 'query_vars' ) );
add_action( 'template_redirect', array( Engine::class, 'maybe_popup' ), 0 );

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
// temporary server storage. Persistent data must be retained.
