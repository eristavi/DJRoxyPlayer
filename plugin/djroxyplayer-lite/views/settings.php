<?php
/**
 * Approved Baseline 01 Design Studio, in the native WordPress admin.
 *
 * @package DJRoxyPlayer
 */

namespace DJRoxyPlayer;

defined( 'ABSPATH' ) || exit;

$djroxyplayer_field_name = static fn( string $djroxyplayer_key ): string => Settings::OPTION . '[' . $djroxyplayer_key . ']';

// Only fixed, authored SVG paths are rendered by this helper.
$djroxyplayer_icons = array(
	'moon'    => '<path d="M20 15.4A9 9 0 0 1 8.6 4a9 9 0 1 0 11.4 11.4Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>',
	'sun'     => '<circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2" stroke="currentColor" fill="none" stroke-width="1.6" stroke-linecap="round"/>',
	'monitor' => '<rect x="3" y="4" width="18" height="13" rx="2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8 21h8m-4-4v4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
	'check'   => '<path d="m5 12 4 4L19 6" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>',
	'plus'    => '<path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
	'popout'  => '<path d="M14 4h6v6m0-6-9 9m7-1v7a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h7" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>',
	'info'    => '<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M12 11v5m0-8v.1" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
	'sliders' => '<path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="8" cy="7" r="2" fill="white" stroke="currentColor"/><circle cx="16" cy="12" r="2" fill="white" stroke="currentColor"/><circle cx="10" cy="17" r="2" fill="white" stroke="currentColor"/>',
);
$djroxyplayer_icon  = static function ( string $name ) use ( $djroxyplayer_icons ): void {
	// The fragment is authored locally; restrict its elements and attributes as defense in depth.
	$paint = array(
		'fill'            => true,
		'stroke'          => true,
		'stroke-width'    => true,
		'stroke-linecap'  => true,
		'stroke-linejoin' => true,
	);
	echo '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">';
	echo wp_kses(
		$djroxyplayer_icons[ $name ] ?? '',
		array(
			'path'   => $paint + array( 'd' => true ),
			'circle' => $paint + array(
				'cx' => true,
				'cy' => true,
				'r'  => true,
			),
			'rect'   => $paint + array(
				'x'      => true,
				'y'      => true,
				'width'  => true,
				'height' => true,
				'rx'     => true,
			),
		)
	);
	echo '</svg>';
};

