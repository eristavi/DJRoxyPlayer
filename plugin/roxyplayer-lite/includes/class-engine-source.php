<?php
/**
 * Native media and playlist source adapter.
 *
 * @package RoxyPlayer
 */

namespace RoxyPlayer;

defined( 'ABSPATH' ) || exit;

/**
 * Resolves references for playback without modifying media or fetching remote URLs.
 */
final class Engine_Source {

	/**
	 * Per-adapter attachment cache.
	 *
	 * @var array
	 */
	private array $attachments = array();
	private static array $collections = array();
	private const COLLECTION_CACHE_LIMIT = 4;
	private static int $cached_track_count = 0;

	/**
	 * Resolve readable attachment data.
	 *
	 * @param int  $id Attachment ID.
	 * @param bool $preview Authorized editor preview.
	 * @return \WP_Post|null Attachment or unavailable.
	 */
	private function attachment( int $id, bool $preview ): ?\WP_Post {
		$key = get_current_blog_id() . ':' . ( $preview ? get_current_user_id() : 'public' ) . ':' . $id;
		if ( ! array_key_exists( $key, $this->attachments ) ) {
			$this->attachments[ $key ] = self::readable_attachment( $id, $preview );
		}
		return $this->attachments[ $key ];
	}

	/** One media visibility contract for the manager, writer and all blocks. */
	public static function readable_attachment( int $id, bool $preview = false ): ?\WP_Post {
		if ( $id < 1 ) {
			return null;
		}
		$post = get_post( $id );
		if ( ! $post || 'attachment' !== $post->post_type || in_array( $post->post_status, array( 'trash', 'auto-draft' ), true ) ) {
			return null;
		}
		$parent = $post->post_parent ? get_post( $post->post_parent ) : null;
		if ( $post->post_parent && ! $parent ) {
			return null;
		}
		if ( $preview && is_user_logged_in() ) {
			$readable = current_user_can( 'read_post', $id ) &&
				( '' === $post->post_password || current_user_can( 'edit_post', $id ) ) &&
				( ! $parent || ( current_user_can( 'read_post', $parent->ID ) &&
					( '' === $parent->post_password || current_user_can( 'edit_post', $parent->ID ) ) ) );
		} else {
			$readable = 'publish' === get_post_status( $post ) && '' === $post->post_password &&
				( ! $parent || ( is_post_publicly_viewable( $parent ) && '' === $parent->post_password ) );
		}
		return $readable ? $post : null;
	}

	/**
	 * Validate a native or external resource URL without server-side network access.
	 *
	 * @param mixed $value Source URL.
	 * @return string Valid URL or empty string.
	 */
	private static function url( mixed $value ): string {
		$url = Playlist_Writer::url( $value );
		return is_wp_error( $url ) ? '' : $url;
	}

	/**
	 * Read a visible image reference using native image sizing.
	 *
	 * @param int  $id Attachment ID.
	 * @param bool $preview Authorized editor preview.
	 * @return string Image URL or empty string.
	 */
	public function image( int $id, bool $preview = false, string $size = 'medium' ): string {
		$post = $this->attachment( $id, $preview );
		if ( ! $post || ! wp_attachment_is_image( $id ) ) {
			return '';
		}

		return self::url( wp_get_attachment_image_url( $id, $size ) );
	}

	/**
	 * Return nullable text; an empty override is intentionally distinct from null.
	 *
	 * @param mixed $value Source text.
	 * @return string|null Safe text.
	 */
	private static function text( mixed $value ): ?string {
		return is_string( $value ) ? mb_substr( sanitize_text_field( $value ), 0, Contract::MAX_METADATA_LENGTH ) : null;
	}

