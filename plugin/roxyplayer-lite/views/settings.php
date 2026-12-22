<?php
/**
 * Approved Baseline 01 Design Studio, in the native WordPress admin.
 *
 * @package RoxyPlayer
 */

namespace RoxyPlayer;

defined( 'ABSPATH' ) || exit;

$roxyplayer_field_name = static fn( string $roxyplayer_key ): string => Settings::OPTION . '[' . $roxyplayer_key . ']';

// Only fixed, authored SVG paths are rendered by this helper.
$roxyplayer_icons = array(
	'moon'    => '<path d="M20 15.4A9 9 0 0 1 8.6 4a9 9 0 1 0 11.4 11.4Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>',
	'sun'     => '<circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2" stroke="currentColor" fill="none" stroke-width="1.6" stroke-linecap="round"/>',
	'monitor' => '<rect x="3" y="4" width="18" height="13" rx="2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8 21h8m-4-4v4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
	'check'   => '<path d="m5 12 4 4L19 6" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>',
	'plus'    => '<path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
	'popout'  => '<path d="M14 4h6v6m0-6-9 9m7-1v7a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h7" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>',
	'info'    => '<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M12 11v5m0-8v.1" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
	'sliders' => '<path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="8" cy="7" r="2" fill="white" stroke="currentColor"/><circle cx="16" cy="12" r="2" fill="white" stroke="currentColor"/><circle cx="10" cy="17" r="2" fill="white" stroke="currentColor"/>',
);
$roxyplayer_icon  = static function ( string $name ) use ( $roxyplayer_icons ): void {
	// The fragment is authored locally; restrict its elements and attributes as defense in depth.
	$paint = array( 'fill' => true, 'stroke' => true, 'stroke-width' => true, 'stroke-linecap' => true, 'stroke-linejoin' => true );
	echo '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">';
	echo wp_kses(
		$roxyplayer_icons[ $name ] ?? '',
		array(
			'path'   => $paint + array( 'd' => true ),
			'circle' => $paint + array( 'cx' => true, 'cy' => true, 'r' => true ),
			'rect'   => $paint + array( 'x' => true, 'y' => true, 'width' => true, 'height' => true, 'rx' => true ),
		)
	);
	echo '</svg>';
};

