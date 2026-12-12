# Approved Gutenberg design reference

Approved on 12 December 2026.

[roxy-gutenberg-single-player.html](roxy-gutenberg-single-player.html) is the authoritative shared design reference for the WordPress Gutenberg player blocks. Preserve the exact HTML mockup as approved. Its editor layout, player preview, audio selection and metadata controls, global setting inheritance and per-block overrides form the common design reference for Single Player, Playlist Player and Pop-out Player blocks. Adapt source selection to each block's purpose rather than redesigning the common interface.

The original [player baseline](roxy-player-base.html) remains the authoritative player engine and visual reference, and also the approved basis for the global Settings page.

## Integrity

- File: `roxy-gutenberg-single-player.html`
- Size: 121,107 bytes
- SHA-256: `ed0e4013f12f7745a546c6e7d1ad6ad871f2c8fdadd550cc7e1b35e286b53639`
- Git blob: `96b4fb5db33f1b245737f3599c768c79fb90fcdd`

## Scope

This is a standalone interactive design mockup, not an installed WordPress block. Its Media Library and draft save are simulated. The mockup's remote audio playback does not implement remote waveform or scratch analysis. The file is preserved unchanged; no new player or WordPress implementation is included in this commit.

## Approved Playlist Player block

Approved on 12 December 2026.

[roxy-gutenberg-playlist-player.html](roxy-gutenberg-playlist-player.html) is the authoritative HTML design reference specifically for the Playlist Player Gutenberg block. It follows the approved common Gutenberg editor design and player appearance, with a searchable playlist selector, inherited playlist information, playlist display controls, global settings inheritance and individual appearance overrides.

The Playlist Manager remains the sole place to manage playlist tracks, track titles, artists, artwork and ordering. The Gutenberg block stores the selected playlist ID and its individual settings, rather than duplicating the playlist contents. Updates to a saved playlist must be reflected wherever that playlist is published.

This is an approved standalone mockup, not an installed WordPress block. Its sample playlists and silent demonstration playback are simulated.

### Integrity

- File: `roxy-gutenberg-playlist-player.html`
- Size: 125,935 bytes
- SHA-256: `f90dba45c6842657e1b9a7e5ee59aaf17c5f285f1fe42086f249274cbc8b3a5d`
- Git blob: `2a6cdd352db15fe79e954d749ba09cc2a2d35ea3`

Preserve this HTML file unchanged as the playlist block reference. The original Single Player design and base player remain unchanged.

## Approved Pop-out Player block

Approved on 12 December 2026.

[roxy-gutenberg-popout-player-revised.html](roxy-gutenberg-popout-player-revised.html) is the authoritative approved HTML reference for the Pop-out Player Gutenberg block. This revised mockup supersedes the earlier unapproved pop-out prototype.

The block offers a single track (Media Library or direct URL) or a saved playlist as its source. Its website presentation is a button or artwork launcher, rather than an embedded player. The independent browser pop-out retains the approved base player. Reopening the same source focuses the existing window; a different source can replace the source in that window. Playback is independent of the original page, subject to browser popup and autoplay policies.

### Independent appearance settings

- Launcher appearance: button text, size, color, and independent button corner style (Sharp 4 px, Soft 18 px by default, Round 28 px); artwork style and size for artwork launchers; alignment.
- Pop-out player appearance: global inheritance and per-block overrides for theme, accent, waveform style and height, player corner style, artwork visibility, and credit.
- Button corner style and player corner style are independent. Resetting player settings must not reset launcher configuration. Button-specific controls are hidden for artwork launchers, and their previous values are retained when switching back to Button.

The file is a standalone interactive design mockup with simulated WordPress integration and sample playlist playback, not an installed WordPress block.

### Integrity

- File: `roxy-gutenberg-popout-player-revised.html`
- Size: 148,462 bytes
- SHA-256: `3ea61d63ec55b2244bdf03e675ad965eeb9a323b488c5d7c2bd318471d2a4e52`
- Git blob: `95f1a5af026a14c56d95eaec59a3cf65985bdc5f`

Preserve this revised file unchanged. The original player baseline and the approved Single Player and Playlist Player references remain unchanged.
