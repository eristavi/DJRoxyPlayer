<?php
/**
 * Guarded uninstall entry point.
 *
 * @package RoxyPlayer
 */

namespace RoxyPlayer;

defined( 'WP_UNINSTALL_PLUGIN' ) || exit;

require_once __DIR__ . '/includes/class-contract.php';
require_once __DIR__ . '/includes/class-settings.php';
require_once __DIR__ . '/includes/class-schema.php';
require_once __DIR__ . '/includes/class-lifecycle.php';
require_once __DIR__ . '/includes/class-waveforms.php';
require_once __DIR__ . '/includes/class-waveform-queue.php';

Lifecycle::uninstall();
