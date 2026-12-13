# RP-09.3 — Responsive design, accessibility and browser compatibility (0.0.22)

Base: 3178a23a4459aee573299ea964fb8238718b72e6. RP-09.2 v0.0.21 merged, but native demo ZIP upload returned HTTP 403 on both attempts (run 49093557733). Last confirmed active demo version is v0.0.20 (run 49093188561). Owner authorized the next development batch. The direct-demo-only policy in CI-WORKFLOW.md continues. The installer admits only the known prior versions 0.0.20 and 0.0.21, the exact new target 0.0.22, or its existing fresh-install path. Unknown versions still stop before upload. No authentication/security change or rollback.

## Scope and evidence

Reviewed the production CSS for embedded/independent/launcher layouts and admin screens, native player markup, keyboard/pointer handlers, theme and contrast helpers, editor event isolation, popup scrolling, and upload progress panel. This is a source review and targeted implementation, not a visual browser inspection, measured contrast audit, automated accessibility test or WCAG conformance claim. No interactive browser session is available for this batch. The immutable reference assets and their approved design are not altered; no layout redesign or additional player controls. Normal theme colors, typography, geometry, controls, 360 px compact and below-240 px micro thresholds and visibility decisions remain unchanged. The existing popup is the route to full controls intentionally omitted in extremely narrow embeds.

## Corrections

| Area | Finding and change |
| --- | --- |
| Focus and contrast | The transparent native waveform range uses a visible wrapper outline. Use the existing contrast-adapted waveform color instead of the raw accent, reduce outline offset to avoid clipping in compact cards, and use system Highlight in forced-colors mode. Explicit system colors for the visible waveform and playhead; a visible border on pressed repeat/shuffle controls. Launcher focus and border/overlay remain identifiable in forced colors. |
| Keyboard | Ignore repeated Space/Enter toggles on the jog wheel, honor disabled seek state, retain arrow and Home/End seeking and add Page Up/Down (same five-second increment as Shift+Arrow). Keep these keys within the active editor control instead of passing them to Gutenberg. Separate Play button remains available when the duration is unknown. |
| Accessible values | Only a finite positive duration and available source enable seeking. Describe unavailable position truthfully; native volume slider announces actual volume and mute state; playlist row labels include existing artist and known duration. Preserve aria-current, aria-pressed, live messages and native buttons/ranges. |
| Mobile volume | Read the actual media volume/mute state after setting and on native volumechange. Catch restricted programmatic volume assignment; when adjustment cannot be applied, indicate device controls rather than displaying a false volume. Native mute and playback remain available as supported by the browser. Increase the volume range hit area to at least 24 px high on coarse pointers where the slider is visible, without changing its layout width. |
| Vinyl interaction | Reject secondary touch pointers. Use pointer capture when available, gesture-lifetime window listeners for fallback movement and release/cancel, blur recovery and hidden-document interruption; abort these listeners on finish. Hidden-document interruption ends the gesture without restarting playback in the background. Normal release retains the approved resume-if-previously-playing behavior. No changed rotation, PCM algorithms or network budgets. |
| Extreme popup height | At viewport heights of 320 px or less, allow the independent playlist deck to scroll and reserve a 96 px scrollable track-list region rather than collapse it behind fixed controls. Normal receiver and Studio preview geometry unaffected. |
| Container compatibility | Without container query support, conservative wrapping of existing header, control groups, times and messages instead of clipping. No JS layout measurement, extra controls or promise of identical old-browser geometry. Support legacy MediaQueryList addListener for theme changes, with lifetime cleanup. |
| Admin progress panel | Bound the existing fixed upload-generation panel to the actual viewport height with internal scrolling, including mobile landscape and zoom. No job workflow or modal behavior change. |

No new dependencies, server requirements, stored settings, schema, transport protocol, waveform record changes, or release publication. Reduced-motion behavior and native WordPress editor/playlist UI remain in place. Optional FFmpeg and WebCodecs availability rules remain as before.

## Manual acceptance matrix (all pending)

Record browser/OS/device, zoom/viewport, actual embed width, light/dark/auto and accent, screenshots and observed interaction results. Use the disposable demo and authorized test audio. Do not equate successful native installation or unchanged mockup hashes with responsive or accessibility acceptance.

| ID | Scenario | Expected observation | Status |
| --- | --- | --- | --- |
| R01 | Single and playlist embed at actual widths 90, 120, 159, 160, 239, 240, 359, 360, 361, 400, 510 and normal desktop width | No essential-control clipping; compact/micro visibility and native playback preserved. | Pending |
| R02 | Multiple blocks in 45vw columns, nested Gutenberg containers, native editor and frontend | Adapt to deck width, no style leakage, no source reload while resizing. | Pending |
| R03 | Narrow resize while vinyl or a secondary control has focus, active scratch and release outside | Focused controls/active vinyl retained according to prior compact rules; no stuck gesture or stale voice. | Pending |
| R04 | Independent window with long playlist, 320 px and smaller height, mobile browser chrome and 200% zoom | Main controls and rows reachable by scrolling; ordinary popup layout unchanged. | Pending |
| R05 | Launcher button and artwork types in small columns, long labels, hover/focus/disabled | Existing size/radius/color inheritance, no hidden embedded audio, keyboard-visible focus. | Pending |
| A01 | Tab/Shift+Tab, native buttons, arrows, Home/End, Page Up/Down, held Space/Enter | Predictable focus order, no repeated toggle, native seek and editor isolation. | Pending |
| A02 | Screen reader with single, playlist and popup controls, missing/zero/unknown duration, mute/repeat/shuffle | Meaningful names, values, unavailable states and selection; no incorrect announcements. | Pending |
| A03 | Light/dark/auto, accent extremes, browser forced colors and reduced motion | Focus indicator visible, contrast and states distinguishable, no undesired spinning/transition in reduced motion. Measure actual WCAG ratios and targets before any claim. | Pending |
| B01 | iOS Safari, Android Chrome, desktop Chromium/Firefox/WebKit; coarse pointers, multitouch, pointercancel and capture failure | Native playback works, truthful device-volume behavior, no paused/stuck vinyl or listener leak. | Pending |
| B02 | Browser without container query or modern MediaQueryList event support; unavailable optional audio codecs/decoders | Reachable wrapping fallback; graceful optional feature failure, no impact to supported native playback. | Pending |
| B03 | RTL theme, long/unbroken titles, zoom/text enlargement, forced-colors and unusual host CSS | No essential-control loss; preserve native document/theme context. Report design deviations rather than silently redesign. | Pending |
| W01 | Upload progress panel on landscape/small viewport and enlarged text, native media modal | Panel actions reachable, no obstruction of active native modal, existing queue behavior intact. | Pending |

RP-09.2's 17 manual audio cases remain pending. RP-09.4 is next for WordPress compatibility/security/database/hosting, followed by RP-09.5 documentation/licensing/package/release preparation. No CI, lint or automated acceptance executed in this batch under CI-WORKFLOW.md. Stable release remains separately authorized.
