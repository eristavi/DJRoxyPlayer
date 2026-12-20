<?php
/**
 * Durable MP3 upload queue for browser workers.
 *
 * @package RoxyPlayer
 */

namespace RoxyPlayer;

defined( 'ABSPATH' ) || exit;

/** Coordinate durable browser waveform jobs with bounded site-local leases. */
final class Waveform_Queue {
	public const PENDING        = '_roxyplayer_waveform_pending_v1';
	public const FAILED         = '_roxyplayer_waveform_failed_v1';
	private const LEASE         = 'roxyplayer_waveform_auto_lease_v1';
	private const LEASE_SECONDS = 180;
	private const PENDING_BATCH = 20;
	private const FAILED_BATCH  = 8;
	private const NONCE         = 'roxyplayer_waveform_queue';
	/**
	 * Touched attachment source epochs indexed by site and attachment.
	 *
	 * @var array
	 */
	private static array $touched = array();

	/**
	 * Register the native media lifecycle hooks and authorized browser queue actions.
	 *
	 * @param string $plugin_file Main plugin entry file used to resolve asset URLs.
	 * @return void
	 */
	public static function register( string $plugin_file ): void {
		add_action( 'add_attachment', array( self::class, 'touch' ) );
		foreach ( array( 'added_post_meta', 'updated_post_meta' ) as $hook ) {
			// Observe the old saved-waveform state before the existing invalidation.
			add_action( $hook, array( self::class, 'media_changed' ), 9, 3 );
		}
		add_action( 'shutdown', array( self::class, 'enqueue_touched' ) );
		add_action(
			'admin_enqueue_scripts',
			static function ( string $hook ) use ( $plugin_file ): void {
				self::assets( $hook, $plugin_file );
			}
		);
		add_action( 'wp_ajax_roxyplayer_waveform_queue', array( self::class, 'ajax' ) );
	}

	/**
	 * Remember the source epoch of a newly touched attachment until upload handling completes.
	 *
	 * @param int $id Native attachment ID.
	 * @return void
	 */
	public static function touch( int $id ): void {
		if ( Schema::available() && Waveforms::is_mp3_attachment( $id ) ) {
			self::$touched[ get_current_blog_id() ][ $id ] = Waveforms::epoch( $id );
		}
	}

	/**
	 * Mark eligible native media metadata changes for deferred queue admission.
	 *
	 * @param mixed  $meta_id Native metadata identifier or identifiers supplied by the hook.
	 * @param int    $id      Native attachment ID.
	 * @param string $key     Native metadata key supplied by the hook.
	 * @return void
	 */
	public static function media_changed( mixed $meta_id, int $id, string $key ): void {
		if ( '_wp_attached_file' === $key ||
			( '_wp_attachment_metadata' === $key &&
				( metadata_exists( 'post', $id, self::PENDING ) || metadata_exists( 'post', $id, Waveforms::META ) ||
					metadata_exists( 'post', $id, self::FAILED ) ) ) ) {
			self::touch( $id );
		}
	}

	/**
	 * Called by the invalidation hook after the source fence is changed.
	 *
	 * @param int    $id    Native attachment ID.
	 * @param string $epoch Current source mutation epoch.
	 * @return void
	 */
	public static function source_invalidated( int $id, string $epoch ): void {
		$site = get_current_blog_id();
		if ( isset( self::$touched[ $site ][ $id ] ) ) {
			self::$touched[ $site ][ $id ] = $epoch;
		}
	}

