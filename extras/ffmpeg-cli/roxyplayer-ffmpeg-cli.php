<?php
/**
 * RoxyPlayer optional FFmpeg WP-CLI companion. Not a WordPress plugin.
 * GPL-2.0-or-later; see bundled license and distribution notices.
 *
 * @package RoxyPlayer
 */

namespace RoxyPlayer\CLI;

use RoxyPlayer\Contract;
use RoxyPlayer\Waveform_Queue;
use RoxyPlayer\Waveforms;

// WP-CLI --require can load this file before WordPress defines ABSPATH.
if ( ! defined( 'WP_CLI' ) || ! WP_CLI || 'cli' !== PHP_SAPI ) {
	return;
}

final class Waveform_Local {
	private const RATE = 44100;
	private const CHANNELS = 2;
	private const FRAME_BYTES = 4;
	private const BINS = Contract::PEAK_HISTOGRAM_BINS;
	private const READ_BYTES = 32768;
	private const STDERR_LIMIT = 65536;
	private const STALL_SECONDS = 60;
	private const RENEW_SECONDS = 45;

	/**
	 * Process at most one pending MP3 from this site's native upload queue.
	 *
	 * ## OPTIONS
	 *
	 * --ffmpeg=<path>
	 * : Absolute path to a trusted, locally installed FFmpeg executable.
	 *
	 * ## EXAMPLES
	 *
	 *     wp --require=/path/to/roxyplayer-ffmpeg-cli.php roxyplayer waveform process --user=admin --ffmpeg=/usr/bin/ffmpeg
	 *
	 * @when after_wp_load
	 */
	public static function command( array $args, array $assoc ): void {
		if ( ! defined( 'WP_CLI' ) || ! WP_CLI || 'cli' !== PHP_SAPI ||
			'Linux' !== PHP_OS_FAMILY || PHP_INT_SIZE < 8 || ! get_current_user_id() ||
			! current_user_can( 'manage_options' ) ) {
			\WP_CLI::error( __( 'Use 64-bit Linux WP-CLI with an explicit authorized WordPress administrator (--user).', 'roxyplayer-lite' ) );
		}
		if ( ! class_exists( Contract::class ) || ! class_exists( Waveforms::class ) || ! class_exists( Waveform_Queue::class ) ||
			! defined( Waveforms::class . '::LOCAL_PROVIDER_API' ) || 1 !== Waveforms::LOCAL_PROVIDER_API ||
			! is_callable( array( Waveforms::class, 'local_input_details' ) ) ||
			! is_callable( array( Waveform_Queue::class, 'process_local' ) ) ) {
			\WP_CLI::error( __( 'Activate a compatible RoxyPlayer Lite installation with local provider API 1 (v0.0.35 or later).', 'roxyplayer-lite' ) );
			return;
		}
		if ( ! function_exists( 'posix_geteuid' ) || 0 === posix_geteuid() ) {
			\WP_CLI::error( __( 'Run as an unprivileged site user with PHP POSIX support, not root.', 'roxyplayer-lite' ) );
		}
		foreach ( array( 'proc_open', 'proc_get_status', 'proc_terminate', 'proc_close', 'stream_select' ) as $function ) {
			if ( ! is_callable( $function ) ) {
				\WP_CLI::error( __( 'Local process support is unavailable; the browser provider remains available.', 'roxyplayer-lite' ) );
			}
		}
		$requested = $assoc['ffmpeg'] ?? '';
		$binary = is_string( $requested ) && str_starts_with( $requested, '/' ) && ! str_contains( $requested, "\0" ) ?
			realpath( $requested ) : false;
		if ( $args || ! $binary || ! is_file( $binary ) || ! is_executable( $binary ) ) {
			\WP_CLI::error( __( 'Supply the absolute path to a trusted installed FFmpeg executable with --ffmpeg.', 'roxyplayer-lite' ) );
		}

		try {
			$result = Waveform_Queue::process_local(
				static function ( array $source, callable $renew ) use ( $binary ): string {
					/* translators: %d: WordPress attachment ID. */
					\WP_CLI::log( sprintf( __( 'Generating waveform for attachment %d…', 'roxyplayer-lite' ), $source['id'] ) );
					return self::generate( $binary, $source, $renew );
				}
			);
		} catch ( \Throwable $error ) {
			// Do not expose decoder stderr, file paths or environment details.
			\WP_CLI::error( __( 'Local waveform generation did not finish. Check the source, provider and WordPress Waveforms screen. No retry loop was started.', 'roxyplayer-lite' ) );
			return;
		}

		switch ( $result['state'] ) {
			case 'saved':
				/* translators: %d: WordPress attachment ID. */
				\WP_CLI::success( sprintf( __( 'Waveform saved for attachment %d.', 'roxyplayer-lite' ), $result['id'] ) );
				break;
			case 'busy':
				\WP_CLI::log( __( 'Another waveform job or write is active; no work started.', 'roxyplayer-lite' ) );
				break;
			case 'scanning':
				\WP_CLI::log( __( 'The bounded queue scan advanced. A later explicit invocation can check the next batch; no work started.', 'roxyplayer-lite' ) );
				break;
			case 'failed':
				\WP_CLI::warning( __( 'A recording requires manual recovery in RoxyPlayer > Waveforms; no failed job was automatically retried.', 'roxyplayer-lite' ) );
				break;
			default:
				\WP_CLI::log( __( 'No eligible pending MP3 waveform job.', 'roxyplayer-lite' ) );
		}
	}