$roxyplayer_segments = static function ( string $roxyplayer_key, string $roxyplayer_label, array $choices ) use ( $appearance, $roxyplayer_field_name, $roxyplayer_icon ): void {
	?>
	<fieldset class="roxyplayer-studio-setting">
		<legend class="roxyplayer-studio-label"><?php echo esc_html( $roxyplayer_label ); ?></legend>
		<div class="roxyplayer-studio-segments">
			<?php foreach ( $choices as $value => $choice ) : ?>
				<label class="roxyplayer-studio-segment">
					<input class="roxyplayer-studio-visually-hidden" type="radio" name="<?php echo esc_attr( $roxyplayer_field_name( $roxyplayer_key ) ); ?>" value="<?php echo esc_attr( $value ); ?>" data-roxyplayer-field="<?php echo esc_attr( $roxyplayer_key ); ?>" <?php checked( $appearance[ $roxyplayer_key ], $value ); ?>>
					<span>
					<?php
					if ( ! empty( $choice[1] ) ) {
						$roxyplayer_icon( $choice[1] ); }
					?>
					<?php echo esc_html( $choice[0] ); ?></span>
				</label>
			<?php endforeach; ?>
		</div>
	</fieldset>
	<?php
};
$roxyplayer_swatches = array(
	'#F6CB49' => __( 'Gold', 'roxyplayer-lite' ),
	'#FF865E' => __( 'Coral', 'roxyplayer-lite' ),
	'#6D9CFF' => __( 'Blue', 'roxyplayer-lite' ),
	'#5ECAA7' => __( 'Mint', 'roxyplayer-lite' ),
	'#C09BFA' => __( 'Lavender', 'roxyplayer-lite' ),
);
?>
<div class="wrap roxyplayer-settings roxyplayer-admin" data-roxyplayer-studio>
	<div class="roxyplayer-studio-brand"><img src="<?php echo esc_url( $brand ); ?>" width="38" height="38" alt=""><strong>RoxyPlayer</strong></div>
	<nav class="roxyplayer-studio-tabs" aria-label="<?php esc_attr_e( 'RoxyPlayer navigation', 'roxyplayer-lite' ); ?>">
		<a href="<?php echo esc_url( admin_url( 'admin.php?page=roxyplayer' ) ); ?>"><?php esc_html_e( 'Playlists', 'roxyplayer-lite' ); ?></a>
		<a href="<?php echo esc_url( admin_url( 'admin.php?page=roxyplayer-settings' ) ); ?>" aria-current="page"><?php esc_html_e( 'Settings', 'roxyplayer-lite' ); ?></a>
	</nav>
	<?php settings_errors(); ?>
	<div class="roxyplayer-studio-intro">
		<div>
			<div class="roxyplayer-studio-eyebrow"><?php esc_html_e( 'Design studio / 02', 'roxyplayer-lite' ); ?></div>
			<h1><?php esc_html_e( 'Simply beautiful audio.', 'roxyplayer-lite' ); ?></h1>
			<p><?php esc_html_e( 'Three ways to listen. One visual identity. Make it yours.', 'roxyplayer-lite' ); ?></p>
		</div>
		<span class="roxyplayer-studio-demo-tag"><?php $roxyplayer_icon( 'info' ); ?><?php esc_html_e( 'Live previews · Demo audio', 'roxyplayer-lite' ); ?></span>
	</div>

	<form action="<?php echo esc_url( admin_url( 'options.php' ) ); ?>" method="post" data-roxyplayer-settings-form>
		<?php settings_fields( Settings_Admin::GROUP ); ?>
		<div class="roxyplayer-studio-grid">
			<div class="roxyplayer-studio-examples">
				<section class="roxyplayer-studio-example" aria-labelledby="roxyplayer-studio-single-title">
					<div class="roxyplayer-studio-section-title">
						<h2 id="roxyplayer-studio-single-title"><span>01</span> <?php esc_html_e( 'Single track', 'roxyplayer-lite' ); ?></h2>
					</div>
					<div class="roxyplayer-engine" data-roxyplayer-studio-player="single"><div class="roxyplayer-player" data-roxyplayer-deck></div></div>
				</section>
				<section class="roxyplayer-studio-example" aria-labelledby="roxyplayer-studio-playlist-title">
					<div class="roxyplayer-studio-section-title">
						<h2 id="roxyplayer-studio-playlist-title"><span>02</span> <?php esc_html_e( 'Playlist player', 'roxyplayer-lite' ); ?></h2>
					</div>
					<div class="roxyplayer-engine" data-roxyplayer-studio-player="playlist"><div class="roxyplayer-player" data-roxyplayer-deck></div></div>
				</section>
				<section class="roxyplayer-studio-example" aria-labelledby="roxyplayer-studio-window-title">
					<div class="roxyplayer-studio-section-title">
						<h2 id="roxyplayer-studio-window-title"><span>03</span> <?php esc_html_e( 'Independent pop-out', 'roxyplayer-lite' ); ?></h2>
						<button type="button" class="roxyplayer-studio-open-window" data-roxyplayer-open-window><?php $roxyplayer_icon( 'popout' ); ?><?php esc_html_e( 'Open window', 'roxyplayer-lite' ); ?></button>
					</div>
					<div class="roxyplayer-studio-stage">
						<div class="roxyplayer-studio-mode" role="group" aria-label="<?php esc_attr_e( 'Pop-out preview layout', 'roxyplayer-lite' ); ?>">
							<button type="button" data-roxyplayer-window-mode="single" aria-pressed="true"><?php esc_html_e( 'Single track', 'roxyplayer-lite' ); ?></button>
							<button type="button" data-roxyplayer-window-mode="playlist" aria-pressed="false"><?php esc_html_e( 'Playlist', 'roxyplayer-lite' ); ?></button>
						</div>
						<div class="roxyplayer-engine roxyplayer-popout-preview" data-roxyplayer-studio-player="window">
							<div class="roxyplayer-studio-chrome"><img src="<?php echo esc_url( $brand ); ?>" width="15" height="15" alt=""><strong data-roxyplayer-caption data-roxyplayer-playlist-label="<?php esc_attr_e( 'Playlist', 'roxyplayer-lite' ); ?>" data-roxyplayer-track-label="<?php esc_attr_e( 'Audio recording', 'roxyplayer-lite' ); ?>"><?php esc_html_e( 'Roxy Player', 'roxyplayer-lite' ); ?></strong><span><?php esc_html_e( 'Window preview', 'roxyplayer-lite' ); ?></span></div>
							<div class="roxyplayer-player" data-roxyplayer-deck></div>
						</div>
						<div class="roxyplayer-studio-window-info">
							<span><?php $roxyplayer_icon( 'popout' ); ?><?php esc_html_e( 'Independent window', 'roxyplayer-lite' ); ?></span>
							<span><?php $roxyplayer_icon( 'check' ); ?><?php esc_html_e( 'Same player theme', 'roxyplayer-lite' ); ?></span>
							<span><?php $roxyplayer_icon( 'check' ); ?><?php esc_html_e( 'No installation', 'roxyplayer-lite' ); ?></span>
						</div>
					</div>
					<p class="roxyplayer-studio-description"><?php esc_html_e( 'Use Open window or the pop-out icon on either player. Music can continue while you browse. Native browser controls and their colors depend on the browser.', 'roxyplayer-lite' ); ?></p>
				</section>
				<noscript><p><?php esc_html_e( 'Live previews and the appearance reset require JavaScript. You can still change and save the settings.', 'roxyplayer-lite' ); ?></p></noscript>
			</div>
			<aside class="roxyplayer-studio-customizer" aria-label="<?php esc_attr_e( 'Player theme settings', 'roxyplayer-lite' ); ?>">
				<header class="roxyplayer-studio-custom-head">
					<h2><?php $roxyplayer_icon( 'sliders' ); ?><?php esc_html_e( 'Appearance', 'roxyplayer-lite' ); ?></h2>
					<button class="roxyplayer-studio-reset" type="button" data-roxyplayer-reset><?php esc_html_e( 'Reset', 'roxyplayer-lite' ); ?></button>
				</header>
				<div class="roxyplayer-studio-custom-body">
					<?php
					$roxyplayer_theme_labels = array(
						'dark'  => array( __( 'Dark', 'roxyplayer-lite' ), 'moon' ),
						'light' => array( __( 'Light', 'roxyplayer-lite' ), 'sun' ),
						'auto'  => array( __( 'Auto', 'roxyplayer-lite' ), 'monitor' ),
					);
					$roxyplayer_segments( 'theme', __( 'Theme', 'roxyplayer-lite' ), array_intersect_key( $roxyplayer_theme_labels, array_fill_keys( Contract::THEMES, true ) ) );
					?>
					<fieldset class="roxyplayer-studio-setting">
						<legend class="roxyplayer-studio-label"><?php esc_html_e( 'Accent color', 'roxyplayer-lite' ); ?> <output data-roxyplayer-accent-value><?php echo esc_html( $appearance['accent'] ); ?></output></legend>
						<div class="roxyplayer-studio-swatches">
							<?php foreach ( $roxyplayer_swatches as $roxyplayer_color => $roxyplayer_label ) : ?>
								<button type="button" class="roxyplayer-studio-swatch" style="--roxyplayer-swatch:<?php echo esc_attr( $roxyplayer_color ); ?>" data-roxyplayer-swatch="<?php echo esc_attr( $roxyplayer_color ); ?>" aria-label="<?php echo esc_attr( $roxyplayer_label ); ?>" aria-pressed="<?php echo $appearance['accent'] === $roxyplayer_color ? 'true' : 'false'; ?>"><?php $roxyplayer_icon( 'check' ); ?></button>
							<?php endforeach; ?>
							<label class="roxyplayer-studio-custom-color" title="<?php esc_attr_e( 'Custom accent', 'roxyplayer-lite' ); ?>">
								<?php $roxyplayer_icon( 'plus' ); ?>
								<input type="color" name="<?php echo esc_attr( $roxyplayer_field_name( 'accent' ) ); ?>" value="<?php echo esc_attr( $appearance['accent'] ); ?>" aria-label="<?php esc_attr_e( 'Custom accent color', 'roxyplayer-lite' ); ?>" data-roxyplayer-field="accent">
							</label>
						</div>
					</fieldset>
					<fieldset class="roxyplayer-studio-setting">
						<legend class="roxyplayer-studio-label"><?php esc_html_e( 'Waveform style', 'roxyplayer-lite' ); ?></legend>
						<div class="roxyplayer-studio-wave-options">
							<?php
							$roxyplayer_wave_labels = array(
								'bars'    => __( 'Bars', 'roxyplayer-lite' ),
								'rounded' => __( 'Rounded', 'roxyplayer-lite' ),
								'line'    => __( 'Line', 'roxyplayer-lite' ),
							); foreach ( Contract::WAVE_STYLES as $roxyplayer_style ) :
								?>
								<label class="roxyplayer-studio-wave-option">
									<input type="radio" class="roxyplayer-studio-visually-hidden" name="<?php echo esc_attr( $roxyplayer_field_name( 'waveStyle' ) ); ?>" value="<?php echo esc_attr( $roxyplayer_style ); ?>" data-roxyplayer-field="waveStyle" <?php checked( $appearance['waveStyle'], $roxyplayer_style ); ?>>
									<span><svg viewBox="0 0 40 22" aria-hidden="true" focusable="false">
																	<?php if ( 'line' === $roxyplayer_style ) : ?>
											<path d="M0 11 4 8 8 16 12 3 16 18 20 7 24 12 28 3 32 19 36 8 40 11" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linejoin="round"/>
										<?php else : ?>
											<path d="M3 7v8m5-12v16m5-10v4m5-12v20m5-17v14m5-11v8m5-14v20m5-12v4" stroke="currentColor" stroke-width="2.5" <?php echo 'rounded' === $roxyplayer_style ? 'stroke-linecap="round"' : ''; ?>/>
										<?php endif; ?>
									</svg><?php echo esc_html( $roxyplayer_wave_labels[ $roxyplayer_style ] ?? $roxyplayer_style ); ?></span>
								</label>
							<?php endforeach; ?>
						</div>
						<label class="roxyplayer-studio-label roxyplayer-studio-height-label" for="roxyplayer-studio-wave-height"><?php esc_html_e( 'Waveform height', 'roxyplayer-lite' ); ?><output data-roxyplayer-height-value><?php echo esc_html( $appearance['waveHeight'] . ' px' ); ?></output></label>
						<input class="roxyplayer-studio-range" id="roxyplayer-studio-wave-height" type="range" min="<?php echo esc_attr( (string) Contract::WAVE_HEIGHT_MIN ); ?>" max="<?php echo esc_attr( (string) Contract::WAVE_HEIGHT_MAX ); ?>" step="<?php echo esc_attr( (string) Contract::WAVE_HEIGHT_STEP ); ?>" name="<?php echo esc_attr( $roxyplayer_field_name( 'waveHeight' ) ); ?>" value="<?php echo esc_attr( $appearance['waveHeight'] ); ?>" data-roxyplayer-field="waveHeight">
					</fieldset>
					<?php
					$roxyplayer_corner_labels = array(
						4  => array( __( 'Sharp', 'roxyplayer-lite' ) ),
						18 => array( __( 'Soft', 'roxyplayer-lite' ) ),
						28 => array( __( 'Round', 'roxyplayer-lite' ) ),
					);
					$roxyplayer_segments( 'cornerRadius', __( 'Corner style', 'roxyplayer-lite' ), array_intersect_key( $roxyplayer_corner_labels, array_fill_keys( Contract::PLAYER_RADII, true ) ) );
					?>
					<div class="roxyplayer-studio-setting roxyplayer-studio-toggle-group">
						<?php
						foreach ( array(
							'showArtwork'  => array( __( 'Cover artwork', 'roxyplayer-lite' ), __( 'Show track and playlist covers', 'roxyplayer-lite' ) ),
							'showBranding' => array( __( 'Roxy Player credit', 'roxyplayer-lite' ), __( 'Optional, discreet player signature', 'roxyplayer-lite' ) ),
						) as $roxyplayer_key => $roxyplayer_labels ) :
							?>
							<label class="roxyplayer-studio-switch-row">
								<span><strong><?php echo esc_html( $roxyplayer_labels[0] ); ?></strong><small><?php echo esc_html( $roxyplayer_labels[1] ); ?></small></span>
								<span class="roxyplayer-studio-switch-wrap">
									<input type="hidden" name="<?php echo esc_attr( $roxyplayer_field_name( $roxyplayer_key ) ); ?>" value="0">
									<input class="roxyplayer-studio-switch" type="checkbox" name="<?php echo esc_attr( $roxyplayer_field_name( $roxyplayer_key ) ); ?>" value="1" data-roxyplayer-field="<?php echo esc_attr( $roxyplayer_key ); ?>" <?php checked( $appearance[ $roxyplayer_key ] ); ?>>
								</span>
							</label>
						<?php endforeach; ?>
					</div>
				</div>
				<footer class="roxyplayer-studio-custom-footer">
					<?php $roxyplayer_icon( 'info' ); ?>
					<span><?php esc_html_e( 'Changes apply instantly to all three previews. Demo tracks are silent with illustrative waveforms. Hold and turn the vinyl to scratch. Save Settings to apply changes to all inherited players.', 'roxyplayer-lite' ); ?></span>
				</footer>
			</aside>
		</div>
		<section class="roxyplayer-studio-data" aria-labelledby="roxyplayer-studio-data-title">
			<h2 id="roxyplayer-studio-data-title"><?php esc_html_e( 'Data management', 'roxyplayer-lite' ); ?></h2>
			<label>
				<input type="hidden" name="<?php echo esc_attr( Settings::DELETE_OPTION ); ?>" value="0">
				<input type="checkbox" name="<?php echo esc_attr( Settings::DELETE_OPTION ); ?>" value="1" <?php checked( $delete ); ?> aria-describedby="roxyplayer-studio-delete-note">
				<strong><?php esc_html_e( 'Delete RoxyPlayer data when uninstalling the plugin', 'roxyplayer-lite' ); ?></strong>
			</label>
			<p id="roxyplayer-studio-delete-note"><?php esc_html_e( 'Off by default. When enabled and saved, uninstalling permanently removes RoxyPlayer-owned playlists, tracks and settings. Original Media Library files and remote audio are never deleted. Deactivation always preserves data.', 'roxyplayer-lite' ); ?></p>
		</section>
		<div class="roxyplayer-studio-save">
			<?php submit_button( __( 'Save Settings', 'roxyplayer-lite' ), 'primary', 'submit', false ); ?>
			<span role="status" aria-live="polite" data-roxyplayer-draft-status><?php esc_html_e( 'Save Settings to persist your changes. Reset affects the appearance draft only.', 'roxyplayer-lite' ); ?></span>
		</div>
	</form>
	<footer class="roxyplayer-studio-foot"><span>RoxyPlayer Lite · <?php echo esc_html( Engine::VERSION ); ?></span><span><?php esc_html_e( 'Native audio · No external assets · No uploads', 'roxyplayer-lite' ); ?></span></footer>
	<?php wp_print_inline_script_tag( false === $config ? '{}' : $config, array( 'type' => 'application/json', 'data-roxyplayer-studio-config' => '' ) ); ?>
</div>
