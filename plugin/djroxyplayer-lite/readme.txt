=== DJRoxy Player Lite ===
Contributors: risi
Tags: audio player, music, playlist, gutenberg, waveform
Requires at least: 6.9
Tested up to: 7.2
Requires PHP: 8.3
Stable tag: 1.1.3
License: GPL-2.0-or-later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Vinyl-inspired audio player with playlists, interactive waveforms and independent pop-out playback. No ads or upgrade nags.

== Description ==

**Give your audio its own identity.**

DJRoxy Player Lite is a vinyl-inspired audio player for WordPress that brings music, creativity and personality to your website. It is designed for DJs, musicians, podcasters, radio presenters, music enthusiasts and anyone who wants to share recordings online.

**No advertisements. No locked features. No distractions. Just music.**

= Three ways to listen =

* **Single Player** – Showcase individual recordings from the Media Library or a direct audio URL.
* **Playlist Player** – Create, organize and publish reusable playlists managed centrally in WordPress.
* **Pop-out Player** – Open an independent listening window from a button or artwork launcher and continue listening while browsing.

All three players integrate naturally with the WordPress block editor.

= A distinctive vinyl experience =

Inspired by the character of vinyl records, DJRoxy Player combines familiar audio controls with an interactive visual experience.

* Animated rotating vinyl record.
* Interactive, seekable waveforms.
* Audible vinyl scratching on compatible recordings and browsers, with silent seeking as a fallback.
* Track information and cover artwork.
* Play, pause, volume, mute, repeat, track navigation and playlist shuffle.
* Responsive layouts that adapt to the available space.
* Independent pop-out playback.

= Your website. Your style. =

The integrated Design Studio lets you customize the player without writing code.

* Light, dark and automatic themes.
* Custom accent colors.
* Multiple waveform styles and adjustable waveform height.
* Customizable corner styles.
* Optional cover artwork.
* Optional player branding, disabled by default.
* Global appearance settings and individual player overrides.
* Interactive live previews.

= Intelligent waveform processing =

DJRoxy Player includes a browser-based MP3 waveform engine that can generate and reuse compact saved waveforms. Eligible new local MP3 uploads enter an automatic generation queue, with progress and pause/resume controls in compatible administrator browsers. Manual generation, waveform import and source-change invalidation are also supported.

Native audio playback remains independent of optional waveform processing.

= Free without compromise =

DJRoxy Player Lite is a complete, standalone audio player – not a trial version or a restricted demonstration of another product.

* No advertising banners or premium upgrade notifications.
* No artificial feature restrictions or trial periods.
* No mandatory branding.
* No subscriptions or license activation.
* No external accounts, tracking or telemetry.
* No additional plugins required.

Every feature included in DJRoxy Player Lite is available to every user. Technical limits exist to protect browser and server resources, not to encourage purchases.

= Built for WordPress =

DJRoxy Player uses the native WordPress Media Library, Gutenberg editor and database infrastructure. It does not depend on FFmpeg, external audio-processing services, proprietary cloud platforms or additional server applications.

Your recordings, playlists, appearance preferences and saved waveforms remain under your control.

= The story behind DJRoxy Player =

My name is Revaz Eristavi. I have many interests and passions, and DJing under the name DJ ROXY is one of them.

