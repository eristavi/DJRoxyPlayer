<?php
/**
 * Durable MP3 upload queue; browser workers and explicit local CLI provider.
 * @package RoxyPlayer
 */

namespace RoxyPlayer;

defined( 'ABSPATH' ) || exit;

final class Waveform_Queue {
	public const PENDING = '_roxyplayer_waveform_pending_v1';
	public const FAILED = '_roxyplayer_waveform_failed_v1';
	private const LEASE = 'roxyplayer_waveform_auto_lease_v1';
	private const LEASE_SECONDS = 180;
	private const NONCE = 'roxyplayer_waveform_queue';
	private static array $touched = array();

	public static function register( string $plugin_file ): void {
		add_action( 'add_attachment', array( self::class, 'touch' ) );
		foreach ( array( 'added_post_meta', 'updated_post_meta' ) as $hook ) {
			// Observe the old saved-waveform state before the existing invalidation.
			add_action( $hook, array( self::class, 'media_changed' ), 9, 3 );
		}
		add_action( 'shutdown', array( self::class, 'enqueue_touched' ) );
		add_action( 'admin_enqueue_scripts', static function ( string $hook ) use ( $plugin_file ): void {
			self::assets( $hook, $plugin_file );
		} );
		add_action( 'wp_ajax_roxyplayer_waveform_queue', array( self::class, 'ajax' ) );
	}

	public static function touch( int $id ): void {
		if ( Schema::available() && Waveforms::is_mp3_attachment( $id ) ) {
			self::$touched[ get_current_blog_id() ][ $id ] = true;
		}
	}

	public static function media_changed( mixed $meta_id, int $id, string $key ): void {
		if ( '_wp_attached_file' === $key ||
			( '_wp_attachment_metadata' === $key &&
				( metadata_exists( 'post', $id, self::PENDING ) || metadata_exists( 'post', $id, Waveforms::META ) ||
					metadata_exists( 'post', $id, self::FAILED ) ) ) ) {
			self::touch( $id );
		}
	}

	/** Native upload/metadata handling completes before a job becomes visible.
	 * Only a small metadata marker is written; never read the audio contents.
	 */
	public static function enqueue_touched(): void {
		foreach ( self::$touched as $site => $ids ) {
			$switched = (int) $site !== get_current_blog_id();
			if ( $switched && ! switch_to_blog( (int) $site ) ) {
				continue;
			}
			try {
				if ( ! Schema::available() ) {
					continue;
				}
				foreach ( array_keys( $ids ) as $id ) {
					if ( Waveforms::is_mp3_attachment( (int) $id ) ) {
						update_post_meta( (int) $id, self::PENDING, wp_generate_uuid4() );
						delete_post_meta( (int) $id, self::FAILED );
					}
				}
			} finally {
				if ( $switched ) {
					restore_current_blog();
				}
			}
		}
		self::$touched = array();
	}

	public static function pending( int $id ): string {
		$value = get_post_meta( $id, self::PENDING, true );
		return is_string( $value ) && preg_match( '/^[a-f0-9-]{36}$/D', $value ) ? $value : '';
	}

	public static function is_pending( int $id, string $marker ): bool {
		// Recheck across concurrent upload, import and removal requests.
		wp_cache_delete( $id, 'post_meta' );
		return '' !== $marker && hash_equals( $marker, self::pending( $id ) );
	}

	public static function clear_pending( int $id, string $marker ): void {
		if ( '' !== $marker ) {
			delete_post_meta( $id, self::PENDING, $marker );
		}
	}

	public static function cancel_attachment( int $id ): void {
		delete_post_meta( $id, self::PENDING );
		delete_post_meta( $id, self::FAILED );
	}

	public static function delete_owned_data(): void {
		delete_post_meta_by_key( self::PENDING );
		delete_post_meta_by_key( self::FAILED );
		delete_option( self::LEASE );
	}

	private static function ids( string $key, int $limit ): array {
		$query = new \WP_Query( array(
			'post_type' => 'attachment',
			'post_status' => array( 'inherit', 'publish', 'private' ),
			'post_mime_type' => Waveforms::MP3_MIMES,
			'meta_key' => $key,
			'posts_per_page' => $limit,
			'orderby' => 'ID',
			'order' => self::FAILED === $key ? 'DESC' : 'ASC',
			'no_found_rows' => true,
			'ignore_sticky_posts' => true,
			'update_post_meta_cache' => false,
			'update_post_term_cache' => false,
			'cache_results' => false,
		) );
		// Prime only the bounded candidate set. Avoid one post/meta query per
		// queued recording while leaving this mutable query uncached.
		if ( ! $query->posts ) {
			return array();
		}
		update_post_cache( $query->posts );
		$ids = array_map( 'intval', wp_list_pluck( $query->posts, 'ID' ) );
		update_meta_cache( 'post', $ids );
		return $ids;
	}

