# DJRoxy Player Lite 1.1.0 — upgrade from RoxyPlayer Lite

This is a new WordPress plugin basename, `djroxyplayer-lite/djroxyplayer-lite.php`, not an in-place update via the old WordPress slug. The historic versions/packages and approved design prototypes remain unchanged.

## Before activating

1. Use a staging copy with a complete database and files backup. Schedule a maintenance window, finish any waveform jobs, and close open player/editor windows.
2. Deactivate RoxyPlayer Lite on each affected site (network-deactivate it if network-active). Do not uninstall it before migration. Never activate the two versions together.
3. Upload the new installable ZIP and activate DJRoxy Player Lite (network-activate if appropriate). Ensure your database user has permission to rename owned tables and update owned option and post-meta keys.
4. Verify the existing playlist IDs, track order, settings, waveform status and all three existing block types. Purge any page/CDN caches and reload the editor.
5. After verification, keep the old plugin inactive; remove its files only after confirming the backup and migration. Do not reactivate the old plugin on migrated storage. To roll back, restore the pre-migration database and plugin files together.

## What changes

- PHP namespace: `DJRoxyPlayer`; translation domain and plugin slug: `djroxyplayer-lite`.
- New Gutenberg namespace: `djroxyplayer/`. Existing `roxyplayer/` dynamic blocks remain registered as hidden legacy aliases in both frontend and editor. The editor supports explicit conversion to the corresponding new block; no mass rewrite of posts, reusable blocks or templates is performed.
- New REST namespace: `djroxyplayer/v1`. Existing signed read-only waveform URLs and pop-out query URL are supported as compatibility aliases. Old write requests are not aliased; reload admin screens.
- New physical table suffixes: `djroxy_playlists`, `djroxy_playlist_tracks`. Existing tables are renamed together rather than copied or recreated; IDs, rows, indexes and AUTO_INCREMENT remain intact.
- Existing appearance settings, uninstall preference, external waveform map, attachment peaks, epochs, pending and failed generation markers are moved to the new names without changing stored values. The retired schema version marker and expired legacy guard/lease keys are not used by the new plugin.
- Both historic Base64 and newer hexadecimal waveform peak formats are readable. New waveforms use the existing hexadecimal format. Audio files and artwork are never moved or rewritten.
- Conflicting legacy and target storage causes activation to fail closed, not merge or overwrite data. Completed migration operations can be retried if later operations fail. If PHP is interrupted and leaves the migration lock, an administrator must first confirm that **no migration request is still running**, back up the partially migrated state, and then remove only the site option `djroxyplayer_migration_lock` before retrying. Do not manually remove or overwrite data tables.

Migration is site-local; network activation iterates sites using the existing lifecycle. Partial network upgrades must be resolved site by site. Existing external CSS targeting old internal selectors may need to be updated. Previously installed translations need the new text domain.

## Release status

Development candidate. The original design assets are locked references; only the runtime vinyl label has been rebranded. Automated PHP/WordPress/database/browser migration and real-host validation must be completed before public publication or deployment. Prior release and demo authorization do not authorize a new installation.