	/** Aggregate each bounded PCM chunk into an adaptive fine-bin peak histogram. */
	private static function ingest( string $bytes, int &$frames, int &$width, array &$bins ): void {
		$remaining = intdiv( strlen( $bytes ), self::FRAME_BYTES );
		if ( $frames + $remaining > Waveforms::GENERATE_MAX_SECONDS * self::RATE ) {
			throw new \RuntimeException( 'Duration limit exceeded.' );
		}
		$offset = 0;
		while ( $remaining > 0 ) {
			$index = intdiv( $frames, $width );
			if ( $index >= self::BINS ) {
				$merged = array();
				for ( $i = 0; $i < self::BINS; $i += 2 ) {
					$merged[] = max( $bins[ $i ], $bins[ $i + 1 ] );
				}
				$bins = $merged;
				$width *= 2;
				$index = intdiv( $frames, $width );
			}
			$count = min( $remaining, $width - $frames % $width );
			$length = $count * self::FRAME_BYTES;
			// FFmpeg emits signed 16-bit PCM in the host byte order.
			$samples = unpack( 's*', substr( $bytes, $offset, $length ) );
			if ( ! is_array( $samples ) || count( $samples ) !== $count * self::CHANNELS ) {
				throw new \RuntimeException( 'Incomplete PCM data.' );
			}
			$peak = max( abs( min( $samples ) ), abs( max( $samples ) ) );
			$bins[ $index ] = max( $bins[ $index ] ?? 0, $peak );
			$frames += $count;
			$remaining -= $count;
			$offset += $length;
		}
	}

	/** Real maxima only. Fine bins overlap the final intervals as in the browser provider. */
	private static function result( int $frames, int $width, array $bins ): string {
		if ( $frames < 1 ) {
			throw new \RuntimeException( 'No decoded audio.' );
		}
		$peaks = array_fill( 0, Waveforms::POINTS, 0 );
		foreach ( $bins as $i => $peak ) {
			$from = intdiv( $i * $width * Waveforms::POINTS, $frames );
			$to = min( Waveforms::POINTS - 1, (int) ceil( min( $frames, ( $i + 1 ) * $width ) * Waveforms::POINTS / $frames ) - 1 );
			for ( $j = $from; $j <= $to; ++$j ) {
				$peaks[ $j ] = max( $peaks[ $j ], $peak );
			}
		}
		$maximum = max( max( $peaks ), 32.768 );
		foreach ( $peaks as &$peak ) {
			$peak = round( min( 1, $peak / $maximum ) * 255 ) / 255;
		}
		unset( $peak );
		$json = wp_json_encode( array(
			'version' => Waveforms::VERSION,
			'algorithm' => Waveforms::ALGORITHM,
			'duration' => $frames / self::RATE,
			'peaks' => $peaks,
		) );
		if ( ! is_string( $json ) || strlen( $json ) > Waveforms::MAX_IMPORT_BYTES ) {
			throw new \RuntimeException( 'Invalid waveform result.' );
		}
		return $json;
	}

	/** Open the verified identity and reject file replacement before passing its descriptor to FFmpeg. */
	private static function open_input( int $id, string $ticket ): mixed {
		$details = Waveforms::local_input_details( $id, $ticket );
		if ( is_wp_error( $details ) ) {
			throw new \RuntimeException( 'Local source verification failed.' );
		}
		$input = @fopen( $details['path'], 'rb' );
		if ( ! is_resource( $input ) ) {
			throw new \RuntimeException( 'The local recording could not be opened.' );
		}
		$opened = fstat( $input );
		$valid = is_array( $opened ) && 0100000 === ( $opened['mode'] & 0170000 );
		foreach ( array( 'dev', 'ino', 'size', 'mtime', 'ctime' ) as $key ) {
			$valid = $valid && $opened[ $key ] === $details['stat'][ $key ];
		}
		if ( ! $valid ) {
			fclose( $input );
			throw new \RuntimeException( 'The local recording changed while opening it.' );
		}
		return $input;
	}