	private static function label( int $id ): string {
		return mb_substr( wp_strip_all_tags( get_the_title( $id ) ), 0, 180 );
	}

	private static function manage_url( int $id ): string {
		return add_query_arg( array( 'page' => 'roxyplayer-waveforms', 'attachment_id' => $id ), admin_url( 'admin.php' ) );
	}

	/** Atomic per-site lease in an owned, non-autoloaded option. No background
	 * server task. Direct reads and compare-and-swap avoid object-cache races.
	 */
	private static function lease(): array {
		global $wpdb;
		$raw = $wpdb->get_var( $wpdb->prepare( "SELECT option_value FROM {$wpdb->options} WHERE option_name = %s", self::LEASE ) );
		$value = is_string( $raw ) && strlen( $raw ) <= 1024 ? json_decode( $raw, true, 4 ) : null;
		return array( 'raw' => is_string( $raw ) ? $raw : null, 'value' => is_array( $value ) ? $value : array(), 'error' => (bool) $wpdb->last_error );
	}

	private static function write_lease( ?string $old, array $value ): bool {
		global $wpdb;
		$next = wp_json_encode( $value );
		if ( ! is_string( $next ) ) {
			return false;
		}
		if ( null === $old ) {
			$count = $wpdb->query( $wpdb->prepare(
				"INSERT IGNORE INTO {$wpdb->options} (option_name, option_value, autoload) VALUES (%s, %s, 'off')",
				self::LEASE, $next
			) );
		} else {
			$count = $wpdb->query( $wpdb->prepare(
				"UPDATE {$wpdb->options} SET option_value = %s, autoload = 'off' WHERE option_name = %s AND BINARY option_value = %s",
				$next, self::LEASE, $old
			) );
		}
		if ( 1 !== $count ) {
			return false;
		}
		wp_cache_delete( self::LEASE, 'options' );
		wp_cache_delete( 'notoptions', 'options' );
		// Avoid flushing all autoloaded options on every heartbeat. Only
		// invalidate that cache if it still contains this owned option.
		$alloptions = wp_cache_get( 'alloptions', 'options' );
		if ( is_array( $alloptions ) && array_key_exists( self::LEASE, $alloptions ) ) {
			wp_cache_delete( 'alloptions', 'options' );
		}
		return true;
	}

	private static function live( array $value ): bool {
		return is_int( $value['expires'] ?? null ) && $value['expires'] > time() &&
			is_int( $value['id'] ?? null ) && $value['id'] > 0 &&
			is_int( $value['user'] ?? null ) && is_string( $value['token'] ?? null ) &&
			is_string( $value['marker'] ?? null );
	}

	private static function owned( string $token, bool $require_live = true ): ?array {
		if ( ! Schema::available() ) {
			return null;
		}
		$lease = self::lease();
		$value = $lease['value'];
		if ( $lease['error'] || ! preg_match( '/^[a-f0-9-]{36}$/D', $token ) ||
			( $require_live && ! self::live( $value ) ) ||
			get_current_user_id() !== ( $value['user'] ?? null ) ||
			! is_string( $value['token'] ?? null ) || ! hash_equals( $value['token'], $token ) ) {
			return null;
		}
		return $lease;
	}

	/** Renew at most three minutes from now, never accumulate time by
	 * repeatedly renewing in the same second. An unchanged expiry needs
	 * no write; callers have already verified the live owner and marker.
	 */
	private static function renew_lease( array $lease ): bool {
		$value = $lease['value'];
		$expires = time() + self::LEASE_SECONDS;
		if ( $value['expires'] === $expires ) {
			return true;
		}
		$value['expires'] = $expires;
		return self::write_lease( $lease['raw'], $value );
	}

	private static function release( string $token ): void {
		// A concurrent heartbeat may win the first compare-and-swap.
		// Retry only while the same user/token still owns this exact lease.
		for ( $attempt = 0; $attempt < 3; ++$attempt ) {
			$lease = self::owned( $token, false );
			if ( ! $lease || self::write_lease( $lease['raw'], array() ) ) {
				return;
			}
		}
	}

