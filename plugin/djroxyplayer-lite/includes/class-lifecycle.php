<?php
/**
 * WordPress activation, migration and uninstall integration.
 *
 * @package DJRoxyPlayer
 */

namespace DJRoxyPlayer;

use WP_Error;
use WP_Site;

defined( 'ABSPATH' ) || exit;

/**
 * Preserves all existing data unless uninstall has been explicitly opted in.
 */
final class Lifecycle {

	/**
	 * Install the current site or every site in the activated network.
	 *
	 * @param bool $network_wide Whether this is a network activation.
	 * @return void
	 */
	public static function activate( bool $network_wide = false ): void {
		$result = self::for_sites(
			static function (): true|WP_Error {
				return Legacy_Migration::legacy_active() ?
					new WP_Error( 'djroxyplayer_legacy_active', __( 'Deactivate RoxyPlayer Lite on all affected sites before activating DJRoxy Player Lite.', 'djroxyplayer-lite' ) ) : true;
			},
			$network_wide
		);
		if ( ! is_wp_error( $result ) ) {
			$result = self::for_sites( array( Schema::class, 'install' ), $network_wide );
		}
		if ( is_wp_error( $result ) ) {
			wp_die( esc_html( $result->get_error_message() ) );
		}
	}

	/**
	 * Upgrade on authorized admin requests only when the schema version changes.
	 *
	 * @return void
	 */
	public static function maybe_upgrade(): void {
		if ( ! current_user_can( 'manage_options' ) ) {
			return;
		}

		$installed = (int) get_option( Schema::OPTION, 0 );
		if ( Schema::VERSION === $installed ) {
			return;
		}

		$result = Schema::install();
		if ( is_wp_error( $result ) ) {
			add_action(
				'admin_notices',
				static function () use ( $result ): void {
					$screen = get_current_screen();
					if ( ! $screen || ! in_array( $screen->id, array( 'toplevel_page_djroxyplayer', 'djroxyplayer_page_djroxyplayer-settings', 'djroxyplayer_page_djroxyplayer-waveforms' ), true ) ) {
						return;
					}
					wp_admin_notice( esc_html( $result->get_error_message() ), array( 'type' => 'error' ) );
				}
			);
		}
	}

	/**
	 * Provision a new site only if this plugin is network-active.
	 *
	 * @param WP_Site $site        Newly initialized site.
	 * @param string  $plugin_file Plugin basename.
	 * @return void
	 */
	public static function initialize_network_site( WP_Site $site, string $plugin_file ): void {
		$active = get_network_option( (int) $site->network_id, 'active_sitewide_plugins', array() );
		if ( ! isset( $active[ $plugin_file ] ) ) {
			return;
		}

		if ( ! switch_to_blog( (int) $site->blog_id ) ) {
			return;
		}
		try {
			// A failed initialization leaves the version unset; the next authorized
			// admin request will retry and report the installation error.
			Schema::install();
		} finally {
			restore_current_blog();
		}
	}

	/**
	 * Safely remove explicitly opted-in data, retaining newer/shared schemas.
	 *
	 * @return void
	 */
	public static function uninstall(): void {
		// Conservative protection for the planned companion edition. Its final
		// shared-data ownership contract will be established before Pro ships.
		if ( file_exists( WP_PLUGIN_DIR . '/djroxyplayer-pro/djroxyplayer-pro.php' ) || file_exists( WP_PLUGIN_DIR . '/roxyplayer-pro/roxyplayer-pro.php' ) || Legacy_Migration::legacy_active() ) {
			return;
		}

		$result = self::for_sites(
			static function (): true|WP_Error {
				if ( ! Settings::should_delete() || ! Schema::available() ) {
					return true;
				}

				if ( ! Schema::drop() ) {
					return new WP_Error( 'djroxyplayer_uninstall_failed', __( 'DJRoxy Player could not remove its database tables.', 'djroxyplayer-lite' ) );
				}

				Waveforms::delete_owned_data();
				delete_option( Settings::OPTION );
				delete_option( Settings::DELETE_OPTION );
				delete_option( Schema::OPTION );

				return true;
			},
			is_multisite(),
			true
		);
		if ( is_wp_error( $result ) ) {
			// DDL cannot be rolled back across sites. Stop plugin removal
			// visibly rather than silently claim an opted-in cleanup succeeded.
			wp_die( esc_html( $result->get_error_message() ) );
		}
	}

	/**
	 * Process sites in bounded pages and always restore the original site context.
	 *
	 * @param callable $operation    Site-local operation.
	 * @param bool     $network_wide Whether to iterate all sites.
	 * @param bool     $all_networks Whether cleanup must traverse all networks.
	 * @return true|WP_Error Operation result.
	 */
	private static function for_sites( callable $operation, bool $network_wide, bool $all_networks = false ): true|WP_Error {
		if ( ! is_multisite() || ! $network_wide ) {
			return $operation();
		}

		$offset = 0;
		$limit  = 100;

		do {
			$args = array(
				'fields'  => 'ids',
				'number'  => $limit,
				'offset'  => $offset,
				'orderby' => 'id',
				'order'   => 'ASC',
			);
			// Network activation is local; uninstall removes shared plugin files
			// across the installation, honoring every site's existing opt-in.
			if ( ! $all_networks ) {
				$args['network_id'] = get_current_network_id();
			}
			$site_ids = get_sites( $args );

			foreach ( $site_ids as $site_id ) {
				if ( ! switch_to_blog( (int) $site_id ) ) {
					return new WP_Error( 'djroxyplayer_site_context', __( 'DJRoxy Player could not enter the required site context. No further sites were changed.', 'djroxyplayer-lite' ) );
				}
				try {
					$result = $operation();
				} finally {
					restore_current_blog();
				}

				if ( is_wp_error( $result ) ) {
					return $result;
				}
			}

			$count   = count( $site_ids );
			$offset += $count;
		} while ( $count === $limit );

		return true;
	}
}
