<?php
/**
 * Independent receiver document. It has no theme or third-party UI.
 *
 * @package DJRoxyPlayer
 */

namespace DJRoxyPlayer;

defined( 'ABSPATH' ) || exit;
?>
<!doctype html>
<html <?php language_attributes(); ?>>
<head>
	<meta charset="UTF-8">
	<meta name="viewport" content="width=device-width, initial-scale=1">
	<meta name="theme-color" content="#17191d">
	<meta name="color-scheme" content="dark">
	<meta name="robots" content="noindex,nofollow">
	<title><?php esc_html_e( 'DJRoxy Player', 'djroxyplayer-lite' ); ?></title>
	<link rel="icon" type="image/svg+xml" href="<?php echo esc_url( plugins_url( 'assets/brand.svg', dirname( __DIR__ ) . '/djroxyplayer-lite.php' ) ); ?>">
	<?php wp_print_styles( Engine::STYLE ); ?>
</head>
<body class="djroxyplayer-engine djroxyplayer-popout" data-djroxyplayer-window>
	<div class="djroxyplayer-popup-shell">
		<div class="djroxyplayer-popup-caption">
			<span><img src="<?php echo esc_url( plugins_url( 'assets/brand.svg', dirname( __DIR__ ) . '/djroxyplayer-lite.php' ) ); ?>" width="17" height="17" alt=""><strong data-djroxyplayer-caption data-djroxyplayer-playlist-label="<?php esc_attr_e( 'Playlist', 'djroxyplayer-lite' ); ?>" data-djroxyplayer-track-label="<?php esc_attr_e( 'Audio recording', 'djroxyplayer-lite' ); ?>"><?php esc_html_e( 'DJRoxy Player', 'djroxyplayer-lite' ); ?></strong></span>
		</div>
		<div class="djroxyplayer-player djroxyplayer-popup-player" data-djroxyplayer-deck>
			<p class="djroxyplayer-waiting" role="status"><?php esc_html_e( 'Waiting for audio. Open a recording or playlist from the website.', 'djroxyplayer-lite' ); ?></p>
		</div>
	</div>
	<?php
	Messages::print_catalog();
	// Use the native script tag helper in this standalone document; no theme hooks or third-party asset queues.
	wp_print_script_tag(
		array(
			'type' => 'module',
			'src'  => add_query_arg( 'ver', Engine::VERSION, plugins_url( 'assets/engine.js', dirname( __DIR__ ) . '/djroxyplayer-lite.php' ) ),
		)
	);
	?>
</body>
</html>
