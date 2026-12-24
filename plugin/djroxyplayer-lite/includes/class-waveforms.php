<?php
/**
 * Site-scoped, source-bound persistent waveform records.
 * Only compact peaks are stored; never audio, PCM or external response bodies.
 *
 * @package DJRoxyPlayer
 */

namespace DJRoxyPlayer;

defined( 'ABSPATH' ) || exit;

/** Own validated waveform records, source revisions and signed read references. */
final class Waveforms {
	public const META                     = '_djroxyplayer_waveform_v1';
	public const EXTERNAL_OPTION          = 'djroxyplayer_external_waveforms_v1';
	public const VERSION                  = Contract::WAVEFORM_VERSION;
	public const POINTS                   = Contract::WAVEFORM_POINTS;
	public const ALGORITHM                = Contract::WAVEFORM_ALGORITHM;
	public const MAX_IMPORT_BYTES         = Contract::WAVEFORM_IMPORT_BYTES;
	public const EXTERNAL_LIMIT           = 128;
	public const EXTERNAL_TTL             = 7 * DAY_IN_SECONDS;
	public const GENERATE_MAX_BYTES       = Contract::GENERATE_MAX_BYTES;
	public const GENERATE_MAX_SECONDS     = Contract::GENERATE_MAX_SECONDS;
	public const GENERATE_TIMEOUT         = Contract::GENERATE_TIMEOUT_SECONDS;
	public const MP3_MIMES                = array( 'audio/mpeg', 'audio/mp3', 'audio/x-mp3' );
	private const GENERATE_TICKET_SECONDS = 2100;
	private const ROUTE                   = Contract::WAVEFORM_ROUTE;
	public const EPOCH_META               = '_djroxyplayer_waveform_epoch_v1';
	private const WRITE_LOCK              = 'djroxyplayer_waveform_write_lock_v1';
	private const WRITE_LOCK_SECONDS      = 60;

	/** Browser-side admission uses the same fixed generation contract.
	 * The server independently validates all submitted records and tickets.
	 */
	public static function generation_contract(): array {
		return array(
			'version'    => self::VERSION,
			'algorithm'  => self::ALGORITHM,
			'points'     => self::POINTS,
			'maxSeconds' => self::GENERATE_MAX_SECONDS,
		);
	}

	/** Metadata changes in the normal WordPress media replacement lifecycle invalidate peaks. */
	public static function register(): void {
		foreach ( array( 'added_post_meta', 'updated_post_meta', 'deleted_post_meta' ) as $hook ) {
			add_action( $hook, array( self::class, 'invalidate_meta' ), 10, 3 );
		}
		add_action( 'rest_api_init', array( self::class, 'rest_routes' ) );
	}

	/**
	 * Invalidate saved peaks and fence pending work after native source metadata changes.
	 *
	 * @param mixed  $meta_id Native metadata identifier or identifiers supplied by the hook.
	 * @param int    $id      Native attachment ID.
	 * @param string $key     Native metadata key supplied by the hook.
	 * @return void
	 */
	public static function invalidate_meta( mixed $meta_id, int $id, string $key ): void {
		if ( ! Schema::available() || ! in_array( $key, array( '_wp_attached_file', '_wp_attachment_metadata' ), true ) || 'attachment' !== get_post_type( $id ) ) {
			return;
		}
		// Native media replacement is outside the plugin's write guard.
		// Fence old tickets immediately, including metadata-only changes;
		// do not wait until shutdown to cancel an old pending marker.
		if ( ! str_starts_with( (string) get_post_mime_type( $id ), 'audio/' ) &&
			! metadata_exists( 'post', $id, self::META ) &&
			! metadata_exists( 'post', $id, Waveform_Queue::PENDING ) &&
			! metadata_exists( 'post', $id, self::EPOCH_META ) ) {
			return;
		}
		$epoch = wp_generate_uuid4();
		update_post_meta( $id, self::EPOCH_META, $epoch );
		Waveform_Queue::cancel_attachment( $id );
		delete_post_meta( $id, self::META );
		Waveform_Queue::source_invalidated( $id, $epoch );
	}

	/**
	 * Fresh source mutation fence; not a media-content hash.
	 *
	 * @param int $id Native attachment ID.
	 * @return string
	 */
	public static function epoch( int $id ): string {
		wp_cache_delete( $id, 'post_meta' );
		$value = get_post_meta( $id, self::EPOCH_META, true );
		return is_string( $value ) ? $value : '';
	}

	/**
	 * Short site-local CAS guard for cooperating plugin metadata writers.
	 * Never held while decoding, fetching media, or waiting for the browser.
	 * Native upload hooks independently fence stale writes. Fail closed if
	 * contention, storage failure or expiry prevents confirming ownership.
	 *
	 * @param callable $operation Callback executed while the short mutation guard is owned.
	 * @return mixed
	 */
	public static function with_mutation( callable $operation ): mixed {
		global $wpdb;
		if ( ! Schema::available() ) {
			return self::error( __( 'The DJRoxy Player database is unavailable or incompatible.', 'djroxyplayer-lite' ) );
		}
		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Read the current CAS guard bytes; a cached lease could authorize a stale owner.
		$old  = $wpdb->get_var( $wpdb->prepare( 'SELECT option_value FROM %i WHERE option_name = %s', $wpdb->options, self::WRITE_LOCK ) );
		$busy = static fn() => new \WP_Error( 'djroxyplayer_waveform_busy', __( 'Another waveform change is being saved. Check the saved status and try again.', 'djroxyplayer-lite' ) );
		if ( $wpdb->last_error ) {
			return $busy();
		}
		$previous = is_string( $old ) && strlen( $old ) <= 256 ? json_decode( $old, true, 3 ) : null;
		if ( is_array( $previous ) && is_int( $previous['expires'] ?? null ) && $previous['expires'] > time() ) {
			return $busy();
		}
		$expires = time() + self::WRITE_LOCK_SECONDS;
		$value   = wp_json_encode(
			array(
				'token'   => wp_generate_uuid4(),
				'expires' => $expires,
			)
		);
		if ( ! is_string( $value ) ) {
			return $busy();
		}
		$count = null === $old ?
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery -- Atomic first-owner acquisition; native option caches invalidated immediately below.
			$wpdb->query( $wpdb->prepare( "INSERT IGNORE INTO %i (option_name, option_value, autoload) VALUES (%s, %s, 'off')", $wpdb->options, self::WRITE_LOCK, $value ) ) :
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery -- Exact byte CAS cannot use update_option; native option caches invalidated immediately below.
			$wpdb->query( $wpdb->prepare( "UPDATE %i SET option_value = %s, autoload = 'off' WHERE option_name = %s AND BINARY option_value = %s", $wpdb->options, $value, self::WRITE_LOCK, $old ) );
		if ( 1 !== $count ) {
			return $busy();
		}
		wp_cache_delete( self::WRITE_LOCK, 'options' );
		wp_cache_delete( 'notoptions', 'options' );
		$alloptions = wp_cache_get( 'alloptions', 'options' );
		if ( is_array( $alloptions ) && array_key_exists( self::WRITE_LOCK, $alloptions ) ) {
			wp_cache_delete( 'alloptions', 'options' );
		}
		$owns = static function () use ( $wpdb, $value, $expires ): bool {
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Ownership and expiry must be checked against the current database value, not any cache.
			$current = $wpdb->get_var( $wpdb->prepare( 'SELECT option_value FROM %i WHERE option_name = %s', $wpdb->options, self::WRITE_LOCK ) );
			return ! $wpdb->last_error && time() < $expires && is_string( $current ) && hash_equals( $value, $current );
		};
		try {
			return $owns() ? $operation( $owns ) : $busy();
		} finally {
			// Never release a later owner's guard.
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery -- Release only this exact guard owner; native option caches invalidated immediately below.
			$wpdb->query( $wpdb->prepare( 'DELETE FROM %i WHERE option_name = %s AND BINARY option_value = %s', $wpdb->options, self::WRITE_LOCK, $value ) );
			wp_cache_delete( self::WRITE_LOCK, 'options' );
			wp_cache_delete( 'notoptions', 'options' );
			$alloptions = wp_cache_get( 'alloptions', 'options' );
			if ( is_array( $alloptions ) && array_key_exists( self::WRITE_LOCK, $alloptions ) ) {
				wp_cache_delete( 'alloptions', 'options' );
			}
		}
	}