	private static function fail_job( int $id, string $marker, string $code ): void {
		if ( self::is_pending( $id, $marker ) && delete_post_meta( $id, self::PENDING, $marker ) ) {
			update_post_meta( $id, self::FAILED, array( 'code' => $code, 'time' => time() ) );
		}
	}

	private static function failure( int $id, string $code ): array {
		return array( 'state' => 'failed', 'id' => $id, 'title' => self::label( $id ), 'code' => $code, 'url' => self::manage_url( $id ) );
	}

	/** Only bounded candidate lookups, no historical library scan. */
	private static function claim(): array {
		$lease = self::lease();
		if ( $lease['error'] || self::live( $lease['value'] ) ) {
			return array( 'state' => 'busy' );
		}
		foreach ( self::ids( self::PENDING, 20 ) as $raw_id ) {
			$id = (int) $raw_id;
			if ( ! Waveforms::can_edit_attachment( $id ) || ! Waveforms::is_mp3_attachment( $id ) ) {
				continue;
			}
			$marker = self::pending( $id );
			if ( '' === $marker ) {
				continue;
			}
			if ( Waveforms::attachment_record( $id, true ) ) {
				self::clear_pending( $id, $marker );
				wp_cache_delete( $id, 'post_meta' );
				if ( ! self::pending( $id ) ) {
					delete_post_meta( $id, self::FAILED );
				}
				continue;
			}
			$token = wp_generate_uuid4();
			$record = array(
				'id' => $id, 'marker' => $marker, 'token' => $token,
				'user' => get_current_user_id(), 'expires' => time() + self::LEASE_SECONDS,
			);
			if ( ! self::write_lease( $lease['raw'], $record ) ) {
				return array( 'state' => 'busy' );
			}
			if ( ! self::is_pending( $id, $marker ) ) {
				self::release( $token );
				return array( 'state' => 'busy' );
			}
			$details = Waveforms::prepare_generation( 'media', $id, '' );
			if ( is_wp_error( $details ) ) {
				self::fail_job( $id, $marker, 'source' );
				self::release( $token );
				return self::failure( $id, 'source' );
			}
			return array( 'state' => 'ready', 'lease' => $token, 'source' => $details, 'title' => self::label( $id ), 'url' => self::manage_url( $id ) );
		}
		// Surface an editable failed upload for recovery, without retry storms.
		foreach ( self::ids( self::FAILED, 8 ) as $raw_id ) {
			$id = (int) $raw_id;
			if ( ! Waveforms::can_edit_attachment( $id ) || self::pending( $id ) ) {
				continue;
			}
			if ( Waveforms::attachment_record( $id, true ) ) {
				delete_post_meta( $id, self::FAILED );
				continue;
			}
			$failed = get_post_meta( $id, self::FAILED, true );
			return self::failure( $id, is_array( $failed ) && is_string( $failed['code'] ?? null ) ? $failed['code'] : 'error' );
		}
		return array( 'state' => 'idle' );
	}

	/** The explicitly invoked CLI provider shares the browser's site lease,
	 * source ticket, pending marker and insert-only save. No web execution path.
	 * Failed local decoding leaves the job pending for browser/manual recovery.
	 */
	public static function process_local( callable $generate ): array {
		if ( ! defined( 'WP_CLI' ) || ! WP_CLI || 'cli' !== PHP_SAPI ||
			! get_current_user_id() || ! current_user_can( 'manage_options' ) || ! Schema::available() ) {
			throw new \RuntimeException( 'An authorized WordPress CLI administrator is required.' );
		}
		$job = self::claim();
		if ( 'ready' !== $job['state'] ) {
			return $job;
		}
		$token = $job['lease'];
		$id = $job['source']['id'];
		try {
			$lease = self::owned( $token );
			if ( ! $lease ) {
				throw new \RuntimeException( 'The waveform job is no longer owned.' );
			}
			$marker = $lease['value']['marker'];
			$renew = static function () use ( $token, $id, $marker ): void {
				$lease = self::owned( $token );
				clean_post_cache( $id );
				if ( ! $lease || ! Waveforms::can_edit_attachment( $id ) ||
					! self::is_pending( $id, $marker ) ) {
					throw new \RuntimeException( 'The waveform job, source or permission changed.' );
				}
				if ( ! self::renew_lease( $lease ) ) {
					throw new \RuntimeException( 'The waveform lease changed.' );
				}
			};
			$renew();
			$json = $generate( $job['source'], $renew );
			$renew();
			$result = Waveforms::save_generated( 'media', $id, '', $job['source']['ticket'], $json, $marker );
			if ( is_wp_error( $result ) ) {
				throw new \RuntimeException( 'The waveform was not saved; check the recording, source revision and existing waveform in WordPress.' );
			}
			self::clear_pending( $id, $marker );
			if ( ! self::pending( $id ) ) {
				delete_post_meta( $id, self::FAILED );
			}
			return array( 'state' => 'saved', 'id' => $id );
		} finally {
			self::release( $token );
		}
	}

