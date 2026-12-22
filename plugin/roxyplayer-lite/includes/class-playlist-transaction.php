<?php
/**
 * Single lifecycle for playlist transactions.
 *
 * @package RoxyPlayer
 */

namespace RoxyPlayer;

defined( 'ABSPATH' ) || exit;

/**
 * The caller checks capability and transactional schema availability first.
 * Locking and actual owned-table data operations stay in the repository/writer.
 */
final class Playlist_Transaction {

	/**
	 * Commit only a successful operation; always roll back an unconfirmed transaction.
	 *
	 * @param callable $operation Operation returning a result or WP_Error.
	 * @param callable $failure   Produces the caller's safe database error.
	 * @param bool     $writes    Whether the operation may change playlist data.
	 * @return array|int|true|\WP_Error Valid operation result or WP_Error.
	 */
	public static function execute( callable $operation, callable $failure, bool $writes = false ): array|int|true|\WP_Error {
		global $wpdb;
		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Required native transaction boundary; no cacheable result.
		if ( false === $wpdb->query( 'START TRANSACTION' ) ) {
			return $failure();
		}
		$committed = false;
		try {
			$result = $operation();
			if ( is_wp_error( $result ) ) {
				return $result;
			}
			if ( ! is_array( $result ) && ! is_int( $result ) && true !== $result ) {
				return $failure();
			}
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Confirm the actual database transaction; no cacheable result.
			$committed = false !== $wpdb->query( 'COMMIT' );
			return $committed ? $result : $failure();
		} finally {
			if ( ! $committed ) {
				// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Release parent locks and roll back partial work.
				$wpdb->query( 'ROLLBACK' );
			}
			if ( $writes ) {
				// Invalidate even after an uncertain commit or rollback.
				Engine_Source::invalidate_caches();
			}
		}
	}
}