$djroxyplayer_segments = static function ( string $djroxyplayer_key, string $djroxyplayer_label, array $choices ) use ( $appearance, $djroxyplayer_field_name, $djroxyplayer_icon ): void {
	?>
	<fieldset class="djroxyplayer-studio-setting">
		<legend class="djroxyplayer-studio-label"><?php echo esc_html( $djroxyplayer_label ); ?></legend>
		<div class="djroxyplayer-studio-segments">
			<?php foreach ( $choices as $value => $choice ) : ?>
				<label class="djroxyplayer-studio-segment">
					<input class="djroxyplayer-studio-visually-hidden" type="radio" name="<?php echo esc_attr( $djroxyplayer_field_name( $djroxyplayer_key ) ); ?>" value="<?php echo esc_attr( $value ); ?>" data-djroxyplayer-field="<?php echo esc_attr( $djroxyplayer_key ); ?>" <?php checked( $appearance[ $djroxyplayer_key ], $value ); ?>>
					<span>
					<?php
					if ( ! empty( $choice[1] ) ) {
						$djroxyplayer_icon( $choice[1] ); }
					?>
					<?php echo esc_html( $choice[0] ); ?></span>
				</label>
			<?php endforeach; ?>
		</div>
	</fieldset>
	<?php
};
$djroxyplayer_swatches = array(
	'#F6CB49' => __( 'Gold', 'djroxyplayer-lite' ),
	'#FF865E' => __( 'Coral', 'djroxyplayer-lite' ),
	'#6D9CFF' => __( 'Blue', 'djroxyplayer-lite' ),
	'#5ECAA7' => __( 'Mint', 'djroxyplayer-lite' ),
	'#C09BFA' => __( 'Lavender', 'djroxyplayer-lite' ),
);
?>
<div class="wrap djroxyplayer-settings djroxyplayer-admin" data-djroxyplayer-studio>
	<div class="djroxyplayer-studio-brand"><img src="<?php echo esc_url( $brand ); ?>" width="38" height="38" alt=""><strong>DJRoxy Player</strong></div>
	<nav class="djroxyplayer-studio-tabs" aria-label="<?php esc_attr_e( 'DJRoxy Player navigation', 'djroxyplayer-lite' ); ?>">
		<a href="<?php echo esc_url( admin_url( 'admin.php?page=djroxyplayer' ) ); ?>"><?php esc_html_e( 'Playlists', 'djroxyplayer-lite' ); ?></a>
		<a href="<?php echo esc_url( admin_url( 'admin.php?page=djroxyplayer-settings' ) ); ?>" aria-current="page"><?php esc_html_e( 'Settings', 'djroxyplayer-lite' ); ?></a>
	</nav>
	<?php settings_errors(); ?>
	<div class="djroxyplayer-studio-intro">
		<div>
			<div class="djroxyplayer-studio-eyebrow"><?php esc_html_e( 'Design studio / 02', 'djroxyplayer-lite' ); ?></div>
			<h1><?php esc_html_e( 'Simply beautiful audio.', 'djroxyplayer-lite' ); ?></h1>
			<p><?php esc_html_e( 'Three ways to listen. One visual identity. Make it yours.', 'djroxyplayer-lite' ); ?></p>
		</div>
		<span class="djroxyplayer-studio-demo-tag"><?php $djroxyplayer_icon( 'info' ); ?><?php esc_html_e( 'Live previews · Demo audio', 'djroxyplayer-lite' ); ?></span>
	</div>

	<form action="<?php echo esc_url( admin_url( 'options.php' ) ); ?>" method="post" data-djroxyplayer-settings-form>
		<?php settings_fields( Settings_Admin::GROUP ); ?>
		<div class="djroxyplayer-studio-grid">
			<div class="djroxyplayer-studio-examples">
				<section class="djroxyplayer-studio-example" aria-labelledby="djroxyplayer-studio-single-title">
					<div class="djroxyplayer-studio-section-title">
						<h2 id="djroxyplayer-studio-single-title"><span>01</span> <?php esc_html_e( 'Single track', 'djroxyplayer-lite' ); ?></h2>
					</div>
					<div class="djroxyplayer-engine" data-djroxyplayer-studio-player="single"><div class="djroxyplayer-player" data-djroxyplayer-deck></div></div>
				</section>
				<section class="djroxyplayer-studio-example" aria-labelledby="djroxyplayer-studio-playlist-title">
					<div class="djroxyplayer-studio-section-title">
						<h2 id="djroxyplayer-studio-playlist-title"><span>02</span> <?php esc_html_e( 'Playlist player', 'djroxyplayer-lite' ); ?></h2>
					</div>
					<div class="djroxyplayer-engine" data-djroxyplayer-studio-player="playlist"><div class="djroxyplayer-player" data-djroxyplayer-deck></div></div>
				</section>
				<section class="djroxyplayer-studio-example" aria-labelledby="djroxyplayer-studio-window-title">
					<div class="djroxyplayer-studio-section-title">
						<h2 id="djroxyplayer-studio-window-title"><span>03</span> <?php esc_html_e( 'Independent pop-out', 'djroxyplayer-lite' ); ?></h2>
						<button type="button" class="djroxyplayer-studio-open-window" data-djroxyplayer-open-window><?php $djroxyplayer_icon( 'popout' ); ?><?php esc_html_e( 'Open window', 'djroxyplayer-lite' ); ?></button>
					</div>
					<div class="djroxyplayer-studio-stage">
						<div class="djroxyplayer-studio-mode" role="group" aria-label="<?php esc_attr_e( 'Pop-out preview layout', 'djroxyplayer-lite' ); ?>">
							<button type="button" data-djroxyplayer-window-mode="single" aria-pressed="true"><?php esc_html_e( 'Single track', 'djroxyplayer-lite' ); ?></button>
							<button type="button" data-djroxyplayer-window-mode="playlist" aria-pressed="false"><?php esc_html_e( 'Playlist', 'djroxyplayer-lite' ); ?></button>
						</div>
						<div class="djroxyplayer-engine djroxyplayer-popout-preview" data-djroxyplayer-studio-player="window">
							<div class="djroxyplayer-studio-chrome"><img src="<?php echo esc_url( $brand ); ?>" width="15" height="15" alt=""><strong data-djroxyplayer-caption data-djroxyplayer-playlist-label="<?php esc_attr_e( 'Playlist', 'djroxyplayer-lite' ); ?>" data-djroxyplayer-track-label="<?php esc_attr_e( 'Audio recording', 'djroxyplayer-lite' ); ?>"><?php esc_html_e( 'DJRoxy Player', 'djroxyplayer-lite' ); ?></strong><span><?php esc_html_e( 'Window preview', 'djroxyplayer-lite' ); ?></span></div>
							<div class="djroxyplayer-player" data-djroxyplayer-deck></div>
						</div>
						<div class="djroxyplayer-studio-window-info">
							<span><?php $djroxyplayer_icon( 'popout' ); ?><?php esc_html_e( 'Independent window', 'djroxyplayer-lite' ); ?></span>
							<span><?php $djroxyplayer_icon( 'check' ); ?><?php esc_html_e( 'Same player theme', 'djroxyplayer-lite' ); ?></span>
							<span><?php $djroxyplayer_icon( 'check' ); ?><?php esc_html_e( 'No installation', 'djroxyplayer-lite' ); ?></span>
						</div>
					</div>
					<p class="djroxyplayer-studio-description"><?php esc_html_e( 'Use Open window or the pop-out icon on either player. Music can continue while you browse. Native browser controls and their colors depend on the browser.', 'djroxyplayer-lite' ); ?></p>
				</section>
				<noscript><p><?php esc_html_e( 'Live previews and the appearance reset require JavaScript. You can still change and save the settings.', 'djroxyplayer-lite' ); ?></p></noscript>
			</div>
			<aside class="djroxyplayer-studio-customizer" aria-label="<?php esc_attr_e( 'Player theme settings', 'djroxyplayer-lite' ); ?>">
				<header class="djroxyplayer-studio-custom-head">
					<h2><?php $djroxyplayer_icon( 'sliders' ); ?><?php esc_html_e( 'Appearance', 'djroxyplayer-lite' ); ?></h2>
					<button class="djroxyplayer-studio-reset" type="button" data-djroxyplayer-reset><?php esc_html_e( 'Reset', 'djroxyplayer-lite' ); ?></button>
				</header>
				<div class="djroxyplayer-studio-custom-body">
					<?php
					$djroxyplayer_theme_labels = array(
						'dark'  => array( __( 'Dark', 'djroxyplayer-lite' ), 'moon' ),
						'light' => array( __( 'Light', 'djroxyplayer-lite' ), 'sun' ),
						'auto'  => array( __( 'Auto', 'djroxyplayer-lite' ), 'monitor' ),
					);
					$djroxyplayer_segments( 'theme', __( 'Theme', 'djroxyplayer-lite' ), array_intersect_key( $djroxyplayer_theme_labels, array_fill_keys( Contract::THEMES, true ) ) );
					?>
					<fieldset class="djroxyplayer-studio-setting">
						<legend class="djroxyplayer-studio-label"><?php esc_html_e( 'Accent color', 'djroxyplayer-lite' ); ?> <output data-djroxyplayer-accent-value><?php echo esc_html( $appearance['accent'] ); ?></output></legend>
						<div class="djroxyplayer-studio-swatches">
							<?php foreach ( $djroxyplayer_swatches as $djroxyplayer_color => $djroxyplayer_label ) : ?>
								<button type="button" class="djroxyplayer-studio-swatch" style="--djroxyplayer-swatch:<?php echo esc_attr( $djroxyplayer_color ); ?>" data-djroxyplayer-swatch="<?php echo esc_attr( $djroxyplayer_color ); ?>" aria-label="<?php echo esc_attr( $djroxyplayer_label ); ?>" aria-pressed="<?php echo $appearance['accent'] === $djroxyplayer_color ? 'true' : 'false'; ?>"><?php $djroxyplayer_icon( 'check' ); ?></button>
							<?php endforeach; ?>
							<label class="djroxyplayer-studio-custom-color" title="<?php esc_attr_e( 'Custom accent', 'djroxyplayer-lite' ); ?>">
								<?php $djroxyplayer_icon( 'plus' ); ?>
								<input type="color" name="<?php echo esc_attr( $djroxyplayer_field_name( 'accent' ) ); ?>" value="<?php echo esc_attr( $appearance['accent'] ); ?>" aria-label="<?php esc_attr_e( 'Custom accent color', 'djroxyplayer-lite' ); ?>" data-djroxyplayer-field="accent">
							</label>
						</div>
					</fieldset>
					<fieldset class="djroxyplayer-studio-setting">
						<legend class="djroxyplayer-studio-label"><?php esc_html_e( 'Waveform style', 'djroxyplayer-lite' ); ?></legend>
						<div class="djroxyplayer-studio-wave-options">
							<?php
							$djroxyplayer_wave_labels = array(
								'bars'    => __( 'Bars', 'djroxyplayer-lite' ),
								'rounded' => __( 'Rounded', 'djroxyplayer-lite' ),
								'line'    => __( 'Line', 'djroxyplayer-lite' ),
							); foreach ( Contract::WAVE_STYLES as $djroxyplayer_style ) :
								?>
								<label class="djroxyplayer-studio-wave-option">
									<input type="radio" class="djroxyplayer-studio-visually-hidden" name="<?php echo esc_attr( $djroxyplayer_field_name( 'waveStyle' ) ); ?>" value="<?php echo esc_attr( $djroxyplayer_style ); ?>" data-djroxyplayer-field="waveStyle" <?php checked( $appearance['waveStyle'], $djroxyplayer_style ); ?>>
									<span><svg viewBox="0 0 40 22" aria-hidden="true" focusable="false">
																	<?php if ( 'line' === $djroxyplayer_style ) : ?>
											<path d="M0 11 4 8 8 16 12 3 16 18 20 7 24 12 28 3 32 19 36 8 40 11" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linejoin="round"/>
										<?php else : ?>
											<path d="M3 7v8m5-12v16m5-10v4m5-12v20m5-17v14m5-11v8m5-14v20m5-12v4" stroke="currentColor" stroke-width="2.5" <?php echo 'rounded' === $djroxyplayer_style ? 'stroke-linecap="round"' : ''; ?>/>
										<?php endif; ?>
									</svg><?php echo esc_html( $djroxyplayer_wave_labels[ $djroxyplayer_style ] ?? $djroxyplayer_style ); ?></span>
								</label>
							<?php endforeach; ?>
						</div>
						<label class="djroxyplayer-studio-label djroxyplayer-studio-height-label" for="djroxyplayer-studio-wave-height"><?php esc_html_e( 'Waveform height', 'djroxyplayer-lite' ); ?><output data-djroxyplayer-height-value><?php echo esc_html( $appearance['waveHeight'] . ' px' ); ?></output></label>
						<input class="djroxyplayer-studio-range" id="djroxyplayer-studio-wave-height" type="range" min="<?php echo esc_attr( (string) Contract::WAVE_HEIGHT_MIN ); ?>" max="<?php echo esc_attr( (string) Contract::WAVE_HEIGHT_MAX ); ?>" step="<?php echo esc_attr( (string) Contract::WAVE_HEIGHT_STEP ); ?>" name="<?php echo esc_attr( $djroxyplayer_field_name( 'waveHeight' ) ); ?>" value="<?php echo esc_attr( $appearance['waveHeight'] ); ?>" data-djroxyplayer-field="waveHeight">
					</fieldset>
					<?php
					$djroxyplayer_corner_labels = array(
						4  => array( __( 'Sharp', 'djroxyplayer-lite' ) ),
						18 => array( __( 'Soft', 'djroxyplayer-lite' ) ),
						28 => array( __( 'Round', 'djroxyplayer-lite' ) ),
					);
					$djroxyplayer_segments( 'cornerRadius', __( 'Corner style', 'djroxyplayer-lite' ), array_intersect_key( $djroxyplayer_corner_labels, array_fill_keys( Contract::PLAYER_RADII, true ) ) );
					?>
					<div class="djroxyplayer-studio-setting djroxyplayer-studio-toggle-group">
						<?php
						foreach ( array(
							'showArtwork'  => array( __( 'Cover artwork', 'djroxyplayer-lite' ), __( 'Show track and playlist covers', 'djroxyplayer-lite' ) ),
							'showBranding' => array( __( 'DJRoxy Player credit', 'djroxyplayer-lite' ), __( 'Optional, discreet player signature', 'djroxyplayer-lite' ) ),
						) as $djroxyplayer_key => $djroxyplayer_labels ) :
							?>
							<label class="djroxyplayer-studio-switch-row">
								<span><strong><?php echo esc_html( $djroxyplayer_labels[0] ); ?></strong><small><?php echo esc_html( $djroxyplayer_labels[1] ); ?></small></span>
								<span class="djroxyplayer-studio-switch-wrap">
									<input type="hidden" name="<?php echo esc_attr( $djroxyplayer_field_name( $djroxyplayer_key ) ); ?>" value="0">
									<input class="djroxyplayer-studio-switch" type="checkbox" name="<?php echo esc_attr( $djroxyplayer_field_name( $djroxyplayer_key ) ); ?>" value="1" data-djroxyplayer-field="<?php echo esc_attr( $djroxyplayer_key ); ?>" <?php checked( $appearance[ $djroxyplayer_key ] ); ?>>
								</span>
							</label>
						<?php endforeach; ?>
					</div>
				</div>
				<footer class="djroxyplayer-studio-custom-footer">
					<?php $djroxyplayer_icon( 'info' ); ?>
					<span><?php esc_html_e( 'Changes apply instantly to all three previews. Demo tracks are silent with illustrative waveforms. Hold and turn the vinyl to scratch. Save Settings to apply changes to all inherited players.', 'djroxyplayer-lite' ); ?></span>
				</footer>
			</aside>
		</div>
		<section class="djroxyplayer-studio-data" aria-labelledby="djroxyplayer-studio-data-title">
			<h2 id="djroxyplayer-studio-data-title"><?php esc_html_e( 'Data management', 'djroxyplayer-lite' ); ?></h2>
			<label>
				<input type="hidden" name="<?php echo esc_attr( Settings::DELETE_OPTION ); ?>" value="0">
				<input type="checkbox" name="<?php echo esc_attr( Settings::DELETE_OPTION ); ?>" value="1" <?php checked( $delete ); ?> aria-describedby="djroxyplayer-studio-delete-note">
				<strong><?php esc_html_e( 'Delete DJRoxy Player data when uninstalling the plugin', 'djroxyplayer-lite' ); ?></strong>
			</label>
			<p id="djroxyplayer-studio-delete-note"><?php esc_html_e( 'Off by default. When enabled and saved, uninstalling permanently removes DJRoxy Player-owned playlists, tracks and settings. Original Media Library files and remote audio are never deleted. Deactivation always preserves data.', 'djroxyplayer-lite' ); ?></p>
		</section>
		<div class="djroxyplayer-studio-save">
			<?php submit_button( __( 'Save Settings', 'djroxyplayer-lite' ), 'primary', 'submit', false ); ?>
			<span role="status" aria-live="polite" data-djroxyplayer-draft-status><?php esc_html_e( 'Save Settings to persist your changes. Reset affects the appearance draft only.', 'djroxyplayer-lite' ); ?></span>
		</div>
	</form>
	<footer class="djroxyplayer-studio-foot"><span>DJRoxy Player Lite · <?php echo esc_html( Engine::VERSION ); ?></span><span><?php esc_html_e( 'Native audio · No external assets · No uploads', 'djroxyplayer-lite' ); ?></span></footer>
	<?php
	wp_print_inline_script_tag(
		false === $config ? '{}' : $config,
		array(
			'type'                            => 'application/json',
			'data-djroxyplayer-studio-config' => '',
		)
	);
	?>
</div>