	private static function posted( string $key ): string {
		return isset( $_POST[ $key ] ) && is_string( $_POST[ $key ] ) ? wp_unslash( $_POST[ $key ] ) : '';
	}

	public static function ajax(): void {
		if ( 'POST' !== ( $_SERVER['REQUEST_METHOD'] ?? '' ) || ! current_user_can( 'manage_options' ) ||
			! check_ajax_referer( self::NONCE, '_ajax_nonce', false ) ) {
			wp_send_json_error( array( 'code' => 'authorization' ), 403 );
		}
		if ( ! Schema::available() ) {
			wp_send_json_error( array( 'code' => 'authorization' ), 403 );
		}
		$operation = self::posted( 'operation' );
		if ( 'claim' === $operation ) {
			wp_send_json_success( self::claim() );
		}
		$token = self::posted( 'lease' );
		if ( 'release' === $operation ) {
			self::release( $token );
			wp_send_json_success( array( 'state' => 'pending' ) );
		}
		if ( ! in_array( $operation, array( 'renew', 'failed', 'save' ), true ) ) {
			wp_send_json_error( array( 'code' => 'invalid' ), 400 );
		}
		$lease = self::owned( $token );
		if ( ! $lease ) {
			wp_send_json_error( array( 'code' => 'changed' ), 409 );
		}
		$value = $lease['value'];
		$id = $value['id'];
		$marker = $value['marker'];
		if ( ! Waveforms::can_edit_attachment( $id ) || ! self::is_pending( $id, $marker ) ) {
			self::release( $token );
			wp_send_json_error( array( 'code' => 'changed' ), 409 );
		}
		if ( 'renew' === $operation ) {
			if ( ! self::renew_lease( $lease ) ) {
				wp_send_json_error( array( 'code' => 'changed' ), 409 );
			}
			wp_send_json_success( array( 'state' => 'running' ) );
		}
		if ( 'failed' === $operation ) {
			$code = self::posted( 'code' );
			// Browser/decoder availability is not a permanent source failure.
			if ( 'unsupported' === $code ) {
				self::release( $token );
				wp_send_json_success( array( 'state' => 'pending' ) );
			}
			$allowed = array( 'network', 'changed', 'format', 'limit', 'decoder', 'duration', 'timeout', 'error' );
			$code = in_array( $code, $allowed, true ) ? $code : 'error';
			self::fail_job( $id, $marker, $code );
			self::release( $token );
			wp_send_json_success( self::failure( $id, $code ) );
		}
		// Existing explicit import wins; never overwrite it with an auto job.
		if ( Waveforms::attachment_record( $id, true ) ) {
			self::clear_pending( $id, $marker );
			self::release( $token );
			wp_send_json_success( array( 'state' => 'saved' ) );
		}
		$result = Waveforms::save_generated( 'media', $id, '', self::posted( 'ticket' ), self::posted( 'waveform_json' ), $marker );
		if ( is_wp_error( $result ) ) {
			// A manual import may have completed while this job was saving.
			wp_cache_delete( $id, 'post_meta' );
			if ( Waveforms::attachment_record( $id, true ) ) {
				self::clear_pending( $id, $marker );
				self::release( $token );
				wp_send_json_success( array( 'state' => 'saved' ) );
			}
			self::fail_job( $id, $marker, 'source' );
			self::release( $token );
			wp_send_json_error( array( 'code' => 'source' ), 409 );
		}
		self::clear_pending( $id, $marker );
		if ( ! self::pending( $id ) ) {
			delete_post_meta( $id, self::FAILED );
		}
		self::release( $token );
		wp_send_json_success( array( 'state' => 'saved' ) );
	}

