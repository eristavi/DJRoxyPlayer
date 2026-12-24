"""Real WordPress browser integration, immutable reference geometry and isolation."""
import os
from pathlib import Path
from urllib.parse import urlencode, urljoin
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "test-results"
BASE = "http://127.0.0.1:8080"
ADMIN = BASE + "/wp-admin/admin.php?page=djroxyplayer"
BROWSER = os.environ.get("RP_CI_BROWSER", "chromium")
AUDIO = os.environ["RP_CI_AUDIO_ID"]
COVER = os.environ["RP_CI_COVER_ID"]
ART = os.environ["RP_CI_ART_ID"]
AUDIO_URL = os.environ["RP_CI_AUDIO_URL"]
TAGGED = os.environ["RP_CI_ENGINE_MP3_ID"]
UNTAGGED = os.environ["RP_CI_UNTAGGED_MP3_ID"]


def click_action(page, action, scope=None):
    (scope or page).locator(f'[data-djroxyplayer-action="{action}"]').first.click()


def choose_media(page, *attachment_ids):
    modal = page.locator(".media-modal")
    expect(modal).to_have_count(1, timeout=15000)
    expect(modal).to_be_visible(timeout=15000)
    tab = modal.get_by_role('tab', name='Media Library', exact=True)
    if tab.count() and tab.get_attribute('aria-selected') != 'true':
        tab.click()
    for attachment_id in attachment_ids:
        item = modal.locator(f'.attachment[data-id="{attachment_id}"]').first
        try:
            expect(item).to_be_visible(timeout=15000)
        except AssertionError:
            page.screenshot(path=str(OUT / f'{BROWSER}-media-picker-failure.png'))
            print('Native media picker: ' + modal.inner_text()[:1000])
            raise
        item.click()
    button = modal.locator(".media-button-select").first
    expect(button).to_be_enabled()
    button.click()
    expect(modal).not_to_be_visible()


def geometry(page, selector, prop):
    return page.locator(selector).first.evaluate("(el, property) => getComputedStyle(el)[property]", prop)