	/** Native upload/metadata handling completes before a job becomes visible.
	 * Only a small metadata marker is written; never read the audio contents.
	 */
	public static function enqueue_touched(): void {
		foreach ( self::$touched as $site => $ids ) {
			$switched = get_current_blog_id() !== (int) $site;
			if ( $switched && ! switch_to_blog( (int) $site ) ) {
				continue;
			}
			try {
				if ( ! Schema::available() ) {
					continue;
				}
				foreach ( $ids as $raw_id => $epoch ) {
					$id = (int) $raw_id;
					if ( ! Waveforms::is_mp3_attachment( $id ) || ! hash_equals( $epoch, Waveforms::epoch( $id ) ) || Waveforms::attachment_record( $id, true ) ) {
						continue;
					}
					// The native upload lifecycle is independent of the short
					// plugin write guard. Never wait for a decoder or admin.
					// A source epoch is also the pending marker when available,
					// making repeated enqueue for the same source idempotent.
					$marker   = preg_match( '/^[a-f0-9-]{36}$/D', $epoch ) ? $epoch : wp_generate_uuid4();
					$previous = self::pending( $id );
					if ( $previous !== $marker && hash_equals( $epoch, Waveforms::epoch( $id ) ) ) {
						if ( '' === $previous ) {
							add_post_meta( $id, self::PENDING, $marker, true );
						} else {
							update_post_meta( $id, self::PENDING, $marker, $previous );
						}
					}
					if ( ! hash_equals( $epoch, Waveforms::epoch( $id ) ) ) {
						self::clear_pending( $id, $marker );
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

	/**
	 * Read the current attachment pending marker.
	 *
	 * @param int $id Native attachment ID.
	 * @return string
	 */
	public static function pending( int $id ): string {
		$value = get_post_meta( $id, self::PENDING, true );
		return is_string( $value ) && preg_match( '/^[a-f0-9-]{36}$/D', $value ) ? $value : '';
	}

	/**
	 * Check that the exact expected marker is still pending.
	 *
	 * @param int    $id     Native attachment ID.
	 * @param string $marker Exact expected pending marker.
	 * @return bool
	 */
	public static function is_pending( int $id, string $marker ): bool {
		// Recheck across concurrent upload, import and removal requests.
		wp_cache_delete( $id, 'post_meta' );
		return '' !== $marker && hash_equals( $marker, self::pending( $id ) );
	}

	/**
	 * Clear only the matching pending marker after a confirmed operation.
	 *
	 * @param int    $id     Native attachment ID.
	 * @param string $marker Exact expected pending marker.
	 * @return void
	 */
	public static function clear_pending( int $id, string $marker ): void {
		if ( '' !== $marker ) {
			delete_post_meta( $id, self::PENDING, $marker );
		}
	}

	/**
	 * Remove the attachment's owned automatic generation markers.
	 *
	 * @param int $id Native attachment ID.
	 * @return void
	 */
	public static function cancel_attachment( int $id ): void {
		delete_post_meta( $id, self::PENDING );
		delete_post_meta( $id, self::FAILED );
	}

	/**
	 * Remove only queue-owned options and metadata during an explicitly authorized cleanup.
	 *
	 * @return void
	 */
	public static function delete_owned_data(): void {
		delete_post_meta_by_key( self::PENDING );
		delete_post_meta_by_key( self::FAILED );
		delete_option( self::LEASE );
	}

	/**
	 * Bounded keyset traversal. A cursor is not permission or job ownership.
	 *
	 * @param string $key    Owned metadata key to query.
	 * @param int    $limit  Maximum candidate count to read.
	 * @param int    $cursor Current keyset traversal cursor.
	 * @return array|null
	 */
	private static function ids( string $key, int $limit, int $cursor ): ?array {
		global $wpdb;
		$mimes = Waveforms::MP3_MIMES;
		// Use literal SQL for both keyset directions; all values are prepared.
		if ( self::FAILED === $key ) {
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Live descending keyset scan; native post and metadata caches are primed below, not the changing candidate list.
			$rows = $wpdb->get_results(
				$wpdb->prepare(
					"SELECT p.* FROM %i AS p WHERE p.post_type = 'attachment' AND p.post_status IN ('inherit','publish','private')
				 AND p.post_mime_type IN (%s,%s,%s) AND (%d = 0 OR p.ID < %d)
				 AND EXISTS (SELECT 1 FROM %i AS m WHERE m.post_id = p.ID AND m.meta_key = %s)
				 ORDER BY p.ID DESC LIMIT %d",
					$wpdb->posts,
					$mimes[0],
					$mimes[1],
					$mimes[2],
					$cursor,
					$cursor,
					$wpdb->postmeta,
					$key,
					$limit
				)
			);
		} else {
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Live ascending keyset scan; native post and metadata caches are primed below, not the changing candidate list.
			$rows = $wpdb->get_results(
				$wpdb->prepare(
					"SELECT p.* FROM %i AS p WHERE p.post_type = 'attachment' AND p.post_status IN ('inherit','publish','private')
				 AND p.post_mime_type IN (%s,%s,%s) AND (%d = 0 OR p.ID > %d)
				 AND EXISTS (SELECT 1 FROM %i AS m WHERE m.post_id = p.ID AND m.meta_key = %s)
				 ORDER BY p.ID ASC LIMIT %d",
					$wpdb->posts,
					$mimes[0],
					$mimes[1],
					$mimes[2],
					$cursor,
					$cursor,
					$wpdb->postmeta,
					$key,
					$limit
				)
			);
		}
		if ( $wpdb->last_error || ! is_array( $rows ) ) {
			return null;
		}
		if ( ! $rows ) {
			return array();
		}
		update_post_cache( $rows );
		$ids = array_map( 'intval', wp_list_pluck( $rows, 'ID' ) );
		update_meta_cache( 'post', $ids );
		return $ids;
	}

	/**
	 * Normalize the stored keyset traversal cursors.
	 *
	 * @param array $value Lease state and traversal fields.
	 * @return array
	 */
	private static function cursors( array $value ): array {
		return array(
			'cursor'       => Playlist_Writer::id( $value['cursor'] ?? 0 ) ?? 0,
			'failedCursor' => Playlist_Writer::id( $value['failedCursor'] ?? 0 ) ?? 0,
		);
	}


	/**
	 * Resolve the display label of a queued attachment.
	 *
	 * @param int $id Native attachment ID.
	 * @return string
	 */
	private static function label( int $id ): string {
		return mb_substr( wp_strip_all_tags( get_the_title( $id ) ), 0, 180 );
	}

	/**
	 * Build the native waveform management link for an attachment.
	 *
	 * @param int $id Native attachment ID.
	 * @return string
	 */
	private static function manage_url( int $id ): string {
		return add_query_arg(
			array(
				'page'          => 'roxyplayer-waveforms',
				'attachment_id' => $id,
			),
			admin_url( 'admin.php' )
		);
	}

	/** Atomic per-site lease in an owned, non-autoloaded option. No background
	 * server task. Direct reads and compare-and-swap avoid object-cache races.
	 */
	private static function lease(): array {
		global $wpdb;
		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Current lease bytes are required on every ownership/heartbeat check; cached values could authorize an expired or replaced owner.
		$raw   = $wpdb->get_var( $wpdb->prepare( 'SELECT option_value FROM %i WHERE option_name = %s', $wpdb->options, self::LEASE ) );
		$value = is_string( $raw ) && strlen( $raw ) <= 1024 ? json_decode( $raw, true, 4 ) : null;
		return array(
			'raw'   => is_string( $raw ) ? $raw : null,
			'value' => is_array( $value ) ? $value : array(),
			'error' => (bool) $wpdb->last_error,
		);
	}

	/**
	 * Atomically insert or replace the exact prior queue lease and invalidate native caches.
	 *
	 * @param string|null $old   Exact previous option bytes, or null for a new lease.
	 * @param array       $value Lease state and traversal fields.
	 * @return bool
	 */
	private static function write_lease( ?string $old, array $value ): bool {
		global $wpdb;
		$next = wp_json_encode( $value );
		if ( ! is_string( $next ) ) {
			return false;
		}
		if ( null === $old ) {
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery -- Atomic first-claim insert; native option caches invalidated after success.
			$count = $wpdb->query(
				$wpdb->prepare(
					"INSERT IGNORE INTO %i (option_name, option_value, autoload) VALUES (%s, %s, 'off')",
					$wpdb->options,
					self::LEASE,
					$next
				)
			);
		} else {
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery -- Exact-value CAS protects owner, heartbeat and cursors; native option caches invalidated after success.
			$count = $wpdb->query(
				$wpdb->prepare(
					"UPDATE %i SET option_value = %s, autoload = 'off' WHERE option_name = %s AND BINARY option_value = %s",
					$wpdb->options,
					$next,
					self::LEASE,
					$old
				)
			);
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

	/**
	 * Check that a queue lease has the required fields and has not expired.
	 *
	 * @param array $value Lease state and traversal fields.
	 * @return bool
	 */
	private static function live( array $value ): bool {
		return is_int( $value['expires'] ?? null ) && $value['expires'] > time() &&
			is_int( $value['id'] ?? null ) && $value['id'] > 0 &&
			is_int( $value['user'] ?? null ) && is_string( $value['token'] ?? null ) &&
			is_string( $value['marker'] ?? null );
	}

	/**
	 * Resolve a matching lease for the current authorized owner.
	 *
	 * @param string $token        Current queue lease identifier.
	 * @param bool   $require_live Whether an unexpired lease is required.
	 * @return array|null
	 */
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

	/**
	 * Recheck the exact automatic owner and source marker at persistence.
	 *
	 * @param int    $id     Native attachment ID.
	 * @param string $marker Exact expected pending marker.
	 * @param string $token  Current queue lease identifier.
	 * @return bool
	 */
	public static function owns_pending( int $id, string $marker, string $token ): bool {
		$lease = self::owned( $token );
		return $lease && $lease['value']['id'] === $id && hash_equals( $lease['value']['marker'], $marker ) && self::is_pending( $id, $marker );
	}

	/**
	 * Renew at most three minutes from now, never accumulate time by
	 * repeatedly renewing in the same second. An unchanged expiry needs
	 * no write; callers have already verified the live owner and marker.
	 *
	 * @param array $lease Current validated lease and its stored bytes.
	 * @return bool
	 */
	private static function renew_lease( array $lease ): bool {
		$value   = $lease['value'];
		$expires = time() + self::LEASE_SECONDS;
		if ( $value['expires'] === $expires ) {
			return true;
		}
		$value['expires'] = $expires;
		return self::write_lease( $lease['raw'], $value );
	}

	/**
	 * Release only the lease held by the matching owner.
	 *
	 * @param string $token Current queue lease identifier.
	 * @return void
	 */
	private static function release( string $token ): void {
		// A concurrent heartbeat may win the first compare-and-swap.
		// Retry only while the same user/token still owns this exact lease.
		for ( $attempt = 0; $attempt < 3; ++$attempt ) {
			$lease = self::owned( $token, false );
			if ( ! $lease || self::write_lease( $lease['raw'], self::cursors( $lease['value'] ) ) ) {
				return;
			}
		}
	}

	/**
	 * A competing save/import must not be changed into a failed job.
	 *
	 * @param int    $id     Native attachment ID.
	 * @param string $marker Exact expected pending marker.
	 * @param string $code   Failure result code.
	 * @param string $token  Current queue lease identifier.
	 * @return bool
	 */
	private static function fail_job( int $id, string $marker, string $code, string $token ): bool {
		$result = Waveforms::with_mutation(
			static function ( callable $owns ) use ( $id, $marker, $code, $token ): bool {
				$epoch = Waveforms::epoch( $id );
				if ( ! $owns() || ! self::owns_pending( $id, $marker, $token ) || ! Waveforms::can_edit_attachment( $id ) || Waveforms::attachment_record( $id, true ) ) {
					return false;
				}
				// Persist the recovery marker before consuming the pending job.
				// If the write fails or source changes, leave pending work intact.
				$failure = array(
					'code'   => $code,
					'time'   => time(),
					'marker' => $marker,
					'epoch'  => $epoch,
				);
				update_post_meta( $id, self::FAILED, $failure );
				if ( ! $owns() || ! self::owns_pending( $id, $marker, $token ) ||
				! hash_equals( $epoch, Waveforms::epoch( $id ) ) || get_post_meta( $id, self::FAILED, true ) !== $failure ||
				! delete_post_meta( $id, self::PENDING, $marker ) ) {
					if ( $owns() ) {
						delete_post_meta( $id, self::FAILED, $failure );
					}
					return false;
				}
				if ( ! $owns() ) {
					return false;
				}
				if ( ! hash_equals( $epoch, Waveforms::epoch( $id ) ) || self::pending( $id ) ) {
					delete_post_meta( $id, self::FAILED, $failure );
					return false;
				}
				return true;
			}
		);
		return true === $result;
	}

	/**
	 * Settle matching pending work after a valid saved waveform is confirmed.
	 *
	 * @param int         $id     Native attachment ID.
	 * @param string      $marker Exact expected pending marker.
	 * @param string|null $token  Current queue lease identifier.
	 * @return bool
	 */
	private static function settle_saved( int $id, string $marker, ?string $token = null ): bool {
		$result = Waveforms::with_mutation(
			static function ( callable $owns ) use ( $id, $marker, $token ): bool {
				$epoch = Waveforms::epoch( $id );
				if ( ! $owns() || ! Waveforms::can_edit_attachment( $id ) ||
				( null === $token ? ! self::is_pending( $id, $marker ) : ! self::owns_pending( $id, $marker, $token ) ) ||
				! Waveforms::attachment_record( $id, true ) ) {
					return false;
				}
				self::clear_pending( $id, $marker );
				if ( $owns() && hash_equals( $epoch, Waveforms::epoch( $id ) ) && ! self::pending( $id ) && Waveforms::attachment_record( $id, true ) ) {
					$failed = get_post_meta( $id, self::FAILED, true );
					if ( is_array( $failed ) ) {
						delete_post_meta( $id, self::FAILED, $failed );
					}
					return true;
				}
				return false;
			}
		);
		return true === $result;
	}

	/**
	 * Return bounded, user-facing information about a failed automatic waveform job.
	 *
	 * @param int    $id   Native attachment ID.
	 * @param string $code Failure result code.
	 * @return array
	 */
	private static function failure( int $id, string $code ): array {
		return array(
			'state' => 'failed',
			'id'    => $id,
			'title' => self::label( $id ),
			'code'  => $code,
			'url'   => self::manage_url( $id ),
		);
	}

	/** Only bounded candidate lookups, no historical library scan. */
	private static function claim(): array {
		$lease = self::lease();
		if ( $lease['error'] || self::live( $lease['value'] ) ) {
			return array( 'state' => 'busy' );
		}
		$cursors     = self::cursors( $lease['value'] );
		$pending_ids = self::ids( self::PENDING, self::PENDING_BATCH, $cursors['cursor'] );
		if ( null === $pending_ids ) {
			return array( 'state' => 'busy' );
		}
		foreach ( $pending_ids as $raw_id ) {
			$id = (int) $raw_id;
			if ( ! Waveforms::can_edit_attachment( $id ) || ! Waveforms::is_mp3_attachment( $id ) ) {
				continue;
			}
			$marker = self::pending( $id );
			if ( '' === $marker ) {
				continue;
			}
			if ( Waveforms::attachment_record( $id, true ) ) {
				// A temporary or persistent cleanup failure must not pin the
				// traversal to this already-saved candidate.
				self::settle_saved( $id, $marker );
				continue;
			}
			$token  = wp_generate_uuid4();
			$record = array(
				'id'           => $id,
				'marker'       => $marker,
				'token'        => $token,
				'user'         => get_current_user_id(),
				'expires'      => time() + self::LEASE_SECONDS,
				'cursor'       => $id,
				'failedCursor' => $cursors['failedCursor'],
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
				$failed = self::fail_job( $id, $marker, 'source', $token );
				self::release( $token );
				return $failed ? self::failure( $id, 'source' ) : array( 'state' => 'busy' );
			}
			return array(
				'state'  => 'ready',
				'lease'  => $token,
				'source' => $details,
				'title'  => self::label( $id ),
				'url'    => self::manage_url( $id ),
			);
		}
		// Advance across skipped candidates, then wrap at the end of the ring.
		// This cursor survives admin tabs and later browser sessions.
		$next           = $cursors;
		$next['cursor'] = count( $pending_ids ) === self::PENDING_BATCH ? (int) end( $pending_ids ) : 0;
		$failed_ids     = self::ids( self::FAILED, self::FAILED_BATCH, $cursors['failedCursor'] );
		if ( null === $failed_ids ) {
			return array( 'state' => 'busy' );
		}
		$next['failedCursor'] = count( $failed_ids ) === self::FAILED_BATCH ? (int) end( $failed_ids ) : 0;
		$recovery             = null;
		// Surface one editable failed upload, without retry storms.
		foreach ( $failed_ids as $raw_id ) {
			$id = (int) $raw_id;
			if ( ! Waveforms::can_edit_attachment( $id ) || self::pending( $id ) ) {
				continue;
			}
			if ( Waveforms::attachment_record( $id, true ) ) {
				continue;
			}
			$epoch  = Waveforms::epoch( $id );
			$failed = get_post_meta( $id, self::FAILED, true );
			// Legacy recovery markers remain readable. New markers are bound
			// to their source epoch and never shown for a superseding job.
			if ( ! is_array( $failed ) || ( isset( $failed['epoch'] ) && $failed['epoch'] !== $epoch ) || self::pending( $id ) ) {
				continue;
			}
			$recovery             = self::failure( $id, is_array( $failed ) && is_string( $failed['code'] ?? null ) ? $failed['code'] : 'error' );
			$next['failedCursor'] = $id;
			break;
		}
		if ( $next !== $lease['value'] && ! self::write_lease( $lease['raw'], $next ) ) {
			return array( 'state' => 'busy' );
		}
		return $recovery ?? array( 'state' => $next['cursor'] ? 'scanning' : 'idle' );
	}

	/**
	 * Dispatch authorized browser queue operations after request validation.
	 *
	 * @return void
	 */
	public static function ajax(): void {
		// phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- Require the exact POST method below; do not normalize an invalid method.
		$method = isset( $_SERVER['REQUEST_METHOD'] ) && is_string( $_SERVER['REQUEST_METHOD'] ) ? wp_unslash( $_SERVER['REQUEST_METHOD'] ) : '';
		if ( 'POST' !== $method || ! current_user_can( 'manage_options' ) ||
			! check_ajax_referer( self::NONCE, '_ajax_nonce', false ) ) {
			wp_send_json_error( array( 'code' => 'authorization' ), 403 );
		}
		if ( ! Schema::available() ) {
			wp_send_json_error( array( 'code' => 'authorization' ), 403 );
		}
		// phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- Exact operation allowlist and dispatch below.
		$operation = isset( $_POST['operation'] ) && is_string( $_POST['operation'] ) ? wp_unslash( $_POST['operation'] ) : '';
		if ( 'claim' === $operation ) {
			wp_send_json_success( self::claim() );
		}
		// phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- owned/release validates token format, owner and exact hash; preserve opaque value.
		$token = isset( $_POST['lease'] ) && is_string( $_POST['lease'] ) ? wp_unslash( $_POST['lease'] ) : '';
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
		$value  = $lease['value'];
		$id     = $value['id'];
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
			// phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- Exact unsupported status or allowed failure codes below.
			$code = isset( $_POST['code'] ) && is_string( $_POST['code'] ) ? wp_unslash( $_POST['code'] ) : '';
			// Browser/decoder availability is not a permanent source failure.
			if ( 'unsupported' === $code ) {
				self::release( $token );
				wp_send_json_success( array( 'state' => 'pending' ) );
			}
			$allowed = array( 'network', 'changed', 'format', 'limit', 'decoder', 'duration', 'timeout', 'error' );
			$code    = in_array( $code, $allowed, true ) ? $code : 'error';
			$failed  = self::fail_job( $id, $marker, $code, $token );
			self::release( $token );
			if ( ! $failed ) {
				wp_send_json_error( array( 'code' => 'busy' ), 409 );
			}
			wp_send_json_success( self::failure( $id, $code ) );
		}
		// Existing explicit import wins; never overwrite it with an auto job.
		if ( Waveforms::attachment_record( $id, true ) ) {
			$saved = self::settle_saved( $id, $marker, $token );
			self::release( $token );
			if ( ! $saved ) {
				wp_send_json_error( array( 'code' => 'busy' ), 409 );
			}
			wp_send_json_success( array( 'state' => 'saved' ) );
		}
		// phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- Source-bound ticket format, expiry and HMAC validated inside save_generated.
		$ticket = isset( $_POST['ticket'] ) && is_string( $_POST['ticket'] ) ? wp_unslash( $_POST['ticket'] ) : '';
		// phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- Waveforms::parse_import checks exact JSON, size and peak ranges; preserve bytes.
		$json   = isset( $_POST['waveform_json'] ) && is_string( $_POST['waveform_json'] ) ? wp_unslash( $_POST['waveform_json'] ) : '';
		$result = Waveforms::save_generated( 'media', $id, '', $ticket, $json, $marker, $token );
		if ( is_wp_error( $result ) ) {
			// Contention or an unconfirmed write is not a permanent source
			// error. Let a later claim recheck saved data and pending work.
			$code = $result->get_error_code();
			if ( in_array( $code, array( 'roxyplayer_waveform_busy', 'roxyplayer_waveform_uncertain' ), true ) ) {
				self::release( $token );
				wp_send_json_error( array( 'code' => 'roxyplayer_waveform_busy' === $code ? 'busy' : 'saveUnknown' ), 409 );
			}
			wp_cache_delete( $id, 'post_meta' );
			if ( Waveforms::attachment_record( $id, true ) ) {
				$saved = self::settle_saved( $id, $marker, $token );
				self::release( $token );
				if ( $saved ) {
					wp_send_json_success( array( 'state' => 'saved' ) );
				}
				wp_send_json_error( array( 'code' => 'changed' ), 409 );
			}
			$failed = self::fail_job( $id, $marker, 'source', $token );
			self::release( $token );
			wp_send_json_error( array( 'code' => $failed ? 'source' : 'changed' ), 409 );
		}
		self::release( $token );
		wp_send_json_success( array( 'state' => 'saved' ) );
	}

	/**
	 * Enqueue the browser generation queue only on eligible administration screens.
	 *
	 * @param string $hook        Current WordPress administration screen hook.
	 * @param string $plugin_file Main plugin entry file used to resolve asset URLs.
	 * @return void
	 */
	public static function assets( string $hook, string $plugin_file ): void {
		if ( is_network_admin() || is_user_admin() || ! current_user_can( 'manage_options' ) || ! Schema::available() ||
			! in_array(
				$hook,
				array(
					'index.php',
					'upload.php',
					'media-new.php',
					'post.php',
					'post-new.php',
					'toplevel_page_roxyplayer',
					'roxyplayer_page_roxyplayer-settings',
					'roxyplayer_page_roxyplayer-waveforms',
				),
				true
			) ) {
			return;
		}
		// Keep the durable runner active on eligible screens, but expose UI only
		// in the Media Library, media upload and RoxyPlayer's own screens.
		$show_status = in_array(
			$hook,
			array( 'upload.php', 'media-new.php', 'toplevel_page_roxyplayer', 'roxyplayer_page_roxyplayer-settings', 'roxyplayer_page_roxyplayer-waveforms' ),
			true
		);
		if ( $show_status ) {
			wp_enqueue_style( 'roxyplayer-waveform-queue', plugins_url( 'assets/waveform-queue.css', $plugin_file ), array(), Engine::VERSION );
		}
		wp_enqueue_script( 'roxyplayer-waveform-queue', plugins_url( 'assets/waveform-queue.js', $plugin_file ), array(), Engine::VERSION, true );
		wp_localize_script(
			'roxyplayer-waveform-queue',
			'roxyplayerWaveformQueue',
			array(
				'showStatus' => $show_status,
				'viewerId'   => get_current_user_id(),
				'ajaxUrl'    => admin_url( 'admin-ajax.php' ),
				'workerUrl'  => add_query_arg( 'ver', Engine::VERSION, plugins_url( 'assets/waveform-mp3-worker.js', $plugin_file ) ),
				'nonce'      => wp_create_nonce( self::NONCE ),
				'manageUrl'  => add_query_arg( 'page', 'roxyplayer-waveforms', admin_url( 'admin.php' ) ),
				'timeout'    => Waveforms::GENERATE_TIMEOUT * 1000,
				'generation' => Waveforms::generation_contract(),
				'strings'    => array(
					'title'         => __( 'RoxyPlayer · Waveform generation', 'roxyplayer-lite' ),
					'prepare'       => __( 'Upload complete. Preparing waveform…', 'roxyplayer-lite' ),
					'scan'          => __( 'Scanning MP3 frames…', 'roxyplayer-lite' ),
					'decode'        => __( 'Generating waveform…', 'roxyplayer-lite' ),
					'save'          => __( 'Saving waveform…', 'roxyplayer-lite' ),
					'saved'         => __( 'Waveform ready.', 'roxyplayer-lite' ),
					'busy'          => __( 'Another waveform job is running.', 'roxyplayer-lite' ),
					'pause'         => __( 'Pause', 'roxyplayer-lite' ),
					'resume'        => __( 'Resume', 'roxyplayer-lite' ),
					'paused'        => __( 'Paused. Recording remains available; generation will restart on resume.', 'roxyplayer-lite' ),
					'manage'        => __( 'Manage waveform', 'roxyplayer-lite' ),
					'dismiss'       => __( 'Dismiss', 'roxyplayer-lite' ),
					'pending'       => __( 'Waiting for a compatible administrator browser.', 'roxyplayer-lite' ),
					'unsupported'   => __( 'Waveform queued. This browser cannot generate it; use a compatible browser or manual import.', 'roxyplayer-lite' ),
					'network'       => __( 'Generation needs consistent readable byte ranges. Check the audio host, then retry in Waveforms.', 'roxyplayer-lite' ),
					'format'        => __( 'Unsupported or incomplete MP3. Use manual waveform import.', 'roxyplayer-lite' ),
					'limit'         => __( 'Generator limit exceeded. Use manual waveform import.', 'roxyplayer-lite' ),
					'decoder'       => __( 'MP3 decoder could not complete generation. Retry in Waveforms or import peaks.', 'roxyplayer-lite' ),
					'duration'      => __( 'Duration mismatch. Check the recording and retry in Waveforms.', 'roxyplayer-lite' ),
					'timeout'       => __( 'Generation time limit reached. Retry in Waveforms or import peaks.', 'roxyplayer-lite' ),
					'changed'       => __( 'Source or job changed. No partial waveform was saved.', 'roxyplayer-lite' ),
					'source'        => __( 'Source could not be verified or saved. Check it in Waveforms.', 'roxyplayer-lite' ),
					'error'         => __( 'Waveform generation could not finish. Check saved status in Waveforms.', 'roxyplayer-lite' ),
					'connection'    => __( 'Connection interrupted. The pending recording will be checked again.', 'roxyplayer-lite' ),
					'saveUnknown'   => __( 'The save response could not be confirmed. The saved waveform will be checked before processing again.', 'roxyplayer-lite' ),
					'authorization' => __( 'Waveform queue authorization expired. Refresh the administration page.', 'roxyplayer-lite' ),
					'progress'      => __( 'Waveform generation progress', 'roxyplayer-lite' ),
				),
			)
		);
	}
}
