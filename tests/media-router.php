<?php
/**
 * Test-only PHP development-server router. Serve fixture audio with HTTP byte
 * ranges so native browser seeking exercises the same protocol as hosting.
 * All other requests retain the built-in server's ordinary handling.
 */

$path = rawurldecode( (string) parse_url( $_SERVER['REQUEST_URI'], PHP_URL_PATH ) );
$root = realpath( $_SERVER['DOCUMENT_ROOT'] . '/wp-content/uploads' );
$file = realpath( $_SERVER['DOCUMENT_ROOT'] . $path );
$ext  = strtolower( pathinfo( $path, PATHINFO_EXTENSION ) );

if ( ! $root || ! $file || ! str_starts_with( $file, $root . DIRECTORY_SEPARATOR ) || ! is_file( $file ) || ! in_array( $ext, array( 'wav', 'mp3' ), true ) ) {
	return false;
}

$size  = filesize( $file );
$start = 0;
$end   = $size - 1;
header( 'Content-Type: ' . ( 'mp3' === $ext ? 'audio/mpeg' : 'audio/wav' ) );
header( 'Accept-Ranges: bytes' );

if ( isset( $_SERVER['HTTP_RANGE'] ) ) {
	$range = $_SERVER['HTTP_RANGE'];
	if ( ! preg_match( '/^bytes=(\d*)-(\d*)$/D', $range, $matches ) || ( '' === $matches[1] && '' === $matches[2] ) ) {
		http_response_code( 416 );
		header( 'Content-Range: bytes */' . $size );
		return true;
	}
	if ( '' === $matches[1] ) {
		$start = max( 0, $size - (int) $matches[2] );
	} else {
		$start = (int) $matches[1];
		$end   = '' === $matches[2] ? $end : min( $end, (int) $matches[2] );
	}
	if ( $start >= $size || $end < $start ) {
		http_response_code( 416 );
		header( 'Content-Range: bytes */' . $size );
		return true;
	}
	http_response_code( 206 );
	header( 'Content-Range: bytes ' . $start . '-' . $end . '/' . $size );
}

$remaining = $end - $start + 1;
header( 'Content-Length: ' . $remaining );
if ( 'HEAD' === $_SERVER['REQUEST_METHOD'] ) {
	return true;
}
$stream = fopen( $file, 'rb' );
fseek( $stream, $start );
while ( $remaining > 0 && ! feof( $stream ) ) {
	$bytes = fread( $stream, min( 65536, $remaining ) );
	if ( false === $bytes || '' === $bytes ) {
		break;
	}
	echo $bytes;
	$remaining -= strlen( $bytes );
}
fclose( $stream );
return true;