I originally created DJRoxy Player for my personal website, [DJROXY.com](https://djroxy.com/).

While exploring existing audio players, I became frustrated with free plugins overloaded with promotional banners, persistent upgrade messages, artificially restricted functionality and unnecessarily cluttered interfaces.

I wanted something different: a beautiful, intuitive and fully functional audio player that respects its users. So I decided to build one myself.

What began as another of my many personal projects became something I wanted to share freely with the WordPress community. I simply enjoy creating things that I would genuinely enjoy using myself.

Enjoy the music.

**Revaz Eristavi – DJ ROXY**

= Open source and support =

DJRoxy Player Lite is distributed under GPL-2.0-or-later. Explore the [source code](https://github.com/eristavi/DJRoxyPlayer), read the [user guide](https://github.com/eristavi/DJRoxyPlayer/blob/main/docs/USER-GUIDE.md), or [report an issue](https://github.com/eristavi/DJRoxyPlayer/issues). Feedback and contributions are welcome.

Available on GitHub Releases. [Download the plugin and checksum](https://github.com/eristavi/DJRoxyPlayer/releases/latest). Not a WordPress.org directory listing.

== Installation ==

1. Use WordPress 6.9 or later, PHP 8.3 or later and a WordPress database supporting InnoDB for playlist tables. Back up files and data before updating.
2. Install and activate DJRoxy Player Lite through the native Plugins screen. For a manually obtained build, upload the installable djroxyplayer-lite ZIP, not the full repository source ZIP.
3. Open DJRoxy Player > Settings to customize the appearance, and DJRoxy Player > Playlists to manage collections.
4. Upload recordings to the Media Library or supply direct playable audio URLs.
5. Search for DJRoxy Player in the block editor, add the Single, Playlist or Pop-out Player, select a source and publish.

== Frequently Asked Questions ==

= Is DJRoxy Player Lite really free? =

Yes. All features included in Lite are available without payment, registration, license keys, upgrade nags or mandatory branding. Technical safeguards are not commercial restrictions.

= Do I need FFmpeg or additional plugins? =

No. Lite has no server-side decoder or command-line provider. Waveforms can be generated in a compatible administrator browser or imported as validated precomputed data. No external service or server scheduler is required.

= When are waveforms generated? =

Eligible local MP3 uploads are queued for a compatible administrator browser on a supported admin screen. Pending jobs survive page closure and may restart when a suitable session returns. Existing recordings can be processed or imported through DJRoxy Player > Waveforms. Secure browser MP3 decoding and consistent readable byte ranges are required; external URLs also need appropriate CORS and validators.

= Are there technical limits? =

Yes. Playlists support up to 2,000 entries. Incremental MP3 waveform generation is bounded to 1 GiB, eight hours and 30 minutes per job. External saved waveform records are bounded and expire after seven days. These safeguards apply to optional processing or stored records, not a paid playback tier. Native playback remains available for supported, accessible audio independently of waveform generation. See the user guide for details.

= Why is vinyl scratching silent? =

Audible scratching depends on source, browser, duration and memory admission. Experimental rolling windows support some larger same-origin MP3 recordings. Silent vinyl seeking is the intended fallback if optional audible scratching is unavailable.

= Can listening continue when I close the original page? =

Yes, after the independent pop-out has taken ownership of playback, it can remain open when the original page closes or navigates. Browser popup permissions and autoplay may require a manual Play action. Native window chrome is browser-controlled.

= What happens when I deactivate or uninstall? =

Deactivation and default uninstall preserve plugin data. An explicit Settings preference can opt into removal of plugin-owned data, subject to schema and shared-edition protections. Original audio and artwork are never deleted by plugin cleanup.

= What has been tested? =

Earlier releases were verified with automated WordPress, PHP, database and browser checks. Additional hosting, accessibility and edge-case checks remain open. See the [release notes](https://github.com/eristavi/DJRoxyPlayer/releases/latest). Test in staging before upgrading.

== Privacy ==

DJRoxy Player stores playlists, appearance preferences, compact waveform records and queue state in the WordPress database. Audio and decoded PCM are not copied into waveform records. The browser requests configured recordings and artwork directly from their selected locations; external hosts may receive normal HTTP request information. Optional metadata, waveform and scratch processing may make additional media byte-range requests. Same-site REST/AJAX supports authorized management, preview and signed waveform reads. The plugin does not require an external account, telemetry service or remote decoder, and does not download remote audio in PHP. WordPress and the hosting server remain responsible for media-file access policies. Publish only media you have permission to use.

== Changelog ==

= 1.1.3 =

* WordPress coding standards formatting maintenance, preserving playback and storage behavior.
* Strengthen the isolated legacy migration and conflict-preservation acceptance checks.

= 1.1.2 =

* Make strict legacy waveform decoding and unsigned-byte unpacking explicit, retaining the exact peak-count requirement and both waveform formats.
* Resolve private playlist table identifiers at the point of mutation and require the WordPress uninstall context before removing owned tables.

= 1.1.1 =

* Correct two WordPress coding standards comparison-order findings without changing waveform validation or stored data.
* Preserve legacy encoding support, playlist storage, database migration and playback behavior.

= 1.1.0 =

* Rebrand the plugin as DJRoxy Player Lite with new plugin slug, text domain, namespaces and block names.
* Migrate legacy playlist tables and stored settings and waveform metadata on activation; existing blocks remain editable and playable.
* Accept legacy Base64 waveform records as well as hexadecimal records.
* Back up and deactivate RoxyPlayer Lite before installing the renamed plugin. Test on staging; do not activate both editions together.

= 1.0.11 =

* Add native WordPress object caching for playlist reads with generation-based invalidation on writes and schema removal.
* Replace batched track inserts with native per-row inserts while preserving SQL NULL handling.
* Generate playlist and waveform state hashes using JSON instead of PHP serialization.
* Encode stored waveform peaks as lowercase hexadecimal and use file-handle stat checks for local recordings.
* Compatibility note: existing Base64 waveform records are not accepted by the new hexadecimal reader; saved waveforms may need regeneration. Existing open editor revisions may require reloading after an update.
* Imported manual changes from the owner's ZIP; no CI tests or public release performed.

= 1.0.10 =

* Bind exact playlist deletion batches and verify affected-row counts before commit.
* Batch new tracks by row count and payload size, including partial batches.
* Verify the byte count of native temporary waveform uploads and reject non-regular recording paths.

= 1.0.9 =

* Validate the read-only playlist navigation request with one typed request schema.
* Read the bounded manager page and track totals in one database statement.
* Share transaction lifecycle across playlist operations and skip identical writes.
* Validate persisted waveform encoding without redundant decoding and encoding.

= 1.0.8 =

* Validate structured playlist and waveform requests at the request boundary.
* Check native temporary upload metadata and content before import.
* Batch validated track inserts and prime changed attachment references.
* Avoid redundant external waveform option initialization while preserving atomic compare-and-swap.

= 1.0.7 =

* Harden exact request boundaries, native escaped output and fixed prepared SQL batches.
* Reduce redundant database schema checks; retain transactional safeguards, playback and stored waveform compatibility.

= 1.0.6 =

* Keep automatic waveform generation running silently on unrelated administration screens; show inline progress and controls only on media and DJRoxy Player screens.
* Limit database migration error notices to DJRoxy Player screens.
* Correct the WordPress.org contributor username.

= 1.0.5 =

* Preload a short vinyl scratch buffer for the selected track in one visible player when the browser supports MP3 decoding and the host serves verified byte ranges.

= 1.0.4 =

* Add a per-block checkbox to show or hide the status messages beneath the Pop-out Player launcher.

= 1.0.3 =

* Restore volume sliders in compact embedded players. Keep mute available in the iPhone and iPad pop-out and give the playlist more room by keeping the controls together.

= 1.0.2 =

* Improve pop-out volume on small screens with a larger slider on supported browsers, device-volume guidance where the browser blocks audio level changes, and a separate mute control.

= 1.0.1 =
* Fix the default playlist track title: use the embedded audio title already extracted by WordPress, or the filename when missing. Preserve explicit playlist title edits.

= 1.0.0 =
* First public GitHub release of the complete, free, vinyl-inspired WordPress audio player.
* Full CI compatibility and coding-standard remediation, verified plugin ZIP and checksum.
* No database schema, audio algorithm or design changes from the final development candidate.

[Complete changelog](https://github.com/eristavi/DJRoxyPlayer/blob/main/docs/CHANGELOG.md).
