# RP-06.2 — Source-aware pop-out header (0.0.9)

Starting main: e399fd59489aaa50be843811612bc345caa42672; v0.0.8 deployed successfully in run 49035077962.

Owner request: replace the fixed Roxy Player text at the top left of the pop-out with the playlist name.

- Reuse the normalized playlist name already included in the existing transfer snapshot. A single recording instead uses its effective track title (including detected metadata and overrides), with a filename/translated audio label fallback. The collection name remains stable as its tracks advance. The same receiver handles replacing a source; no new message, fetch, database field or source copy.
- Retain the vinyl brand icon, neutral idle caption, browser document title, native browser chrome, layout and playback-only window. Long source names truncate visually with the full text available in the label's title. The header uses the existing player text token in dark/light/auto themes.
- Update the Settings Studio's simulated window header with the same shared helper. Only the header label changes; all selection and playback controls are unchanged. The existing per-block Show playlist name toggle continues to control the distinct list heading; window identification is independent of that toggle.
- Render source strings as textContent, not HTML. No change to receiver validation or existing source handoff. No additional public data endpoints.
- Preserve all immutable design and approval assets; this is the explicitly requested subsequent design detail. Keep the new caption in RP-07.
- No CI or automated acceptance tests under the owner's direct demo policy. Manual visual and playback verification remains outstanding.

Next engineering batch: RP-07 — Pop-out Player Gutenberg block.
