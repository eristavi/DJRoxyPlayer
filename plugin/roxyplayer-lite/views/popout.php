<?php
/**
 * Independent receiver document. It has no theme or third-party UI.
 *
 * @package RoxyPlayer
 */

namespace RoxyPlayer;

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
	<title><?php esc_html_e( 'Roxy Player', 'roxyplayer-lite' ); ?></title>
	<link rel="icon" type="image/svg+xml" href="<?php echo esc_url( plugins_url( 'assets/brand.svg', dirname( __DIR__ ) . '/roxyplayer-lite.php' ) ); ?>">
	<?php wp_print_styles( Engine::STYLE ); ?>
</head>
<body class="roxyplayer-engine roxyplayer-popout" data-roxyplayer-window>
	<div class="roxyplayer-popup-shell">
		<div class="roxyplayer-popup-caption">
			<span><img src="<?php echo esc_url( plugins_url( 'assets/brand.svg', dirname( __DIR__ ) . '/roxyplayer-lite.php' ) ); ?>" width="17" height="17" alt=""><strong><?php esc_html_e( 'Roxy Player', 'roxyplayer-lite' ); ?></strong></span>
			<button class="roxyplayer-icon-btn" type="button" data-roxyplayer-load><?php esc_html_e( 'Load audio', 'roxyplayer-lite' ); ?></button>
			<input type="file" accept="audio/*,.mp3,.flac,.wav,.m4a,.ogg,.aac,.opus" multiple hidden data-roxyplayer-files>
		</div>
		<div class="roxyplayer-player roxyplayer-popup-player" data-roxyplayer-deck>
			<p class="roxyplayer-waiting" role="status"><?php esc_html_e( 'Waiting for audio. Select a recording or open a player.', 'roxyplayer-lite' ); ?></p>
		</div>
	</div>
	<?php
	// Use the native script tag helper in this standalone document; no theme hooks or third-party asset queues.
	// phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Core creates and escapes the script tag attributes.
	echo wp_get_script_tag(
		array(
			'type' => 'module',
			'src'  => add_query_arg( 'ver', Engine::VERSION, plugins_url( 'assets/engine.js', dirname( __DIR__ ) . '/roxyplayer-lite.php' ) ),
		)
	);
	?>
</body>
</html>