	/**
	 * Ticket snapshot changes if a record or pending job is replaced.
	 *
	 * @param int $id Native attachment ID.
	 * @return string
	 */
	private static function attachment_state( int $id ): string {
		$epoch = self::epoch( $id );
		return hash( 'sha256', (string) wp_json_encode( array( $epoch, get_post_meta( $id, self::META, false ), Waveform_Queue::pending( $id ) ) ) );
	}

	/**
	 * Hash the exact current external waveform record for optimistic write validation.
	 *
	 * @param array|null $record Validated waveform record, or null for an absent record.
	 * @return string
	 */
	private static function external_state( ?array $record ): string {
		return hash( 'sha256', (string) wp_json_encode( $record ) );
	}

	/**
	 * Construct a safe waveform operation error.
	 *
	 * @param string $message Safe localized error message.
	 * @param string $code    Machine-readable operation result code.
	 * @return \WP_Error
	 */
	private static function error( string $message, string $code = 'djroxyplayer_waveform' ): \WP_Error {
		return new \WP_Error( $code, $message );
	}

	/**
	 * Accept only finite positive numeric durations.
	 *
	 * @param mixed $value Candidate duration in seconds.
	 * @return bool
	 */
	private static function positive_duration( mixed $value ): bool {
		return ( is_int( $value ) || is_float( $value ) ) && is_finite( (float) $value ) && $value > 0;
	}

	/**
	 * Native metadata can be rounded; the browser independently checks its actual duration.
	 *
	 * @param float $expected Expected source duration in seconds.
	 * @param float $actual   Actual source duration in seconds.
	 * @return bool
	 */
	private static function duration_matches( float $expected, float $actual ): bool {
		return abs( $expected - $actual ) <= max( Contract::DURATION_TOLERANCE_MIN, min( Contract::DURATION_TOLERANCE_MAX, $actual * Contract::DURATION_TOLERANCE_FRACTION ) );
	}

	/**
	 * Explicit JSON import format shared with future analysis providers.
	 *
	 * @param string $json Exact submitted waveform JSON.
	 * @return array|\WP_Error
	 */
	public static function parse_import( string $json ): array|\WP_Error {
		if ( '' === $json || strlen( $json ) > self::MAX_IMPORT_BYTES ) {
			return self::error( __( 'Choose a waveform JSON file or paste valid JSON (maximum 8 KiB).', 'djroxyplayer-lite' ) );
		}
		$data = json_decode( $json, true, 8 );
		if ( ! is_array( $data ) || self::VERSION !== ( $data['version'] ?? null ) ||
			! self::positive_duration( $data['duration'] ?? null ) ||
			! is_array( $data['peaks'] ?? null ) || ! array_is_list( $data['peaks'] ) ||
			self::POINTS !== count( $data['peaks'] ) ||
			( array_key_exists( 'algorithm', $data ) && self::ALGORITHM !== $data['algorithm'] ) ) {
			return self::error( __( 'Waveform JSON must contain version 1, a positive duration in seconds, and exactly 180 normalized peaks.', 'djroxyplayer-lite' ) );
		}
		$bytes = '';
		foreach ( $data['peaks'] as $value ) {
			if ( ( ! is_int( $value ) && ! is_float( $value ) ) || ! is_finite( (float) $value ) || $value < 0 || $value > 1 ) {
				return self::error( __( 'Every waveform peak must be a finite number between 0 and 1.', 'djroxyplayer-lite' ) );
			}
			$bytes .= chr( (int) round( $value * 255 ) );
		}
		return array(
			'duration' => (float) $data['duration'],
			'data'     => bin2hex( $bytes ),
		);
	}