	public static function assets( string $hook, string $plugin_file ): void {
		if ( is_network_admin() || is_user_admin() || ! current_user_can( 'manage_options' ) || ! Schema::available() ||
			! in_array( $hook, array( 'index.php', 'upload.php', 'media-new.php', 'post.php', 'post-new.php',
				'toplevel_page_roxyplayer', 'roxyplayer_page_roxyplayer-settings', 'roxyplayer_page_roxyplayer-waveforms' ), true ) ) {
			return;
		}
		wp_enqueue_style( 'roxyplayer-waveform-queue', plugins_url( 'assets/waveform-queue.css', $plugin_file ), array(), Engine::VERSION );
		wp_enqueue_script( 'roxyplayer-waveform-queue', plugins_url( 'assets/waveform-queue.js', $plugin_file ), array(), Engine::VERSION, true );
		wp_localize_script( 'roxyplayer-waveform-queue', 'roxyplayerWaveformQueue', array(
			'ajaxUrl' => admin_url( 'admin-ajax.php' ),
			'workerUrl' => add_query_arg( 'ver', Engine::VERSION, plugins_url( 'assets/waveform-mp3-worker.js', $plugin_file ) ),
			'nonce' => wp_create_nonce( self::NONCE ),
			'manageUrl' => add_query_arg( 'page', 'roxyplayer-waveforms', admin_url( 'admin.php' ) ),
			'timeout' => Waveforms::GENERATE_TIMEOUT * 1000,
			'generation' => Waveforms::generation_contract(),
			'strings' => array(
				'title' => __( 'RoxyPlayer · Waveform generation', 'roxyplayer-lite' ),
				'prepare' => __( 'Upload complete. Preparing waveform…', 'roxyplayer-lite' ),
				'scan' => __( 'Scanning MP3 frames…', 'roxyplayer-lite' ),
				'decode' => __( 'Generating waveform…', 'roxyplayer-lite' ),
				'save' => __( 'Saving waveform…', 'roxyplayer-lite' ),
				'saved' => __( 'Waveform ready.', 'roxyplayer-lite' ),
				'busy' => __( 'Another waveform job is running.', 'roxyplayer-lite' ),
				'pause' => __( 'Pause', 'roxyplayer-lite' ),
				'resume' => __( 'Resume', 'roxyplayer-lite' ),
				'paused' => __( 'Paused. Recording remains available; generation will restart on resume.', 'roxyplayer-lite' ),
				'manage' => __( 'Manage waveform', 'roxyplayer-lite' ),
				'dismiss' => __( 'Dismiss', 'roxyplayer-lite' ),
				'pending' => __( 'Waiting for a compatible administrator browser.', 'roxyplayer-lite' ),
				'unsupported' => __( 'Waveform queued. This browser cannot generate it; use a compatible browser or manual import.', 'roxyplayer-lite' ),
				'network' => __( 'Generation needs consistent readable byte ranges. Check the audio host, then retry in Waveforms.', 'roxyplayer-lite' ),
				'format' => __( 'Unsupported or incomplete MP3. Use manual waveform import.', 'roxyplayer-lite' ),
				'limit' => __( 'Generator limit exceeded. Use manual waveform import.', 'roxyplayer-lite' ),
				'decoder' => __( 'MP3 decoder could not complete generation. Retry in Waveforms or import peaks.', 'roxyplayer-lite' ),
				'duration' => __( 'Duration mismatch. Check the recording and retry in Waveforms.', 'roxyplayer-lite' ),
				'timeout' => __( 'Generation time limit reached. Retry in Waveforms or import peaks.', 'roxyplayer-lite' ),
				'changed' => __( 'Source or job changed. No partial waveform was saved.', 'roxyplayer-lite' ),
				'source' => __( 'Source could not be verified or saved. Check it in Waveforms.', 'roxyplayer-lite' ),
				'error' => __( 'Waveform generation could not finish. Check saved status in Waveforms.', 'roxyplayer-lite' ),
				'connection' => __( 'Connection interrupted. The pending recording will be checked again.', 'roxyplayer-lite' ),
				'authorization' => __( 'Waveform queue authorization expired. Refresh the administration page.', 'roxyplayer-lite' ),
				'progress' => __( 'Waveform generation progress', 'roxyplayer-lite' ),
			),
		) );
	}
}
