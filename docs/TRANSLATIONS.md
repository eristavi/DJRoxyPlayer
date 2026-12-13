# Translation workflow

RoxyPlayer Lite uses one WordPress text domain: `roxyplayer-lite`. The plugin follows the active WordPress locale, including the administration user's locale where WordPress applies it. It does not provide an independent language picker.

## Sources

- PHP views, admin messages, WP-CLI user output and the generated `includes/class-messages.php` use literal gettext calls.
- `assets/block-editor.js` and `assets/playlists.js` use literal native `wp.i18n` calls and the existing `wp_set_script_translations` registration.
- `config/messages.json` is the development source for the shared player catalogue. Run `python3 tools/sync-contract.py` from the repository root before packaging or extracting strings; do not edit the generated PHP/JS sections directly. The player reads the inert gettext catalogue printed in the relevant document. English fallback comes from the same source. Plural count selection is computed by native WordPress gettext, not a guessed two-form rule.

## Extract and install

Use a development installation with the WP-CLI i18n command package available. From the repository root, an example extraction command is:

```sh
wp i18n make-pot plugin/roxyplayer-lite roxyplayer-lite.pot --domain=roxyplayer-lite
```

Translate the POT using standard gettext tools, generate the WordPress MO and native JavaScript translation JSON files (for the classic script source paths) using the usual WP-CLI i18n make-mo/make-json workflow. Preserve placeholders and translator comments. Install the matching native language-pack files in the site's WordPress language directory for plugins, or use the WordPress.org language-pack delivery workflow when the plugin is distributed there. JSON lookup must match the installed script path/handle; verify it in the target WordPress installation. This repository does not yet include validated translated packs or an actual extracted POT; the extraction command is documented but has not been run as part of this source-only batch.

Never translate track IDs, protocol identifiers, user playlist names, media metadata or persisted appearance values. Keep UI format placeholders intact; the standalone module formatter supports sequential and positional %s/%d and %% only. Use complete translatable phrases to allow natural word order. Check translated and RTL layouts, and the same-language popup on a disposable site before stable publication.