	/** A single local decoder; no shell, HTTP input, temporary file or PCM retention. */
	private static function generate( string $binary, array $source, callable $renew ): string {
		$input = self::open_input( $source['id'], $source['ticket'] );
		$format = "\x01\x00" === pack( 's', 1 ) ? 's16le' : 's16be';
		$argv = array(
			$binary, '-hide_banner', '-nostdin', '-loglevel', 'error', '-xerror',
			'-max_alloc', '67108864', '-filter_threads', '1', '-filter_complex_threads', '1',
			'-threads', '1', '-err_detect', 'explode', '-protocol_whitelist', 'pipe',
			'-probesize', '16777216', '-analyzeduration', '5000000', '-f', 'mp3', '-i', 'pipe:0',
			'-map', '0:a:0', '-vn', '-sn', '-dn', '-map_metadata', '-1',
			'-ar', (string) self::RATE, '-ac', (string) self::CHANNELS,
			'-c:a', 'pcm_' . $format, '-f', $format,
			'-t', (string) ( Waveforms::GENERATE_MAX_SECONDS + 1 ), 'pipe:1',
		);
		$pipes = array();
		$process = null;
		try {
			// An already verified open file is inherited as stdin. No filename or
			// user-controlled filter/options reach FFmpeg; no site secrets in env.
			$process = @proc_open( $argv, array( 0 => $input, 1 => array( 'pipe', 'w' ), 2 => array( 'pipe', 'w' ) ),
				$pipes, null, array( 'PATH' => '/usr/bin:/bin', 'LANG' => 'C', 'LC_ALL' => 'C' ), array( 'bypass_shell' => true ) );
		} finally {
			fclose( $input );
		}
		if ( ! is_resource( $process ) ) {
			throw new \RuntimeException( 'Decoder could not start.' );
		}

		$frames = 0;
		$width = max( 128, (int) ceil( (float) ( $source['duration'] ?? 0 ) * self::RATE / self::BINS ) );
		$bins = array();
		$tail = '';
		$stderr = 0;
		$exit = null;
		$start = hrtime( true ) / 1e9;
		$last = $start;
		$heartbeat = $start;
		try {
			foreach ( $pipes as $pipe ) {
				if ( ! stream_set_blocking( $pipe, false ) ) {
					throw new \RuntimeException( 'Nonblocking decoder pipes unavailable.' );
				}
			}
			while ( true ) {
				$now = hrtime( true ) / 1e9;
				if ( $now - $start >= Waveforms::GENERATE_TIMEOUT || $now - $last >= self::STALL_SECONDS ) {
					throw new \RuntimeException( 'Decoder time limit exceeded.' );
				}
				if ( $now - $heartbeat >= self::RENEW_SECONDS ) {
					$renew();
					$heartbeat = $now;
				}
				$status = proc_get_status( $process );
				if ( ! $status['running'] && $status['exitcode'] >= 0 ) {
					$exit = $status['exitcode'];
				}
				$read = array();
				foreach ( $pipes as $pipe ) {
					if ( ! feof( $pipe ) ) {
						$read[] = $pipe;
					}
				}
				if ( ! $read ) {
					if ( ! $status['running'] ) {
						break;
					}
					usleep( 100000 );
					continue;
				}
				$write = null;
				$except = null;
				if ( false === @stream_select( $read, $write, $except, 0, 200000 ) ) {
					throw new \RuntimeException( 'Decoder pipe interrupted.' );
				}
				foreach ( $read as $pipe ) {
					$chunk = fread( $pipe, self::READ_BYTES );
					if ( false === $chunk ) {
						throw new \RuntimeException( 'Decoder pipe could not be read.' );
					}
					if ( '' === $chunk ) {
						continue;
					}
					$last = hrtime( true ) / 1e9;
					if ( $pipe === $pipes[2] ) {
						$stderr += strlen( $chunk );
						if ( $stderr > self::STDERR_LIMIT ) {
							throw new \RuntimeException( 'Decoder error output limit exceeded.' );
						}
						continue;
					}
					$chunk = $tail . $chunk;
					$complete = strlen( $chunk ) - strlen( $chunk ) % self::FRAME_BYTES;
					$tail = substr( $chunk, $complete );
					if ( $complete > 0 ) {
						self::ingest( substr( $chunk, 0, $complete ), $frames, $width, $bins );
					}
				}
			}
			if ( 0 !== $exit || 0 !== $stderr || '' !== $tail ) {
				throw new \RuntimeException( 'Decoder did not complete cleanly.' );
			}
			return self::result( $frames, $width, $bins );
		} finally {
			// Linux-only direct child; force termination on failure/lost lease.
			$status = proc_get_status( $process );
			if ( $status['running'] ) {
				proc_terminate( $process, 15 );
				usleep( 200000 );
				if ( proc_get_status( $process )['running'] ) {
					proc_terminate( $process, 9 );
				}
			}
			foreach ( $pipes as $pipe ) {
				fclose( $pipe );
			}
			proc_close( $process );
		}
	}
}

// The operator explicitly loads this command with WP-CLI --require; the core never loads it.
\WP_CLI::add_command( 'roxyplayer waveform process', array( Waveform_Local::class, 'command' ) );
