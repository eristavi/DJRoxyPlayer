<?php
/**
 * Native global appearance administration.
 *
 * @package DJRoxyPlayer
 */

namespace DJRoxyPlayer;

defined( 'ABSPATH' ) || exit;

/** Own the native Design Studio registration, validation and rendering. */
final class Settings_Admin {

	public const GROUP = 'djroxyplayer_global_settings';

	/**
	 * Register native Settings API hooks.
	 *
	 * @return void
	 */
	public static function register(): void {
		add_action( 'admin_init', array( self::class, 'register_options' ) );
	}

	/** Native options.php supplies the nonce, capability gate and save redirect. */
	public static function register_options(): void {
		// Native options.php rejects an unregistered settings group. Keep
		// newer shared settings and the uninstall preference untouched.
		if ( ! Schema::available() ) {
			return;
		}
		register_setting(
			self::GROUP,
			Settings::OPTION,
			array(
				'type'              => 'array',
				'sanitize_callback' => array( self::class, 'sanitize_appearance' ),
				'show_in_rest'      => false,
			)
		);
		register_setting(
			self::GROUP,
			Settings::DELETE_OPTION,
			array(
				'type'              => 'integer',
				'sanitize_callback' => array( self::class, 'sanitize_delete' ),
				'show_in_rest'      => false,
			)
		);
	}

	/**
	 * Convert the native form's typed fields and reject incomplete/invalid saves.
	 *
	 * @param mixed $input Submitted native Settings API value.
	 * @return array
	 */
	public static function sanitize_appearance( mixed $input ): array {
		$current = Settings::read();
		$input   = is_array( $input ) ? $input : array();
		foreach ( array( 'waveHeight', 'cornerRadius' ) as $key ) {
			if ( isset( $input[ $key ] ) && is_string( $input[ $key ] ) && preg_match( '/^[0-9]{1,3}$/D', $input[ $key ] ) ) {
				$input[ $key ] = (int) $input[ $key ];
			}
		}
		foreach ( array( 'showArtwork', 'showBranding' ) as $key ) {
			if ( isset( $input[ $key ] ) && in_array( $input[ $key ], array( '0', '1', 0, 1 ), true ) ) {
				$input[ $key ] = in_array( $input[ $key ], array( '1', 1 ), true );
			}
		}
		$valid = Settings::sanitize_overrides( $input );
		if ( count( $valid ) !== count( Settings::DEFAULTS ) ) {
			add_settings_error( Settings::OPTION, 'djroxyplayer_invalid_appearance', __( 'Appearance settings were invalid or incomplete. The previous appearance was retained.', 'djroxyplayer-lite' ) );
			return $current;
		}

		// Unknown stored edition keys are not accepted from the public form.
		return array_replace( array_diff_key( $current, Settings::DEFAULTS ), $valid );
	}

	/**
	 * Require a deliberate opt-in; absent or invalid input cannot enable deletion.
	 *
	 * @param mixed $input Submitted native Settings API value.
	 * @return int
	 */
	public static function sanitize_delete( mixed $input ): int {
		if ( in_array( $input, array( '1', 1, true ), true ) ) {
			return 1;
		}
		if ( in_array( $input, array( '0', 0, false ), true ) ) {
			return 0;
		}
		add_settings_error( Settings::DELETE_OPTION, 'djroxyplayer_invalid_delete', __( 'The uninstall preference was invalid and has not been changed.', 'djroxyplayer-lite' ) );
		return Settings::should_delete() ? 1 : 0;
	}

	/**
	 * Enqueue the shared engine and isolated studio only on the Settings screen.
	 *
	 * @param string $hook        Current WordPress administration screen hook.
	 * @param string $plugin_file Main plugin entry file used to resolve asset URLs.
	 * @return void
	 */
	public static function assets( string $hook, string $plugin_file ): void {
		add_action(
			'admin_enqueue_scripts',
			static function ( string $screen ) use ( $hook, $plugin_file ): void {
				if ( $screen !== $hook ) {
					return;
				}
				Admin_Menu::enqueue_common_assets( $plugin_file );
				Engine::register();
				Messages::enqueue();
				wp_enqueue_style( Engine::STYLE );
				wp_enqueue_style( 'djroxyplayer-settings', plugins_url( 'assets/settings.css', $plugin_file ), array( Admin_Menu::STYLE, Engine::STYLE ), Engine::VERSION );
				// The studio imports the very same shared engine ES module.
				wp_enqueue_script_module( 'djroxyplayer/settings', plugins_url( 'assets/settings.js', $plugin_file ), array(), Engine::VERSION, array( 'in_footer' => true ) );
			}
		);
	}

	/**
	 * Render the authorized Design Studio using persisted appearance settings.
	 *
	 * @return void
	 */
	public static function render(): void {
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_die( esc_html__( 'You do not have permission to access this screen.', 'djroxyplayer-lite' ) );
		}

		$appearance = Settings::resolve();
		$delete     = Settings::should_delete();
		$brand      = plugins_url( 'assets/brand.svg', dirname( __DIR__ ) . '/djroxyplayer-lite.php' );
		$config     = wp_json_encode(
			array(
				'appearance' => $appearance,
				'defaults'   => Settings::DEFAULTS,
				'popupUrl'   => Engine::popup_url(),
			),
			JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT
		);
		require dirname( __DIR__ ) . '/views/settings.php';
	}
}