	/**
	 * Validate persisted data again before creating a reference or exposing peaks.
	 *
	 * @param mixed $value Persisted waveform value to revalidate.
	 * @return array|null
	 */
	private static function record( mixed $value ): ?array {
		if ( ! is_array( $value ) || self::VERSION !== ( $value['version'] ?? null ) ||
			self::ALGORITHM !== ( $value['algorithm'] ?? null ) ||
			! self::positive_duration( $value['duration'] ?? null ) ||
			! is_string( $value['data'] ?? null ) ||
			! is_string( $value['revision'] ?? null ) || ! preg_match( '/^[a-f0-9]{64}$/D', $value['revision'] ) ||
			! is_int( $value['created'] ?? null ) || $value['created'] < 1 ||
			! is_int( $value['expires'] ?? null ) || $value['expires'] < 0 ) {
			return null;
		}
		// Accept both the 1.0.11 hexadecimal format and the original v1 Base64
		// format without rewriting existing data or invalidating signed references.
		$data   = $value['data'];
		$length = strlen( $data );
		$hex    = 2 * self::POINTS === $length && strspn( $data, '0123456789abcdef' ) === $length;
		$base64 = 0 === self::POINTS % 3 && 4 * (int) ceil( self::POINTS / 3 ) === $length &&
			strspn( $data, 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/' ) === $length;
		if ( ! $hex && ! $base64 ) {
			return null;
		}
		return array(
			'version'   => self::VERSION,
			'algorithm' => self::ALGORITHM,
			'duration'  => (float) $value['duration'],
			'data'      => $value['data'],
			'revision'  => $value['revision'],
			'created'   => $value['created'],
			'expires'   => $value['expires'],
		);
	}

	/**
	 * No network access or whole-file hash. Only a native local uploads file may be fingerprinted.
	 *
	 * @param int    $id  Native attachment ID.
	 * @param string $src Validated source URL.
	 * @return array|null
	 */
	private static function revision_details( int $id, string $src ): ?array {
		$attached = get_attached_file( $id, true );
		$uploads  = wp_get_upload_dir();
		if ( ! is_string( $attached ) || '' === $attached || str_contains( $attached, '://' ) || empty( $uploads['basedir'] ) || '' === $src ) {
			return null;
		}
		clearstatcache( true, $attached );
		$path = realpath( $attached );
		$base = realpath( $uploads['basedir'] );
		if ( false === $path || false === $base ||
			! str_starts_with( wp_normalize_path( $path ), trailingslashit( wp_normalize_path( $base ) ) ) ||
			! is_file( $path ) || ! is_readable( $path ) ) {
			return null;
		}
		clearstatcache( true, $path );
		if ( is_link( $path ) ) {
			return null;
		}
		try {
			$file = new \SplFileObject( $path, 'rb' );
			$stat = $file->fstat();
			$file = null;
		} catch ( \RuntimeException ) {
			// The previously verified path can disappear during a concurrent media change; reject failure without exposing the filesystem path.
			return null;
		}
		if ( ! is_array( $stat ) || 0100000 !== ( $stat['mode'] & 0170000 ) || $stat['size'] < 1 ) {
			return null;
		}
		$fingerprint = array(
			get_current_blog_id(),
			$id,
			wp_normalize_path( $path ),
			$src,
			$stat['size'],
			$stat['mtime'],
			$stat['ctime'],
			$stat['ino'],
			$stat['dev'],
			get_post_mime_type( $id ),
		);
		// Preserve the exact existing v1 revision for untouched recordings.
		// After an invalidation/removal, old records cannot become readable
		// again even when the file's stat and native duration are unchanged.
		$epoch = get_post_meta( $id, self::EPOCH_META, true );
		if ( is_string( $epoch ) && '' !== $epoch ) {
			$fingerprint[] = $epoch;
		}
		return array(
			'revision' => hash( 'sha256', (string) wp_json_encode( $fingerprint ) ),
			'size'     => (int) $stat['size'],
			'modified' => (int) $stat['mtime'],
		);
	}

	/**
	 * Return the current local source fingerprint when it can be verified.
	 *
	 * @param int    $id  Native attachment ID.
	 * @param string $src Validated source URL.
	 * @return string|null
	 */
	private static function revision( int $id, string $src ): ?string {
		return self::revision_details( $id, $src )['revision'] ?? null;
	}

	/**
	 * Resolve a readable native audio attachment under the selected visibility rules.
	 *
	 * @param int  $id      Native attachment ID.
	 * @param bool $preview Whether an authorized editor preview is requested.
	 * @return \WP_Post|null
	 */
	private static function audio( int $id, bool $preview ): ?\WP_Post {
		$post = Engine_Source::readable_attachment( $id, $preview );
		return $post && str_starts_with( (string) $post->post_mime_type, 'audio/' ) ? $post : null;
	}

	/**
	 * Return the validated native audio URL.
	 *
	 * @param int $id Native attachment ID.
	 * @return string
	 */
	private static function attachment_url( int $id ): string {
		$url = Playlist_Writer::url( wp_get_attachment_url( $id ) );
		return is_wp_error( $url ) ? '' : $url;
	}

	/**
	 * Check current media visibility and revision on every actual server read.
	 *
	 * @param int    $id      Native attachment ID.
	 * @param bool   $preview Whether an authorized editor preview is requested.
	 * @param string $src     Current source URL, or empty to resolve the native URL.
	 * @return array|null
	 */
	public static function attachment_record( int $id, bool $preview = false, string $src = '' ): ?array {
		if ( ! Schema::available() || ! self::audio( $id, $preview ) ) {
			return null;
		}
		$record = self::record( get_post_meta( $id, self::META, true ) );
		if ( ! $record || 0 !== $record['expires'] ) {
			return null;
		}
		$revision = self::revision( $id, $src ? $src : self::attachment_url( $id ) );
		return $revision && hash_equals( $record['revision'], $revision ) ? $record : null;
	}

	private const EXTERNAL_CACHE_SITE_LIMIT = 4;
	/**
	 * Bounded external waveform records cached per site for this request.
	 *
	 * @var array
	 */
	private static array $external_cache = array();

	/**
	 * Read bounded external waveform records with a site-scoped request-local cache.
	 *
	 * @return array
	 */
	private static function external_records(): array {
		global $wpdb;
		if ( ! Schema::available() ) {
			return array();
		}
		$site = get_current_blog_id();
		if ( ! array_key_exists( $site, self::$external_cache ) ) {
			// A small request-local map avoids repeated work for long playlists.
			// Read the current owned option directly so revocation does not rely
			// on a potentially stale persistent object-cache value.
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Fresh per-site read on first use; bounded request-local cache below avoids persistent revocation races.
			$raw = $wpdb->get_var( $wpdb->prepare( 'SELECT option_value FROM %i WHERE option_name = %s', $wpdb->options, self::EXTERNAL_OPTION ) );
			if ( $wpdb->last_error ) {
				// Do not memoize a database failure as an absent waveform map.
				return array();
			}
			$records = is_string( $raw ) && strlen( $raw ) <= 256 * 1024 ? maybe_unserialize( $raw ) : array();
			$records = is_array( $records ) && count( $records ) <= self::EXTERNAL_LIMIT ? $records : array();
			if ( count( self::$external_cache ) >= self::EXTERNAL_CACHE_SITE_LIMIT ) {
				// FIFO eviction retains efficient reuse when a request visits many sites.
				unset( self::$external_cache[ array_key_first( self::$external_cache ) ] );
			}
			self::$external_cache[ $site ] = $records;
		}
		return self::$external_cache[ $site ];
	}

	/**
	 * Derive the stable key for an exact external source URL.
	 *
	 * @param string $url Exact validated direct audio URL.
	 * @return string
	 */
	private static function external_key( string $url ): string {
		return hash( 'sha256', $url );
	}

	/**
	 * Resolve a validated, unexpired external waveform by its stored key.
	 *
	 * @param string $key Stable external waveform record key.
	 * @return array|null
	 */
	private static function external_by_key( string $key ): ?array {
		$record = self::record( self::external_records()[ $key ] ?? null );
		return $record && $record['expires'] > time() && hash_equals( $key, $record['revision'] ) ? $record : null;
	}

	/**
	 * Resolve a saved waveform for an external audio URL.
	 *
	 * @param string $url Exact validated direct audio URL.
	 * @return array|null
	 */
	public static function external_record( string $url ): ?array {
		return self::external_by_key( self::external_key( $url ) );
	}

	/**
	 * Check whether a native audio attachment is eligible for MP3 generation.
	 *
	 * @param int $id Native attachment ID.
	 * @return bool
	 */
	public static function is_mp3_attachment( int $id ): bool {
		if ( $id < 1 ) {
			return false;
		}
		$post = get_post( $id );
		return $post && 'attachment' === $post->post_type &&
			in_array( $post->post_mime_type, self::MP3_MIMES, true ) &&
			! in_array( $post->post_status, array( 'trash', 'auto-draft' ), true );
	}

	/**
	 * Shared permission gate for attachment imports and generation.
	 *
	 * @param int $id Native attachment ID.
	 * @return bool
	 */
	public static function can_edit_attachment( int $id ): bool {
		return $id > 0 && Schema::available() && current_user_can( 'manage_options' ) &&
			current_user_can( 'edit_post', $id ) && (bool) self::audio( $id, true );
	}

	/**
	 * Build the versioned waveform record from validated peaks and source information.
	 *
	 * @param array  $parsed   Validated waveform duration and encoded peaks.
	 * @param string $revision Current source revision fingerprint.
	 * @param int    $expires  Expiry time as a Unix timestamp, or zero for a non-expiring record.
	 * @return array
	 */
	private static function make_record( array $parsed, string $revision, int $expires ): array {
		return array(
			'version'   => self::VERSION,
			'algorithm' => self::ALGORITHM,
			'duration'  => (float) ( $parsed['duration'] ?? 0 ),
			'data'      => $parsed['data'] ?? '',
			'revision'  => $revision,
			'created'   => time(),
			'expires'   => $expires,
		);
	}

	/**
	 * Persist validated attachment peaks under the short site-local mutation guard.
	 *
	 * @param int         $id                Native attachment ID.
	 * @param array       $parsed            Validated waveform duration and encoded peaks.
	 * @param string|null $expected_revision Expected source revision, or null when no prior revision is required.
	 * @param string|null $expected_pending  Expected pending job marker, or null for a manual operation.
	 * @param string|null $lease_token       Current automatic job lease identifier, or null for manual generation.
	 * @return true|\WP_Error
	 */
	public static function save_attachment( int $id, array $parsed, ?string $expected_revision = null, ?string $expected_pending = null, ?string $lease_token = null ): true|\WP_Error {
		if ( ! self::can_edit_attachment( $id ) ) {
			return self::error( __( 'You cannot modify waveform data for this audio attachment.', 'djroxyplayer-lite' ) );
		}
		return self::with_mutation( static fn( callable $owns ) => self::save_attachment_locked( $id, $parsed, $expected_revision, $expected_pending, $lease_token, $owns ) );
	}

	/**
	 * Persist attachment peaks only while the source, permissions and guard ownership remain valid.
	 *
	 * @param int         $id                Native attachment ID.
	 * @param array       $parsed            Validated waveform duration and encoded peaks.
	 * @param string|null $expected_revision Expected source revision, or null when no prior revision is required.
	 * @param string|null $expected_pending  Expected pending job marker, or null for a manual operation.
	 * @param string|null $lease_token       Current automatic job lease identifier, or null for manual generation.
	 * @param callable    $owns              Callback that confirms current mutation guard ownership.
	 * @param string|null $expected_state    Expected prior state digest, or null when no prior state is required.
	 * @return true|\WP_Error
	 */
	private static function save_attachment_locked( int $id, array $parsed, ?string $expected_revision, ?string $expected_pending, ?string $lease_token, callable $owns, ?string $expected_state = null ): true|\WP_Error {
		clean_post_cache( $id );
		$epoch = self::epoch( $id );
		if ( null !== $expected_state && ! hash_equals( $expected_state, self::attachment_state( $id ) ) ) {
			return self::error( __( 'The saved waveform or source changed during generation. Check saved status before generating again.', 'djroxyplayer-lite' ) );
		}
		if ( ! self::can_edit_attachment( $id ) ) {
			return self::error( __( 'You cannot modify waveform data for this audio attachment.', 'djroxyplayer-lite' ) );
		}
		$revision = self::revision( $id, self::attachment_url( $id ) );
		if ( ! $revision ) {
			return self::error( __( 'A readable local audio file in WordPress uploads is required to verify this attachment revision. For offloaded audio, use a versioned direct URL.', 'djroxyplayer-lite' ) );
		}
		if ( null !== $expected_revision && ! hash_equals( $expected_revision, $revision ) ) {
			return self::error( __( 'The audio changed during generation. Generate the waveform again.', 'djroxyplayer-lite' ) );
		}
		$record = self::record( self::make_record( $parsed, $revision, 0 ) );
		if ( ! $record ) {
			return self::error( __( 'Invalid waveform data.', 'djroxyplayer-lite' ) );
		}
		$meta = wp_get_attachment_metadata( $id );
		if ( is_array( $meta ) && is_numeric( $meta['length'] ?? null ) && (float) $meta['length'] > 0 &&
			! self::duration_matches( $record['duration'], (float) $meta['length'] ) ) {
			return self::error( __( 'The waveform duration does not match the attachment duration.', 'djroxyplayer-lite' ) );
		}
		$pending   = Waveform_Queue::pending( $id );
		$job_valid = static fn() => null === $expected_pending ||
			( is_string( $lease_token ) && Waveform_Queue::owns_pending( $id, $expected_pending, $lease_token ) );
		if ( ! $owns() || ! $job_valid() || ! hash_equals( $epoch, self::epoch( $id ) ) ||
			( null !== $expected_state && ! hash_equals( $expected_state, self::attachment_state( $id ) ) ) ||
			! hash_equals( $revision, self::revision( $id, self::attachment_url( $id ) ) ?? '' ) ) {
			return self::error( __( 'The waveform job or recording changed. Check saved status before trying again.', 'djroxyplayer-lite' ) );
		}
		if ( null !== $expected_pending && self::attachment_record( $id, true ) ) {
			return self::error( __( 'The automatic job changed or a waveform already exists.', 'djroxyplayer-lite' ) );
		}
		if ( null !== $expected_pending ) {
			// Native replacement hooks remove the old record. An automatic job
			// only inserts into an empty slot; never replace an existing import.
			if ( ! add_post_meta( $id, self::META, $record, true ) ) {
				return self::error( __( 'A waveform record already exists. Check or regenerate it manually.', 'djroxyplayer-lite' ) );
			}
		} else {
			update_post_meta( $id, self::META, $record );
		}
		wp_cache_delete( $id, 'post_meta' );
		$still_owned = $owns();
		if ( ! $still_owned || ! $job_valid() || ! hash_equals( $epoch, self::epoch( $id ) ) ||
			self::attachment_record( $id, true ) !== $record ) {
			// Do not remove anything if another guard owner may now be
			// writing. Otherwise discard only this exact, invalid result.
			if ( $still_owned ) {
				delete_post_meta( $id, self::META, $record );
			}
			return self::error( __( 'The waveform could not be confirmed or the source changed. Check saved status before trying again.', 'djroxyplayer-lite' ), 'djroxyplayer_waveform_uncertain' );
		}
		// Complete the exact pending generation inside the same short guard.
		Waveform_Queue::clear_pending( $id, $expected_pending ?? $pending );
		if ( ! $owns() || ! hash_equals( $epoch, self::epoch( $id ) ) ||
			self::attachment_record( $id, true ) !== $record ) {
			return self::error( __( 'The waveform or source changed during completion. Check saved status before trying again.', 'djroxyplayer-lite' ), 'djroxyplayer_waveform_uncertain' );
		}
		if ( ! Waveform_Queue::pending( $id ) ) {
			$failed = get_post_meta( $id, Waveform_Queue::FAILED, true );
			if ( is_array( $failed ) ) {
				delete_post_meta( $id, Waveform_Queue::FAILED, $failed );
			}
		}
		return true;
	}

	/**
	 * Remove only the owned waveform record and invalidate its source fence.
	 *
	 * @param int $id Native attachment ID.
	 * @return true|\WP_Error
	 */
	public static function remove_attachment( int $id ): true|\WP_Error {
		if ( ! self::can_edit_attachment( $id ) ) {
			return self::error( __( 'You cannot modify waveform data for this audio attachment.', 'djroxyplayer-lite' ) );
		}
		return self::with_mutation(
			static function ( callable $owns ) use ( $id ): true|\WP_Error {
				if ( ! self::can_edit_attachment( $id ) || ! $owns() ) {
					return self::error( __( 'You cannot modify waveform data for this audio attachment.', 'djroxyplayer-lite' ) );
				}
				// Even an empty-slot removal revokes older generation tickets.
				$epoch = wp_generate_uuid4();
				update_post_meta( $id, self::EPOCH_META, $epoch );
				if ( ! $owns() || ! hash_equals( $epoch, self::epoch( $id ) ) ) {
					return self::error( __( 'The waveform removal could not be confirmed. Check saved status before trying again.', 'djroxyplayer-lite' ), 'djroxyplayer_waveform_uncertain' );
				}
				Waveform_Queue::cancel_attachment( $id );
				delete_post_meta( $id, self::META );
				wp_cache_delete( $id, 'post_meta' );
				if ( ! $owns() || ! hash_equals( $epoch, self::epoch( $id ) ) || metadata_exists( 'post', $id, self::META ) ) {
					return self::error( __( 'The waveform removal could not be confirmed. Check saved status before trying again.', 'djroxyplayer-lite' ), 'djroxyplayer_waveform_uncertain' );
				}
				return true;
			}
		);
	}

	/**
	 * Bounded external records share one non-autoloaded native option.
	 * Compare-and-swap prevents simultaneous admin requests from silently
	 * overwriting unrelated waveform records. Only this owned option is written.
	 *
	 * @param string      $key            Stable external waveform record key.
	 * @param array|null  $record         Validated waveform record, or null for an absent record.
	 * @param string|null $expected_state Expected prior state digest, or null when no prior state is required.
	 * @return true|\WP_Error
	 */
	private static function change_external( string $key, ?array $record, ?string $expected_state = null ): true|\WP_Error {
		if ( ! current_user_can( 'manage_options' ) ) {
			return self::error( __( 'You cannot modify waveform data.', 'djroxyplayer-lite' ) );
		}
		if ( ! Schema::available() ) {
			return self::error( __( 'The DJRoxy Player database is unavailable or incompatible.', 'djroxyplayer-lite' ) );
		}
		$site = get_current_blog_id();
		unset( self::$external_cache[ $site ] );
		Engine_Source::invalidate_caches();
		try {
			return self::write_external( $key, $record, $expected_state );
		} finally {
			// An uncertain database result may still have changed stored data.
			unset( self::$external_cache[ $site ] );
			Engine_Source::invalidate_caches();
		}
	}

	/**
	 * Compare and swap the bounded external waveform option without losing concurrent edits.
	 *
	 * @param string      $key            Stable external waveform record key.
	 * @param array|null  $record         Validated waveform record, or null for an absent record.
	 * @param string|null $expected_state Expected prior state digest, or null when no prior state is required.
	 * @return true|\WP_Error
	 */
	private static function write_external( string $key, ?array $record, ?string $expected_state ): true|\WP_Error {
		global $wpdb;
		$initialized = false;
		for ( $attempt = 0; $attempt < 3; ++$attempt ) {
			// Read the actual stored value, not a possibly outdated object-cache copy.
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Compare-and-swap needs the actual stored bytes, never the request-local or native option cache.
			$old = $wpdb->get_var( $wpdb->prepare( 'SELECT option_value FROM %i WHERE option_name = %s', $wpdb->options, self::EXTERNAL_OPTION ) );
			if ( $wpdb->last_error ) {
				break;
			}
			if ( null === $old && ! $initialized ) {
				// Initialize only if absent; concurrent first writers cannot reset the map.
				// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery -- Atomic initialization; invalidate native option caches on insertion.
				$created = $wpdb->query(
					$wpdb->prepare(
						"INSERT IGNORE INTO %i (option_name, option_value, autoload) VALUES (%s, %s, 'off')",
						$wpdb->options,
						self::EXTERNAL_OPTION,
						maybe_serialize( array() )
					)
				);
				if ( false === $created ) {
					return self::error( __( 'The external waveform cache could not be initialized.', 'djroxyplayer-lite' ) );
				}
				if ( 1 === $created ) {
					wp_cache_delete( self::EXTERNAL_OPTION, 'options' );
					wp_cache_delete( 'notoptions', 'options' );
				}
				$initialized = true;
				--$attempt;
				continue;
			}
			if ( ! is_string( $old ) || strlen( $old ) > 256 * 1024 ) {
				break;
			}
			$map = maybe_unserialize( $old );
			if ( ! is_array( $map ) || count( $map ) > self::EXTERNAL_LIMIT ) {
				break;
			}
			// Prune expired records only when an administrator explicitly writes.
			foreach ( $map as $index => $value ) {
				$valid = self::record( $value );
				if ( ! $valid || $valid['expires'] <= time() ) {
					unset( $map[ $index ] );
				}
			}
			if ( null !== $expected_state && ! hash_equals( $expected_state, self::external_state( self::record( $map[ $key ] ?? null ) ) ) ) {
				return self::error( __( 'The saved waveform changed during generation. Check saved status before generating again.', 'djroxyplayer-lite' ) );
			}
			if ( null === $record ) {
				unset( $map[ $key ] );
			} else {
				if ( ! isset( $map[ $key ] ) && count( $map ) >= self::EXTERNAL_LIMIT ) {
					return self::error( __( 'The external waveform cache is full. Remove an existing record before importing another.', 'djroxyplayer-lite' ) );
				}
				$map[ $key ] = $record;
			}
			$next = maybe_serialize( $map );
			if ( $next === $old ) {
				return true;
			}
			// Binary equality is deliberate: this is a byte-for-byte optimistic write.
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery -- Atomic exact-value update prevents lost writes; invalidate native options on confirmed success.
			$updated = $wpdb->query(
				$wpdb->prepare(
					"UPDATE %i SET option_value = %s, autoload = 'off' WHERE option_name = %s AND BINARY option_value = %s",
					$wpdb->options,
					$next,
					self::EXTERNAL_OPTION,
					$old
				)
			);
			if ( 1 === $updated ) {
				wp_cache_delete( self::EXTERNAL_OPTION, 'options' );
				wp_cache_delete( 'notoptions', 'options' );
				$alloptions = wp_cache_get( 'alloptions', 'options' );
				if ( is_array( $alloptions ) && array_key_exists( self::EXTERNAL_OPTION, $alloptions ) ) {
					wp_cache_delete( 'alloptions', 'options' );
				}
				return true;
			}
			if ( false === $updated ) {
				break;
			}
		}
		return self::error( __( 'The external waveform cache update could not be confirmed. Check saved status before trying again.', 'djroxyplayer-lite' ), 'djroxyplayer_waveform_uncertain' );
	}

	/**
	 * Store validated peaks for a direct audio URL without fetching the source.
	 *
	 * @param string      $url            Exact validated direct audio URL.
	 * @param array       $parsed         Validated waveform duration and encoded peaks.
	 * @param string|null $expected_state Expected prior state digest, or null when no prior state is required.
	 * @return true|\WP_Error
	 */
	public static function save_external( string $url, array $parsed, ?string $expected_state = null ): true|\WP_Error {
		$normalized = Playlist_Writer::url( $url );
		if ( is_wp_error( $normalized ) || '' === $normalized ) {
			return self::error( __( 'Enter a valid direct audio URL.', 'djroxyplayer-lite' ) );
		}
		$key    = self::external_key( $normalized );
		$record = self::record( self::make_record( $parsed, $key, time() + self::EXTERNAL_TTL ) );
		return $record ? self::change_external( $key, $record, $expected_state ) : self::error( __( 'Invalid waveform data.', 'djroxyplayer-lite' ) );
	}

	/**
	 * Remove the owned external waveform record for a URL.
	 *
	 * @param string $url Exact validated direct audio URL.
	 * @return true|\WP_Error
	 */
	public static function remove_external( string $url ): true|\WP_Error {
		$normalized = Playlist_Writer::url( $url );
		return is_wp_error( $normalized ) ? self::error( __( 'Enter a valid direct audio URL.', 'djroxyplayer-lite' ) ) : self::change_external( self::external_key( $normalized ), null );
	}

	/**
	 * Shared admission for manual and automatic browser generation.
	 * This web-safe resolver never retrieves or decodes audio bytes.
	 *
	 * @param string $kind Source kind, media or url.
	 * @param int    $id   Native attachment ID.
	 * @param string $url  Exact validated direct audio URL.
	 * @return array|\WP_Error
	 */
	private static function generation_source( string $kind, int $id, string $url ): array|\WP_Error {
		if ( ! current_user_can( 'manage_options' ) ) {
			return self::error( __( 'You cannot generate waveforms.', 'djroxyplayer-lite' ) );
		}
		if ( ! Schema::available() ) {
			return self::error( __( 'The DJRoxy Player database is unavailable or incompatible.', 'djroxyplayer-lite' ) );
		}
		if ( 'media' === $kind ) {
			if ( ! self::is_mp3_attachment( $id ) || ! self::can_edit_attachment( $id ) ) {
				return self::error( __( 'Select an editable MP3 audio attachment.', 'djroxyplayer-lite' ) );
			}
			$src     = self::attachment_url( $id );
			$details = self::revision_details( $id, $src );
			if ( ! $details ) {
				return self::error( __( 'A verifiable local Media Library file is required. Offloaded recordings may use a versioned direct URL instead.', 'djroxyplayer-lite' ) );
			}
			if ( $details['size'] > self::GENERATE_MAX_BYTES ) {
				return self::error( __( 'The file exceeds the incremental generator limit of 1 GiB. You can still import a precomputed waveform.', 'djroxyplayer-lite' ) );
			}
			$meta     = wp_get_attachment_metadata( $id );
			$duration = is_array( $meta ) && is_numeric( $meta['length'] ?? null ) && is_finite( (float) $meta['length'] ) && (float) $meta['length'] > 0 ? (float) $meta['length'] : null;
			if ( $duration && $duration > self::GENERATE_MAX_SECONDS ) {
				return self::error( __( 'This recording exceeds the eight-hour generator limit.', 'djroxyplayer-lite' ) );
			}
			return array(
				'kind'     => 'media',
				'id'       => $id,
				'url'      => $src,
				'duration' => $duration,
				'state'    => self::attachment_state( $id ),
			) + $details;
		}
		if ( 'url' === $kind ) {
			$src = Playlist_Writer::url( $url );
			if ( ! is_wp_error( $src ) && '' !== $src ) {
				return array(
					'kind'     => 'url',
					'id'       => 0,
					'url'      => $src,
					'revision' => self::external_key( $src ),
					'size'     => null,
					'modified' => null,
					'duration' => null,
					'state'    => self::external_state( self::external_record( $src ) ),
				);
			}
		}
		return self::error( __( 'Select an audio attachment or enter a valid direct MP3 URL.', 'djroxyplayer-lite' ) );
	}

	/**
	 * Sign the prepared generation context and its expiry for the current authorized editor.
	 *
	 * @param array $source  Validated generation source and its current state.
	 * @param int   $expires Expiry time as a Unix timestamp, or zero for a non-expiring record.
	 * @return string
	 */
	private static function generation_signature( array $source, int $expires ): string {
		$payload = wp_json_encode(
			array(
				'generate-v2',
				get_current_user_id(),
				$source['kind'],
				$source['id'],
				hash( 'sha256', $source['url'] ),
				$source['revision'],
				$source['duration'],
				$source['state'],
				$expires,
			)
		);
		return self::sign( (string) $payload );
	}

	/**
	 * Prepare a validated browser generation source and its expiring ticket.
	 *
	 * @param string $kind Source kind, media or url.
	 * @param int    $id   Native attachment ID.
	 * @param string $url  Exact validated direct audio URL.
	 * @return array|\WP_Error
	 */
	public static function prepare_generation( string $kind, int $id, string $url ): array|\WP_Error {
		$source = self::generation_source( $kind, $id, $url );
		if ( is_wp_error( $source ) ) {
			return $source;
		}
		$expires = time() + self::GENERATE_TICKET_SECONDS;
		$ticket  = $expires . '.' . self::generation_signature( $source, $expires );
		unset( $source['revision'], $source['state'] );
		return $source + array( 'ticket' => $ticket );
	}

	/**
	 * Revalidate the generation context and exact signed ticket before accepting peaks.
	 *
	 * @param string $kind   Source kind, media or url.
	 * @param int    $id     Native attachment ID.
	 * @param string $url    Exact validated direct audio URL.
	 * @param string $ticket Exact expiring generation ticket to verify.
	 * @return array|\WP_Error
	 */
	private static function authorized_generation_source( string $kind, int $id, string $url, string $ticket ): array|\WP_Error {
		if ( ! preg_match( '/^([0-9]{1,12})\.([a-f0-9]{64})$/D', $ticket, $parts ) ||
			(int) $parts[1] < time() || (int) $parts[1] > time() + self::GENERATE_TICKET_SECONDS ) {
			return self::error( __( 'Generation authorization expired. Please generate again.', 'djroxyplayer-lite' ) );
		}
		$source = self::generation_source( $kind, $id, $url );
		if ( is_wp_error( $source ) ) {
			return $source;
		}
		if ( ! hash_equals( self::generation_signature( $source, (int) $parts[1] ), $parts[2] ) ) {
			return self::error( __( 'The recording, saved waveform or job changed during generation. No generated waveform was saved.', 'djroxyplayer-lite' ) );
		}
		return $source;
	}

	/**
	 * Verify a completed generation request and persist peaks only for the unchanged authorized source.
	 *
	 * @param string                           $kind             Source kind, media or url.
	 * @param int                              $id               Native attachment ID.
	 * @param string                           $url              Exact validated direct audio URL.
	 * @param string                           $ticket           Exact expiring generation ticket to verify.
	 * @param string|Waveform_Import|\WP_Error $json             Exact JSON, validated import or validation error.
	 * @param string|null                      $expected_pending Expected pending job marker, or null for a manual operation.
	 * @param string|null                      $lease_token      Current automatic job lease identifier, or null for manual generation.
	 * @return true|\WP_Error
	 */
	public static function save_generated( string $kind, int $id, string $url, string $ticket, string|Waveform_Import|\WP_Error $json, ?string $expected_pending = null, ?string $lease_token = null ): true|\WP_Error {
		if ( ! current_user_can( 'manage_options' ) || ( 'media' === $kind && ! self::can_edit_attachment( $id ) ) ) {
			return self::error( __( 'You cannot generate waveforms for this source.', 'djroxyplayer-lite' ) );
		}
		$parsed = $json instanceof Waveform_Import ? $json->data() : ( is_wp_error( $json ) ? $json : self::parse_import( $json ) );
		if ( is_wp_error( $parsed ) ) {
			return $parsed;
		}
		$save = static function ( ?callable $owns = null ) use ( $kind, $id, $url, $ticket, $parsed, $expected_pending, $lease_token ): true|\WP_Error {
			if ( 'media' === $kind ) {
				clean_post_cache( $id );
				wp_cache_delete( $id, 'post_meta' );
			}
			// Verify the ticket after acquiring the write guard, not just
			// before entering the critical section.
			$source = self::authorized_generation_source( $kind, $id, $url, $ticket );
			if ( is_wp_error( $source ) ) {
				return $source;
			}
			if ( $parsed['duration'] > self::GENERATE_MAX_SECONDS ||
				( $source['duration'] && ! self::duration_matches( $source['duration'], $parsed['duration'] ) ) ) {
				return self::error( __( 'The generated duration does not match the permitted recording duration.', 'djroxyplayer-lite' ) );
			}
			return 'media' === $source['kind'] ?
				self::save_attachment_locked( $source['id'], $parsed, $source['revision'], $expected_pending, $lease_token, $owns, $source['state'] ) :
				self::save_external( $source['url'], $parsed, $source['state'] );
		};
		return 'media' === $kind ? self::with_mutation( $save ) : $save();
	}

	/**
	 * Compute the exact digest of a validated waveform record.
	 *
	 * @param array $record Validated waveform record to hash.
	 * @return string
	 */
	private static function digest( array $record ): string {
		return hash( 'sha256', (string) wp_json_encode( $record ) );
	}

	/**
	 * Sign a waveform reference payload for the current WordPress site.
	 *
	 * @param string $payload Exact signed reference payload.
	 * @return string
	 */
	private static function sign( string $payload ): string {
		return hash_hmac( 'sha256', get_current_blog_id() . ':' . $payload, wp_salt( 'auth' ) );
	}

	/**
	 * A rendered source gets only a signed reference, not 180 peaks per row.
	 * Private previews are bound to the current editor and use a REST nonce.
	 *
	 * @param string $kind    Source kind, media or url.
	 * @param int    $id      Native attachment ID.
	 * @param string $src     Validated source URL.
	 * @param bool   $preview Whether an authorized editor preview is requested.
	 * @return array|null
	 */
	public static function reference( string $kind, int $id, string $src, bool $preview ): ?array {
		if ( '' === $src ) {
			return null;
		}
		if ( 'media' === $kind ) {
			$record = self::attachment_record( $id, $preview, $src );
			if ( ! $record ) {
				return null;
			}
			$type    = 'a';
			$key     = (string) $id;
			$private = $preview && ! self::audio( $id, false );
		} elseif ( 'url' === $kind ) {
			$key     = self::external_key( $src );
			$record  = self::external_by_key( $key );
			$type    = 'u';
			$private = $preview;
		} else {
			return null;
		}
		if ( ! $record || ( $private && ( ! $preview || ! is_user_logged_in() ) ) ) {
			return null;
		}
		$scope   = $private ? 'e' . get_current_user_id() : 'p';
		$payload = implode( '.', array( $type, $key, self::digest( $record ), $scope ) );
		$token   = $payload . '.' . self::sign( $payload );
		return array(
			'url'   => add_query_arg( 'token', $token, rest_url( Contract::REST_NAMESPACE . self::ROUTE ) ),
			'nonce' => $private ? wp_create_nonce( 'wp_rest' ) : '',
		);
	}

	/**
	 * Validate the signed reference, source identifier and public or editor scope.
	 *
	 * @param mixed $value Untrusted reference token to validate.
	 * @return array|null
	 */
	private static function token( mixed $value ): ?array {
		if ( ! is_string( $value ) || strlen( $value ) > 240 ||
			! preg_match( '/^([au])\.([a-f0-9]{1,64})\.([a-f0-9]{64})\.(p|e[1-9][0-9]{0,15})\.([a-f0-9]{64})$/D', $value, $parts ) ) {
			return null;
		}
		list( , $type, $key, $digest, $scope, $signature ) = $parts;
		$payload = implode( '.', array( $type, $key, $digest, $scope ) );
		if ( ! hash_equals( self::sign( $payload ), $signature ) ||
			( 'a' === $type && ( ! preg_match( '/^[1-9][0-9]{0,15}$/D', $key ) || ! Playlist_Writer::id( $key ) ) ) ||
			( 'u' === $type && strlen( $key ) !== 64 ) ||
			( 'p' !== $scope && ( ! is_user_logged_in() || ( 'e' . get_current_user_id() ) !== $scope ) ) ) {
			return null;
		}
		return array( $type, $key, $digest, $scope );
	}

	/**
	 * Register the read-only, signed waveform endpoint.
	 *
	 * @return void
	 */
	public static function rest_routes(): void {
		foreach ( array( Contract::REST_NAMESPACE, 'roxyplayer/v1' ) as $namespace ) {
			register_rest_route(
				$namespace,
				self::ROUTE,
				array(
					'methods'             => \WP_REST_Server::READABLE,
					'permission_callback' => static function ( \WP_REST_Request $request ): bool|\WP_Error {
						return self::token( $request->get_param( 'token' ) ) ? true :
							new \WP_Error( 'djroxyplayer_waveform_unavailable', __( 'Waveform unavailable.', 'djroxyplayer-lite' ), array( 'status' => 404 ) );
					},
					'callback'            => array( self::class, 'read' ),
				)
			);
		}
	}

	/**
	 * Read-only peak response; no URL, post metadata, playlist or admin data.
	 *
	 * @param \WP_REST_Request $request Native REST request.
	 * @return \WP_REST_Response
	 */
	public static function read( \WP_REST_Request $request ): \WP_REST_Response {
		$token  = self::token( $request->get_param( 'token' ) );
		$record = null;
		if ( $token ) {
			list( $type, $key, $digest, $scope ) = $token;
			$record                              = 'a' === $type ? self::attachment_record( (int) $key, 'p' !== $scope ) : self::external_by_key( $key );
			if ( $record && ! hash_equals( self::digest( $record ), $digest ) ) {
				$record = null;
			}
		}
		$peaks = null;
		if ( $record ) {
			if ( 2 * self::POINTS === strlen( $record['data'] ) ) {
				$binary   = hex2bin( $record['data'] );
				$unpacked = is_string( $binary ) && self::POINTS === strlen( $binary ) ? \unpack( 'C*', $binary ) : false;
			} else {
				// phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.obfuscation_base64_decode -- Strictly decode legacy waveform bytes and immediately unpack unsigned peaks; invalid input becomes an empty array.
				$unpacked = \unpack( 'C*', (string) \base64_decode( $record['data'], true ) );
			}
			if ( is_array( $unpacked ) && self::POINTS === count( $unpacked ) ) {
				$peaks = array_values( $unpacked );
			}
		}
		$response = $record && null !== $peaks ? new \WP_REST_Response(
			array(
				'version'  => self::VERSION,
				'duration' => $record['duration'],
				'peaks'    => $peaks,
			),
			200
		) : new \WP_REST_Response( array( 'code' => 'djroxyplayer_waveform_unavailable' ), 404 );
		$response->header( 'Cache-Control', 'private, no-store, max-age=0' );
		$response->header( 'X-Content-Type-Options', 'nosniff' );
		return $response;
	}

	/** Explicit opted-in uninstall only; no source media is affected. */
	public static function delete_owned_data(): void {
		Waveform_Queue::delete_owned_data();
		delete_post_meta_by_key( self::META );
		delete_post_meta_by_key( self::EPOCH_META );
		delete_option( self::WRITE_LOCK );
		delete_option( self::EXTERNAL_OPTION );
		unset( self::$external_cache[ get_current_blog_id() ] );
	}
}
