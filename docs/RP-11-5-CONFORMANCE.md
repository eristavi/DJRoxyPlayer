# RP-11.5 — Naming conventions and internationalization (v0.0.38)

Base: `469dd1be5f7526ae0998b5e7a3f43cf995ae9edb`. Native deployment of v0.0.37 was confirmed in run 49128584449, attempt 2. Latest owner-supplied Plugin Check evidence is v0.0.36 (13 December 2026, 15:29:32 and 15:29:35): 3 errors and 13 warnings. No post-separation scan has been supplied; the same remaining diagnostics are addressed from the prior confirmed baseline.

## Scope

- `views/settings.php`: prefix the thirteen reported variable names (`$field_name`, `$icons`, `$icon`, `$segments`, `$swatches`, `$theme_labels`, `$color`, `$label`, `$wave_labels`, `$style`, `$corner_labels`, `$key`, `$labels`) with `roxyplayer_` throughout this template, including lexical closure bindings/parameters where the same names occur. Do not rename external controller inputs, option/form keys, CSS classes, HTML attributes, SVG paths, translation literals or the text domain. The inverse identifier substitution reconstructs the original template exactly at source review. No broad PHPCS suppression.
- `includes/class-waveform-admin.php`: insert immediate native `translators:` comments for the two formatted status messages. Explain localized recording duration and peak count for %1$s/%2$d, and localized expiry date/time for %s. Keep format specifiers, strings, number/date formatting and final esc_html unchanged.
- Synchronize release metadata and existing ES-module cache stamps to v0.0.38. No CSS, design, database, audio algorithm, queue, permissions or Pro foundation changes. RP-11.6 remains separate: do not invent a Tested up to value without actual WordPress compatibility evidence.

## Verification

Expected Plugin Check result is one error (readme metadata) and zero warnings, subject to a fresh owner-run scan. Manual Settings appearance, preview, reset, save, native options field and deletion opt-in verification; check saved waveform status and localized number/date placeholders, translated/RTL rendering. Source review and native demo installer only under CI-WORKFLOW.md; no automated acceptance, translation pack claim, stable release or compatibility certification.