with sync_playwright() as playwright:
    browser = getattr(playwright, BROWSER).launch()
    context = browser.new_context(viewport={"width": 1440, "height": 1050})
    page = context.new_page()
    errors = []
    def on_page_error(error):
        errors.append(str(error))
        print(f"Browser error: {error}", flush=True)

    page.on("pageerror", on_page_error)
    # Authenticate against the actual isolated WordPress login endpoint.
    # Core login UI timing is not a Playlist Manager feature under test.
    page.goto(BASE + "/wp-login.php?" + urlencode({"redirect_to": ADMIN}), wait_until="domcontentloaded")
    expect(page.locator("#loginform")).to_be_visible()
    login = context.request.post(BASE + "/wp-login.php", form={
        "log": "ci_admin", "pwd": "ci_fixture_password", "wp-submit": "Log In",
        "redirect_to": ADMIN, "testcookie": "1",
    }, max_redirects=0)
    assert login.status in (302, 303), f"Native fixture login refused: HTTP {login.status}"
    assert urljoin(BASE, login.headers.get("location", "")) == ADMIN, "Unexpected fixture login redirect"
    assert any(cookie["name"].startswith("wordpress_logged_in_") for cookie in context.cookies()), "No authenticated WordPress session"
    page.goto(ADMIN, wait_until="domcontentloaded")
    expect(page.locator(".djroxyplayer-root")).to_be_visible()
    denied = page.request.post(BASE + '/wp-admin/admin-ajax.php', form={'action': 'djroxyplayer_playlist_mutation', 'payload': '{}'})
    assert denied.status == 403, 'Missing nonce was accepted'
    expect(page.get_by_text("No playlists yet", exact=True)).to_be_visible()
    page.screenshot(path=str(OUT / f"{BROWSER}-overview-empty.png"), full_page=True)

    page.get_by_role("link", name="Add Playlist", exact=True).first.click()
    expect(page.locator('[data-djroxyplayer-editor]')).to_be_visible()
    page.locator('input[name="name"]').fill("CI Native Playlist")
    page.locator('textarea[name="description"]').fill("Approved workflow test")
    click_action(page, "cover")
    choose_media(page, COVER)
    expect(page.locator("[data-djroxyplayer-cover] img")).to_be_visible()
    click_action(page, "media")
    choose_media(page, AUDIO)
    rows = page.locator("[data-djroxyplayer-tracks] tr")
    expect(rows).to_have_count(1)
    expect(rows.first.locator(".djroxyplayer-source")).to_contain_text("Media Library")
    expect(rows.first.locator("td").nth(3)).to_have_text("0:02")
    expect(page.locator("[data-djroxyplayer-summary]")).to_contain_text("0:02")
    expect(rows.first.locator(".djroxyplayer-record-label img")).to_have_count(0)

    title = rows.first.locator('[data-djroxyplayer-field="title_override"]')
    title.fill("Edited native title")
    title.press("Enter")
    title.fill("Cancelled edit")
    title.press("Escape")
    expect(title).to_have_value("Edited native title")
    artist = rows.first.locator('[data-djroxyplayer-field="artist_override"]')
    artist.fill("Edited artist")
    artist.press("Enter")
    click_action(page, "artwork", rows.first)
    choose_media(page, ART)
    expect(rows.first.locator(".djroxyplayer-record-label img")).to_be_visible()

    click_action(page, "url")
    url_dialog = page.locator("[data-djroxyplayer-url-dialog]")
    expect(url_dialog).to_be_visible()
    url_dialog.locator('input[name="url"]').fill(AUDIO_URL)
    url_dialog.locator('input[name="title"]').fill("Online track")
    click_action(page, "test-url", url_dialog)
    expect(url_dialog.locator("[data-djroxyplayer-url-status]")).to_contain_text("Audio", timeout=15000)
    page.screenshot(path=str(OUT / f"{BROWSER}-url-dialog.png"))
    url_dialog.get_by_role("button", name="Add Track").click()
    expect(rows).to_have_count(2, timeout=15000)
    click_action(page, "up", rows.nth(1))
    expect(rows.first.locator('[data-djroxyplayer-field="title_override"]')).to_have_value("Online track")

    # Verify a real element outside our root is unaffected by our stylesheet.
    page.evaluate("""() => {
        const node = document.createElement('button');
        node.id = 'rpci-unrelated';
        node.className = 'button djroxyplayer-inline-field';
        node.textContent = 'Other plugin control';
        document.querySelector('#wpbody-content').append(node);
    }""")
    unrelated = page.locator("#rpci-unrelated")
    before = unrelated.evaluate("(el) => [getComputedStyle(el).padding, getComputedStyle(el).backgroundColor, getComputedStyle(el).borderRadius]")
    page.evaluate("""() => { document.querySelector('#djroxyplayer-playlists-css').disabled = true; }""")
    after = unrelated.evaluate("(el) => [getComputedStyle(el).padding, getComputedStyle(el).backgroundColor, getComputedStyle(el).borderRadius]")
    assert before == after, "CSS leaked outside owned root"
    page.evaluate("""() => { document.querySelector('#djroxyplayer-playlists-css').disabled = false; document.querySelector('#rpci-unrelated').remove(); }""")
    page.screenshot(path=str(OUT / f"{BROWSER}-editor.png"), full_page=True)

    # Reference geometry compares the exact source mockup, not a reconstruction.
    reference = browser.new_page(viewport={"width": 1440, "height": 1050})
    reference.goto((ROOT / "roxy-playlist-editor.html").as_uri())
    expect(reference.locator("#playlist-editor-view")).to_be_visible()
    for actual, expected, prop in [
        (".djroxyplayer-cover-preview", ".cover-preview", "height"),
        (".djroxyplayer-record", "#playlist-editor-view .tracks-table .mini-record", "width"),
        (".djroxyplayer-panel", ".panel", "borderTopLeftRadius"),
        (".djroxyplayer-page-head h1", ".page-head h1", "fontSize"),
    ]:
        assert geometry(page, actual, prop) == geometry(reference, expected, prop), (actual, prop)
    reference.screenshot(path=str(OUT / f"{BROWSER}-approved-editor.png"), full_page=True)
    page.set_viewport_size({"width": 390, "height": 844})
    reference.set_viewport_size({"width": 390, "height": 844})
    assert geometry(page, ".djroxyplayer-cover-preview", "height") == geometry(reference, ".cover-preview", "height")
    # RP-04.1 (50ee2ac) approved the 40px mobile card artwork instead
    # of the original 30px miniature; desktop parity above is unchanged.
    assert geometry(reference, "#playlist-editor-view .tracks-table .mini-record", "width") == "30px"
    assert geometry(page, ".djroxyplayer-record", "width") == "40px"
    assert geometry(page, ".djroxyplayer-record", "height") == "40px"
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 2"), "Mobile document overflows"
    page.screenshot(path=str(OUT / f"{BROWSER}-editor-mobile.png"), full_page=True)
    reference.screenshot(path=str(OUT / f"{BROWSER}-approved-editor-mobile.png"), full_page=True)
    reference.close()
    page.set_viewport_size({"width": 1440, "height": 1050})

    # Select both real MP3 attachments via WordPress's native media picker.
    # The post title, embedded song title and filename are deliberately different.
    click_action(page, "media")
    choose_media(page, TAGGED, UNTAGGED)
    expect(rows).to_have_count(4)
    expect(rows.nth(2).locator('[data-djroxyplayer-field="title_override"]')).to_have_value("Embedded fixture title")
    expect(rows.nth(2).locator('[data-djroxyplayer-field="artist_override"]')).to_have_value("Embedded fixture artist")
    expect(rows.nth(3).locator('[data-djroxyplayer-field="title_override"]')).to_have_value("ci-untagged.mp3")

    with page.expect_navigation(wait_until="load", timeout=30000):
        page.get_by_role("button", name="Save Playlist", exact=True).first.click()
    expect(page.locator("[data-djroxyplayer-notice]")).to_contain_text("Playlist saved", timeout=15000)
    expect(page.locator("[data-djroxyplayer-notice]")).to_be_visible()
    assert not errors, errors
    expect(rows).to_have_count(4)
    expect(rows.nth(2).locator('[data-djroxyplayer-field="title_override"]')).to_have_value("Embedded fixture title")
    expect(rows.nth(3).locator('[data-djroxyplayer-field="title_override"]')).to_have_value("ci-untagged.mp3")
    tagged_title = rows.nth(2).locator('[data-djroxyplayer-field="title_override"]')
    tagged_title.fill("Manual MP3 title")
    tagged_title.press("Enter")
    expect(rows.nth(1).locator('[data-djroxyplayer-field="title_override"]')).to_have_value("Edited native title")
    expect(rows.nth(1).locator('[data-djroxyplayer-field="artist_override"]')).to_have_value("Edited artist")
    expect(rows.nth(1).locator(".djroxyplayer-record-label img")).to_be_visible()
    click_action(page, "artwork", rows.nth(1))
    restore = page.locator(".media-modal").get_by_role("button", name="Restore original artwork")
    expect(restore).to_be_visible(timeout=10000)
    restore.click()
    expect(page.locator(".media-modal")).not_to_be_visible()
    expect(rows.nth(1).locator(".djroxyplayer-record-label img")).to_have_count(0)
    with page.expect_navigation(wait_until="load", timeout=30000):
        page.get_by_role("button", name="Save Playlist", exact=True).first.click()
    expect(page.locator("[data-djroxyplayer-notice]")).to_contain_text("Playlist saved", timeout=15000)

    expect(rows).to_have_count(4)
    expect(rows.nth(2).locator('[data-djroxyplayer-field="title_override"]')).to_have_value("Manual MP3 title")
    expect(rows.nth(3).locator('[data-djroxyplayer-field="title_override"]')).to_have_value("ci-untagged.mp3")
    expect(rows.nth(1).locator(".djroxyplayer-record-label img")).to_have_count(0)
    page.goto(ADMIN)
    expect(page.locator(".djroxyplayer-playlist-link")).to_have_text("CI Native Playlist")
    page.screenshot(path=str(OUT / f"{BROWSER}-overview.png"), full_page=True)
    click_action(page, "duplicate")
    expect(page.locator(".djroxyplayer-playlist-link")).to_have_count(2, timeout=15000)
    click_action(page, "delete")
    delete = page.locator("[data-djroxyplayer-delete]")
    expect(delete).to_be_visible()
    delete.get_by_role("button", name="Cancel").click()
    expect(page.locator(".djroxyplayer-playlist-link")).to_have_count(2)
    click_action(page, "delete")
    delete.get_by_role("button", name="Delete Playlist", exact=True).click()
    expect(page.locator(".djroxyplayer-playlist-link")).to_have_count(1, timeout=15000)

    # Keep the error gate strict for all manager pages. Inspect unrelated pages
    # in separate tabs so their own background requests cannot race navigation.
    assert not errors, errors
    admin_probe = page.context.new_page()
    admin_probe.goto(BASE + "/wp-admin/plugins.php")
    expect(admin_probe.locator("#the-list")).to_be_visible()
    assert admin_probe.locator("#djroxyplayer-playlists-css,#djroxyplayer-playlists-js").count() == 0
    public_probe = browser.new_page()
    public_probe.goto(BASE)
    assert public_probe.locator("#djroxyplayer-playlists-css,#djroxyplayer-playlists-js").count() == 0
    assert not errors, errors
    # Toggle one launcher in the native block inspector and save the post.
    # The second launcher represents an existing block without the new attribute.
    launcher_id = os.environ["RP_CI_LAUNCHER_PAGE"]
    editor_url = f"{BASE}/wp-admin/post.php?post={launcher_id}&action=edit"
    editor = context.new_page()

    def select_launcher(index):
        editor.wait_for_function("""() => wp.data.select('core/block-editor')?.getBlocks()
            .filter(block => block.name === 'djroxyplayer/popout-player').length === 2""")
        editor.evaluate("""index => {
            wp.data.dispatch('core/preferences').set('core/edit-post', 'welcomeGuide', false);
            const block = wp.data.select('core/block-editor').getBlocks()[index];
            wp.data.dispatch('core/block-editor').selectBlock(block.clientId);
            wp.data.dispatch('core/interface').enableComplementaryArea('core/edit-post', 'edit-post/block');
        }""", index)

    editor.goto(editor_url, wait_until="domcontentloaded")
    select_launcher(0)
    status_checkbox = editor.get_by_role("checkbox", name="Show pop-out status messages", exact=True)
    expect(status_checkbox).to_be_checked()
    status_checkbox.uncheck()
    expect(status_checkbox).not_to_be_checked()
    editor.evaluate("() => wp.data.dispatch('core/editor').savePost()")
    editor.reload(wait_until="domcontentloaded")
    select_launcher(0)
    expect(status_checkbox).not_to_be_checked()
    select_launcher(1)
    expect(status_checkbox).to_be_checked()
    editor.close()

    launcher_page = browser.new_page(viewport={"width": 900, "height": 700})
    launcher_page.goto(f"{BASE}/?page_id={launcher_id}")
    launchers = launcher_page.locator("[data-djroxyplayer-launcher]")
    expect(launchers).to_have_count(2)
    quiet, default = launchers.nth(0), launchers.nth(1)
    quiet_status = quiet.get_by_role("status")
    expect(quiet.get_by_role("button")).to_be_enabled()
    quiet_height = quiet.bounding_box()["height"]
    with launcher_page.expect_popup(timeout=15000) as opened:
        quiet.get_by_role("button").click()
    popup = opened.value
    expect(popup.locator(".djroxyplayer-track-title")).not_to_be_empty(timeout=20000)
    popup.close()

    launcher_page.evaluate("window.open = () => null")
    quiet.get_by_role("button").click()
    expect(quiet_status).to_contain_text("Your browser blocked the pop-out.")
    expect(quiet_status).to_have_css("clip-path", "inset(50%)")
    assert quiet.bounding_box()["height"] == quiet_height
    default.get_by_role("button").click()
    default_status = default.get_by_role("status")
    expect(default_status).to_contain_text("Your browser blocked the pop-out.")
    expect(default_status).to_have_css("clip-path", "none")
    expect(default_status).to_be_visible()
    browser.close()
    print(f"{BROWSER}: native media, persistence, mixed sources, restore artwork, ordering, deletion, reference geometry, responsive layout and isolation passed.")