	/**
	 * Resolve one native Media Library or direct URL track.
	 *
	 * @param array $row Playlist entry or equivalent single-track attributes.
	 * @param bool  $preview Authorized editor preview.
	 * @return array Normalized track; unavailable sources stay in their original order.
	 */
	public function track( array $row, bool $preview = false ): array {
		$kind    = is_string( $row['source_type'] ?? null ) ? $row['source_type'] : '';
		$src     = '';
		$meta    = array();
		$artwork = '';
		$title   = self::text( $row['auto_title'] ?? null );
		$artist  = self::text( $row['auto_artist'] ?? null );
		$length  = $row['duration_seconds'] ?? null;
		$id = 0;

		if ( 'media' === $kind ) {
			$id   = Playlist_Writer::id( $row['attachment_id'] ?? 0 ) ?? 0;
			$post = $this->attachment( $id, $preview );
			if ( $post && str_starts_with( (string) $post->post_mime_type, 'audio/' ) ) {
				$src     = self::url( wp_get_attachment_url( $id ) );
				$meta    = wp_get_attachment_metadata( $id );
				$meta    = is_array( $meta ) ? $meta : array();
				$artwork = $this->image( (int) get_post_thumbnail_id( $id ), $preview );
				$title   = self::text( $meta['title'] ?? null ) ?? $title;
				$artist  = self::text( $meta['artist'] ?? null ) ?? $artist;
				$length  = $meta['length'] ?? $length;
			}
		} elseif ( 'url' === $kind ) {
			$src = self::url( $row['external_url'] ?? '' );
		}

		$filename = $src ? rawurldecode( wp_basename( (string) wp_parse_url( $src, PHP_URL_PATH ) ) ) : '';
		$format   = strtoupper( pathinfo( $filename, PATHINFO_EXTENSION ) );
		$fallback = self::text( pathinfo( $filename, PATHINFO_FILENAME ) );

		return array(
			'source'          => 'media' === $kind ? 'media' : 'url',
			'src'             => $src,
			'titleOverride'   => $src ? self::text( $row['title_override'] ?? null ) : null,
			'artistOverride'  => $src ? self::text( $row['artist_override'] ?? null ) : null,
			'autoTitle'       => $src ? $title : null,
			'autoArtist'      => $src ? $artist : null,
			'fallbackTitle'   => $src ? ( ( $fallback ? $fallback : __( 'Audio recording', 'roxyplayer-lite' ) ) ) : __( 'Audio unavailable', 'roxyplayer-lite' ),
			'customArtwork'   => $src ? $this->image( Playlist_Writer::id( $row['artwork_attachment_id'] ?? 0 ) ?? 0, $preview ) : '',
			'embeddedArtwork' => $src ? $artwork : '',
			'duration'        => $src && is_numeric( $length ) && is_finite( (float) $length ) && (float) $length >= 0 ? (float) $length : null,
			'format'          => $src ? mb_substr( sanitize_text_field( $format ), 0, 12 ) : '',
			'waveformRef'     => Waveforms::reference( $kind, $id, $src, $preview ),
		);
	}

	/**
	 * Load one collection without copying its audio or rewriting stored entries.
	 *
	 * @param int  $id Playlist ID.
	 * @param bool $preview Authorized editor preview.
	 * @return array|\WP_Error Collection or error.
	 */
	public function playlist( int $id, bool $preview = false ): array|\WP_Error {
		$key = get_current_blog_id() . ':' . ( $preview ? get_current_user_id() : 'public' ) . ':' . $id;
		if ( isset( self::$collections[ $key ] ) ) {
			return self::$collections[ $key ];
		}
		$repository = new Playlist_Repository();
		$row        = $repository->find( $id );
		if ( ! is_array( $row ) ) {
			return is_wp_error( $row ) ? $row : new \WP_Error( 'roxyplayer_missing_playlist', __( 'Playlist unavailable.', 'roxyplayer-lite' ) );
		}
		$summary = $repository->summary( $id );
		if ( is_wp_error( $summary ) ) {
			return $summary;
		}
		if ( $summary['track_count'] > Playlist_Writer::MAX_TRACKS ) {
			return new \WP_Error( 'roxyplayer_playlist_limit', __( 'Playlist exceeds the supported size.', 'roxyplayer-lite' ) );
		}

		$rows = array();
		for ( $offset = 0; $offset < $summary['track_count']; $offset += Playlist_Repository::TRACK_BATCH_SIZE ) {
			$batch = $repository->tracks( $id, Playlist_Repository::TRACK_BATCH_SIZE, $offset );
			if ( is_wp_error( $batch ) ) {
				return $batch;
			}
			array_push( $rows, ...$batch );
		}

		// Prime core post and metadata caches in bounded groups, not per track.
		$ids = array_unique( array_filter( array_merge( array( (int) $row['cover_attachment_id'] ), array_map( 'intval', array_column( $rows, 'attachment_id' ) ), array_map( 'intval', array_column( $rows, 'artwork_attachment_id' ) ) ) ) );
		foreach ( array_chunk( $ids, Playlist_Repository::TRACK_BATCH_SIZE ) as $group ) {
			get_posts(
				array(
					'post_type'              => 'attachment',
					'post_status'            => array( 'inherit', 'publish', 'private' ),
					'post__in'               => $group,
					'numberposts'            => count( $group ),
					'update_post_meta_cache' => true,
					'update_post_term_cache' => false,
				)
			);
		}

		$tracks = array();
		foreach ( $rows as $track ) {
			$tracks[] = $this->track( $track, $preview );
		}

		$collection = array(
			'playlist'    => true,
			'playlistId'  => $id,
			'name'        => $row['name'],
			'description' => $row['description'],
			'summary'     => $summary,
			'cover'       => $this->image( (int) $row['cover_attachment_id'], $preview ),
			'tracks'      => $tracks,
		);
		// Bounded request-local reuse; no persistent cache or stale cross-site entries.
		if ( count( self::$collections ) < self::COLLECTION_CACHE_LIMIT && self::$cached_track_count + count( $tracks ) <= Playlist_Writer::MAX_TRACKS ) {
			self::$collections[ $key ] = $collection;
			self::$cached_track_count += count( $tracks );
		}
		return $collection;
	}
}
