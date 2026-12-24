<?php
/**
 * CI-only MU plugin; never packaged. Exercise the real render contract without
 * creating a public shortcode or shipping an unapproved block.
 */
add_filter(
	'the_content',
	static function ( $content ) {
		if ( ! is_page( 'rp-engine-ci' ) || ! in_the_loop() || ! is_main_query() ) {
			return $content;
		}
		$source = new \DJRoxyPlayer\Engine_Source();
		$audio = (int) getenv( 'RP_CI_ENGINE_AUDIO_ID' );
		$mp3 = (int) getenv( 'RP_CI_ENGINE_MP3_ID' );
		$cover = (int) getenv( 'RP_CI_COVER_ID' );
		$wav = $source->track( array( 'source_type' => 'media', 'attachment_id' => $audio, 'title_override' => 'Approved test tone', 'artist_override' => 'DJRoxy Player fixture', 'artwork_attachment_id' => $cover ) );
		$tagged = $source->track( array( 'source_type' => 'media', 'attachment_id' => $mp3 ) );
		$url = $source->track( array( 'source_type' => 'url', 'external_url' => wp_get_attachment_url( $audio ), 'title_override' => 'Direct URL tone' ) );
		$denied = $source->track( array( 'source_type' => 'url', 'external_url' => 'http://127.0.0.1:8081/ci-engine.wav', 'title_override' => 'CORS restricted tone' ) );
		$long = $source->track( array( 'source_type' => 'url', 'external_url' => wp_get_attachment_url( (int) getenv( 'RP_CI_ENGINE_LONG_ID' ) ), 'title_override' => 'Long test tone' ) );
		return $content . \DJRoxyPlayer\Engine::render( array( 'tracks' => array( $wav ) ) )
			. \DJRoxyPlayer\Engine::render( array( 'playlist' => true, 'name' => 'Engine collection', 'tracks' => array( $tagged, $url, $denied, $long ) ) )
			. '<button type="button" class="djroxyplayer-play-primary" id="rpci-unrelated">Unrelated control</button>';
	}
);
