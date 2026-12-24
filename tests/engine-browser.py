"""Real WordPress engine, generated audio, baseline geometry and pop-out regression."""
import json
import os
import re
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "test-results"
BASE = "http://127.0.0.1:8080"
BROWSER = os.environ.get("RP_CI_BROWSER", "chromium")
FIXTURES = Path(os.environ["RP_CI_FIXTURE_DIR"])
ENGINE = BASE + "/?page_id=" + os.environ["RP_CI_ENGINE_PAGE"]
PREFIX = ".djroxyplayer-"
ASSETS = BASE + "/wp-content/plugins/djroxyplayer-lite/assets/"
VERSION = json.loads((ROOT / "config/contract.json").read_text())["RELEASE_VERSION"]
# Every dynamic import must resolve the already mounted module instance.
ASSET_ARGS = {"asset": ASSETS, "version": VERSION}


def button(scope, action):
    return scope.locator(f'[data-djroxyplayer-action="{action}"]').first


def audio(scope):
    return scope.locator("audio").first


def wait_audio(scope, expression, timeout=15000):
    audio(scope).evaluate("(el) => { if (!el) throw Error('Missing audio'); }")
    scope.page.wait_for_function(
        """([selector,expression]) => {
            const elements = document.querySelectorAll(selector);
            const el = elements[0];
            return !!el && (expression === 'playing' ? !el.paused && el.currentTime > .1 :
                expression === 'ready' ? el.readyState >= 1 && Number.isFinite(el.duration) :
                expression === 'paused' ? el.paused : false);
        }""",
        arg=[scope.locator("audio").first.evaluate("""el => {
            const root = el.closest('[data-djroxyplayer-engine],[data-djroxyplayer-window]');
            if (!root.id) root.id = 'rpci-scope-' + Math.random().toString(36).slice(2);
            return '#' + root.id + ' audio';
        }"""), expression], timeout=timeout)


def wait_position(scope, seconds, tolerance=.35):
    audio(scope).evaluate("""(el, args) => new Promise((resolve,reject) => {
        const deadline=performance.now()+5000;
        const check=()=>{
            if(!el.seeking&&Math.abs(el.currentTime-args[0])<args[1])resolve();
            else if(performance.now()>deadline)reject(new Error(`Seek expected ${args[0]}, received ${el.currentTime}; seekable ranges ${el.seekable.length}`));
            else setTimeout(check,25);
        };check();
    })""", [seconds,tolerance])


def seek(scope, seconds):
    slider = scope.locator(PREFIX + "seek")
    slider.evaluate("""(input,seconds) => {
        const a = input.closest('.djroxyplayer-player').querySelector('audio');
        input.value = Math.round(seconds / a.duration * 1000);
        input.dispatchEvent(new Event('input',{bubbles:true}));
    }""", seconds)
    expect(slider).to_be_enabled()
    wait_position(scope,seconds)


def vinyl_point(art, degrees):
    # A rotated square's bounding box grows, but its inscribed vinyl does not.
    # Measure the actual untransformed disc diameter. Use viewport coordinates
    # rather than Playwright's transformed relative hover positions.
    return art.evaluate("""(el,degrees)=>{
        const rect=el.getBoundingClientRect();
        const radius=Math.min(el.offsetWidth,el.offsetHeight)*.39;
        const angle=degrees*Math.PI/180;
        const x=rect.left+rect.width/2+radius*Math.cos(angle);
        const y=rect.top+rect.height/2+radius*Math.sin(angle);
        return {x,y,hit:el.contains(document.elementFromPoint(x,y)),
            width:rect.width,diameter:el.offsetWidth};
    }""",degrees)


def vinyl_down(scope, angle=0):
    art=scope.locator(PREFIX+"art")
    art.scroll_into_view_if_needed()
    point=vinyl_point(art,angle)
    assert point["hit"], ("Vinyl pointer is outside the actual disc", point)
    scope.page.mouse.move(point["x"],point["y"])
    scope.page.mouse.down()
    try:
        expect(scope.locator(PREFIX+"player")).to_have_class(re.compile("djroxyplayer-is-scratching"),timeout=5000)
    except Exception:
        scope.page.mouse.up()
        raise
    return art


def drag_vinyl_arc(scope, first, last):
    art=vinyl_down(scope,first)
    try:
        # Another player may own the one scratch cache. Wait for real samples.
        expect(scope.locator(PREFIX+"live-message")).to_have_text("",timeout=25000)
        direction=10 if first<last else -10
        for degrees in range(first+direction,last+(1 if direction>0 else -1),direction):
            point=vinyl_point(art,degrees)
            scope.page.mouse.move(point["x"],point["y"])
            scope.page.wait_for_timeout(12)
    finally:
        scope.page.mouse.up()
    expect(scope.locator(PREFIX+"player")).not_to_have_class(re.compile("djroxyplayer-is-scratching"))


def click_play(scope):
    button(scope, "play").click()
    wait_audio(scope, "playing")


def wait_wave(scope):
    expect(scope.locator(".djroxyplayer-wave-idle rect")).to_have_count(180, timeout=30000)
    heights = scope.locator(".djroxyplayer-wave-idle rect").evaluate_all("els => els.map(el=>Number(el.getAttribute('height')))")
    assert max(heights) - min(heights) > 5, "Generated recording did not yield a real varied waveform"


def geometry(page, selector, prop):
    return page.locator(selector).first.evaluate("(el,p)=>getComputedStyle(el)[p]", prop)


INIT = """
window.__rpciGrains = [];
window.__rpciMessages = [];
window.addEventListener('message', event => {
    if (event.data?.channel === 'djroxyplayer-lite/v1') {
        window.__rpciMessages.push({type:event.data.type,id:event.data.id,state:event.data.state});
    }
});
// Observe the actual native source instance. Some engines implement start()
// on a different prototype, and a fixed sample count depends on device rate.
const AudioCtx = window.AudioContext || window.webkitAudioContext;
if (AudioCtx) {
    const audioProto = AudioCtx.prototype;
    const createSource = audioProto.createBufferSource;
    audioProto.createBufferSource = function(...args) {
        const ctx = this, source = createSource.apply(this,args), start = source.start;
        source.start = function(...args) {
            const result = start.apply(this,args);
            const buffer = this.buffer;
            if(buffer && buffer.duration >= .009 && buffer.duration <= .056) {
                const data = buffer.getChannelData(0);
                let min = Infinity, max = -Infinity;
                for(const x of data){min=Math.min(min,x);max=Math.max(max,x);}
                window.__rpciGrains.push({min,max,samples:data.length,rate:buffer.sampleRate,state:ctx.state});
            }
            return result;
        };
        return source;
    };
}
"""

with sync_playwright() as playwright:
    browser = getattr(playwright, BROWSER).launch()
    if BROWSER == "firefox":
        # Verify the runner has a working realtime output device before
        # attributing a suspended context to player code. No API is mocked.
        probe = browser.new_page()
        probe.set_content("""<button id="probe">Start audio</button><script>
            document.querySelector('#probe').addEventListener('click',async()=>{
                try {
                    const ctx = new AudioContext();
                    window.rpciNativeAudio = ctx;
                    const oscillator = ctx.createOscillator();
                    const gain = ctx.createGain();
                    gain.gain.value=.001;
                    oscillator.connect(gain);gain.connect(ctx.destination);
                    oscillator.start();
                    await ctx.resume();
                } catch(error) { window.rpciAudioError = String(error); }
            });
        </script>""")
        probe.locator("#probe").click()
        try:
            probe.wait_for_function(
                "()=>window.rpciNativeAudio?.state==='running'&&window.rpciNativeAudio.currentTime>.1",
                timeout=15000)
        except Exception as error:
            diagnostic = probe.evaluate("()=>({state:window.rpciNativeAudio?.state,time:window.rpciNativeAudio?.currentTime,error:window.rpciAudioError})")
            raise AssertionError(f"Native Firefox CI audio output not running: {diagnostic}") from error
        finally:
            probe.close()
        print("Firefox native realtime audio output and advancing clock verified.",flush=True)
    context = browser.new_context(viewport={"width":1440,"height":1080})
    context.add_init_script(INIT)
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: (errors.append(str(error)), print("Engine browser error:", error, flush=True)))
    page.goto(ENGINE)
    roots = page.locator("[data-djroxyplayer-engine]")
    expect(roots).to_have_count(2)
    single, playlist = roots.nth(0), roots.nth(1)
    expect(single.locator(PREFIX+"track-title")).to_have_text("Approved test tone",timeout=20000)
    expect(playlist.locator(PREFIX+"track-row")).to_have_count(4)
    wait_audio(single,"ready")
    expect(single.locator(".djroxyplayer-art-cover img")).to_be_visible(timeout=10000)
    single.scroll_into_view_if_needed()
    wait_wave(single)
    assert page.locator('script[type="module"][src*="/assets/engine.js"]').count()==1
    assert page.locator("#djroxyplayer-engine-css").count()==1

    # Compare computed geometry against the exact locked HTML, not recreated styles.
    reference=browser.new_page(viewport={"width":1440,"height":1080})
    reference.goto((ROOT/"roxy-player-base.html").as_uri())
    expect(reference.locator("#single-player .art")).to_be_visible()
    width=single.locator(PREFIX+"player").bounding_box()["width"]
    reference.locator("#single-player").evaluate("(el,w)=>{el.style.width=w+'px';el.style.maxWidth='none';}",width)
    reference.locator("#single-files").set_input_files(str(FIXTURES/"ci-engine.wav"))
    expect(reference.locator("#single-player .wave-idle rect")).to_have_count(180,timeout=30000)
    for actual, baseline, prop in [
        ("player",".player","borderTopLeftRadius"),
        ("player-main",".player-main","paddingTop"),
        ("art",".art","width"),
        ("wave-wrap",".wave-wrap","height"),
        ("play-primary",".play-primary","width"),
        ("control-bar",".control-bar","minHeight"),
        ("player",".player","backgroundColor"),
    ]:
        a=single.locator(PREFIX+actual).evaluate("(el,p)=>getComputedStyle(el)[p]",prop)
        b=geometry(reference,"#single-player "+baseline if baseline!=".player" else "#single-player",prop)
        assert a==b, (actual,prop,a,b)
    single.screenshot(path=str(OUT/f"{BROWSER}-engine-single.png"))
    reference.locator("#single-player").screenshot(path=str(OUT/f"{BROWSER}-baseline-single.png"))

    # Media Library playback is genuine; native time advances, seek and jumps work.
    click_play(single)
    button(single,"play").click()
    wait_audio(single,"paused")
    seek(single,1)
    button(single,"forward").click()
    wait_position(single,11,.3)
    button(single,"back").click()
    wait_position(single,1,.5)
    volume=single.locator(PREFIX+"volume")
    volume.evaluate("el=>{el.value=.35;el.dispatchEvent(new Event('input',{bubbles:true}));}")
    assert abs(audio(single).evaluate("el=>el.volume")-.35)<.02
    button(single,"volume").click()
    assert audio(single).evaluate("el=>el.muted")
    button(single,"volume").click()
    assert not audio(single).evaluate("el=>el.muted")
    button(single,"repeat").click()
    expect(button(single,"repeat")).to_have_attribute("aria-pressed","true")
    button(single,"repeat").click()

    # Real ID3 cover/title/artist from the generated MP3, plus parser version regressions.
    tags=page.evaluate("""async ({asset,version})=>{
        const m=await import(asset+'engine-media.js?ver='+version);
        const config=JSON.parse(document.querySelectorAll('[data-djroxyplayer-config]')[1].textContent);
        const file=new File([await (await fetch(config.tracks[0].src)).blob()],'fixture.mp3',{type:'audio/mpeg'});
        const meta=await m.readMP3Metadata(file);
        const enc=new TextEncoder(), text=Array.from(enc.encode('ID3 test'));
        const ss=n=>[(n>>21)&127,(n>>14)&127,(n>>7)&127,n&127];
        const be=(n,len)=>Array.from({length:len},(_,i)=>(n>>((len-1-i)*8))&255);
        const variants=[];
        for(const v of [2,3,4]){
            const data=[0,...text];
            const frame=[...enc.encode(v===2?'TT2':'TIT2'),...(v===2?be(data.length,3):v===3?be(data.length,4):ss(data.length)),...(v===2?[]:[0,0]),...data];
            const blob=new File([new Uint8Array([73,68,51,v,0,0,...ss(frame.length),...frame])],'tag.mp3',{type:'audio/mpeg'});
            variants.push((await m.readMP3Metadata(blob)).metadataTitle);
        }
        const tail=new Uint8Array(128);tail.set(enc.encode('TAG'));tail.set(enc.encode('Legacy title'),3);tail.set(enc.encode('Legacy artist'),33);
        const legacy=await m.readMP3Metadata(new File([tail],'v1.mp3',{type:'audio/mpeg'}));
        return {title:meta.metadataTitle,artist:meta.metadataArtist,cover:meta.coverBlob?.type,variants,legacy:legacy.metadataTitle,unsafe:m.safeUrl('javascript:alert(1)')};
    }""",ASSET_ARGS)
    assert tags["title"]=="Embedded fixture title" and tags["artist"]=="Embedded fixture artist",tags
    assert tags["cover"]=="image/png" and tags["variants"]==["ID3 test"]*3 and tags["legacy"]=="Legacy title" and tags["unsafe"]=="",tags

    # Scratching produces actual non-silent PCM grains, with signed angular seek.
    # The reference document is in a separate tab. Real mouse gestures must
    # target the foreground tab rather than merely the last inspected document.
    page.bring_to_front()
    single.scroll_into_view_if_needed()
    seek(single,4)
    art=single.locator(PREFIX+"art")
    art.scroll_into_view_if_needed()
    drag_vinyl_arc(single,0,90)
    assert audio(single).evaluate("el=>el.paused")
    wait_position(single,4.7)
    assert page.evaluate("window.__rpciGrains.some(g=>g.state==='running'&&g.max-g.min>.001)"),("No running native scratch PCM source", page.evaluate("window.__rpciGrains"), page.evaluate("async ({asset,version})=>(await import(asset+'engine-media.js?ver='+version)).audioContext().state", ASSET_ARGS))
    grain_count=page.evaluate("window.__rpciGrains.length")
    drag_vinyl_arc(single,90,0)
    wait_position(single,4)
    assert page.evaluate("count=>window.__rpciGrains.slice(count).some(g=>g.state==='running'&&g.max-g.min>.001)",grain_count),("No running native reverse scratch PCM source", page.evaluate("window.__rpciGrains"))
    print(f"{BROWSER}: forward and reverse physical vinyl scratch and PCM verified.",flush=True)
    click_play(single)
    art.focus()
    art.press("ArrowRight")
    assert not audio(single).evaluate("el=>el.paused")

    # Selecting another player pauses the embedded source; URL playback and
    # CORS-restricted native audio remain functional without fabricated peaks.
    playlist.scroll_into_view_if_needed()
    button(playlist,"next").click()
    expect(playlist.locator(PREFIX+"track-title")).to_have_text("Direct URL tone")
    wait_audio(playlist,"ready")
    click_play(playlist)
    wait_audio(single,"paused")
    button(playlist,"play").click()
    button(playlist,"next").click()
    expect(playlist.locator(PREFIX+"track-title")).to_have_text("CORS restricted tone")
    wait_audio(playlist,"ready")
    click_play(playlist)
    expect(playlist.locator(".djroxyplayer-wave-idle rect")).to_have_count(0)
    expect(playlist.locator(PREFIX+"status")).to_have_text("Progress only",timeout=20000)
    button(playlist,"play").click()
    button(playlist,"next").click()
    expect(playlist.locator(PREFIX+"track-title")).to_have_text("Long test tone")
    wait_audio(playlist,"ready")
    assert audio(playlist).evaluate("el=>el.duration")>360
    seek(playlist,20)
    before_long=audio(playlist).evaluate("el=>el.currentTime")
    long_art=vinyl_down(playlist)
    try:
        expect(playlist.locator(PREFIX+"live-message")).to_contain_text("Vinyl seeking still works.")
        for degrees in range(10,91,10):
            point=vinyl_point(long_art,degrees)
            page.mouse.move(point["x"],point["y"])
    finally:
        page.mouse.up()
    assert audio(playlist).evaluate("el=>el.paused")
    wait_position(playlist,before_long+.7)
    print(f"{BROWSER}: mixed-source playback, CORS fallback and long-track vinyl seek verified.",flush=True)
    button(playlist,"prev").click()
    button(playlist,"prev").click()
    expect(playlist.locator(PREFIX+"track-title")).to_have_text("Direct URL tone")
    button(playlist,"shuffle").click()
    expect(button(playlist,"shuffle")).to_have_attribute("aria-pressed","true")
    button(playlist,"shuffle").click()

    # Appearance stays local; baseline light palette and geometry are preserved.
    page.evaluate("""async ({asset,version})=>{
        const m=await import(asset+'engine.js?ver='+version);
        const root=document.querySelector('[data-djroxyplayer-engine]');
        const cfg=JSON.parse(root.querySelector('[data-djroxyplayer-config]').textContent);
        m.mountPlayer(root,{...cfg,appearance:{theme:'light',accent:'#ff865e',waveStyle:'rounded',waveHeight:84,cornerRadius:28,showArtwork:false,showBranding:true}});
    }""",ASSET_ARGS)
    expect(single.locator(PREFIX+"art")).not_to_be_visible()
    expect(single.locator(PREFIX+"credit")).to_be_visible()
    # The approved color transition lasts 160ms. Assert the exact final
    # computed colors, not an arbitrary intermediate animation frame.
    expect(single.locator(PREFIX+"player")).to_have_css("background-color","rgb(255, 255, 255)")
    expect(playlist.locator(PREFIX+"player")).to_have_css("background-color","rgb(23, 25, 29)")
    single.screenshot(path=str(OUT/f"{BROWSER}-engine-light.png"))
    page.evaluate("""async ({asset,version})=>{
        const m=await import(asset+'engine.js?ver='+version);
        const root=document.querySelector('[data-djroxyplayer-engine]');
        m.mountPlayer(root,JSON.parse(root.querySelector('[data-djroxyplayer-config]').textContent));
    }""",ASSET_ARGS)
    page.set_viewport_size({"width":390,"height":844})
    reference.set_viewport_size({"width":390,"height":844})
    width=single.locator(PREFIX+"player").bounding_box()["width"]
    reference.locator("#single-player").evaluate("(el,w)=>{el.style.width=w+'px';}",width)
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+2"),"Mobile document overflows"
    # RP-08.2 explicitly approved container-based compact and micro layouts.
    # Preserve exact original mobile geometry outside the compact threshold.
    content_width=single.locator(PREFIX+"player").evaluate("el=>el.clientWidth-parseFloat(getComputedStyle(el).paddingLeft)-parseFloat(getComputedStyle(el).paddingRight)")
    if content_width>360:
        for actual, baseline, prop in [("art",".art","width"),("wave-wrap",".wave-wrap","height")]:
            assert single.locator(PREFIX+actual).evaluate("(el,p)=>getComputedStyle(el)[p]",prop)==geometry(reference,"#single-player "+baseline,prop)
    else:
        expect(single.locator(PREFIX+"art")).not_to_be_visible()
        expect(single.locator(PREFIX+"wave-wrap")).to_have_css("height", "36px" if content_width<240 else "52px")
        for control in ("play","popout","volume"):
            expect(button(single,control)).to_be_visible()
        expect(single.locator(PREFIX+"seek")).to_be_enabled()
    for target_width in (300,220,150):
        single.evaluate("(el,w)=>el.style.width=w+'px'", target_width)
        expect(single.locator(PREFIX+"art")).not_to_be_visible()
        for control in ("play","popout","volume"):
            expect(button(single,control)).to_be_visible()
        expect(single.locator(PREFIX+"seek")).to_be_enabled()
        expect(single.locator(PREFIX+"volume")).to_be_visible()
        assert single.locator(PREFIX+"player").evaluate("el=>el.scrollWidth<=el.clientWidth+2"), "Narrow player overflows"
    single.evaluate("el=>el.style.removeProperty('width')")
    single.screenshot(path=str(OUT/f"{BROWSER}-engine-mobile.png"))
    reference.close()
    page.set_viewport_size({"width":1440,"height":1080})

    # No scoped stylesheet rule affects an element outside the owned wrapper.
    other=page.locator("#rpci-unrelated")
    before=other.evaluate("el=>[getComputedStyle(el).width,getComputedStyle(el).backgroundColor,getComputedStyle(el).borderRadius]")
    page.evaluate("document.querySelector('#djroxyplayer-engine-css').disabled=true")
    after=other.evaluate("el=>[getComputedStyle(el).width,getComputedStyle(el).backgroundColor,getComputedStyle(el).borderRadius]")
    assert before==after,"Engine CSS escaped its root"
    page.evaluate("document.querySelector('#djroxyplayer-engine-css').disabled=false")

    # Actual independent window, handover/blocked fallback, same-source focus,
    # different source replacement and opener closure.
    single.scroll_into_view_if_needed()
    wait_audio(single,"ready")
    seek(single,3)
    click_play(single)
    with page.expect_popup(timeout=15000) as opened:
        button(single,"popout").click()
    popup=opened.value
    popup.on("pageerror",lambda error:(errors.append(str(error)),print("Popout error:",error,flush=True)))
    popup.wait_for_load_state("domcontentloaded")
    popup.set_viewport_size({"width":460,"height":670})
    deck=popup.locator("[data-djroxyplayer-window]")
    expect(deck.locator(PREFIX+"track-title")).to_have_text("Approved test tone",timeout=20000)
    wait_audio(deck,"ready")
    # Verify the actual current independent receiver and its native assets.
    assert popup.locator('script[type="module"][src*="/assets/engine.js"]').count()==1
    assert popup.locator("#djroxyplayer-engine-css").count()==1
    assert popup.locator('[data-djroxyplayer-load],[data-djroxyplayer-files],input[type="file"]').count()==0
    assert popup.locator('script[type="module"][src*="/assets/engine.js"]').get_attribute("src").endswith("engine.js?ver="+VERSION)
    # Autoplay may be blocked. Never stop the source before real receiver play.
    popup.wait_for_function("""()=>{
        const a=document.querySelector('audio'),m=document.querySelector('.djroxyplayer-live-message');
        return a&&!a.paused&&a.currentTime>0||m?.textContent.includes('Press Play');
    }""",timeout=20000)
    if audio(deck).evaluate("el=>el.paused"):
        assert not audio(single).evaluate("el=>el.paused"),"Source stopped before receiving playback"
        click_play(deck)
    wait_audio(single,"paused")
    expect(single.locator(PREFIX+"live-message")).to_contain_text("Opened in DJRoxy Player",timeout=15000)
    assert not audio(deck).evaluate("el=>el.paused")
    assert audio(deck).evaluate("el=>el.currentTime")>=2.8
    assert popup.evaluate("""()=>{const transfers=window.__rpciMessages.filter(m=>m.type==='transfer');return transfers.length>0&&transfers.every(m=>m.state.tracks.length>0&&m.state.tracks.every(t=>!('url' in t)&&!('embeddedUrl' in t)&&!String(t.src||'').startsWith('blob:')));}""")
    popup.screenshot(path=str(OUT/f"{BROWSER}-engine-popout.png"))
    slider = deck.locator(PREFIX+"volume")
    desktop_slider = slider.bounding_box()
    assert desktop_slider["width"] == 60 and desktop_slider["height"] == 3, desktop_slider
    mute = button(deck,"volume")
    mute.click()
    assert audio(deck).evaluate("el=>el.muted&&!el.paused")
    mute.click()
    assert audio(deck).evaluate("el=>!el.muted&&!el.paused")
    popup.set_viewport_size({"width":320,"height":740})
    mobile_slider = slider.bounding_box()
    expect(mute).to_have_css("width","44px")
    mute_target = mute.bounding_box()
    assert mobile_slider["width"] >= 44, mobile_slider
    assert min(mobile_slider["height"],mute_target["width"],mute_target["height"]) >= 44
    assert deck.locator(PREFIX+"control-bar").evaluate("el=>el.scrollWidth<=el.clientWidth+1")
    slider.press("Home")
    assert audio(deck).evaluate("el=>el.volume") == 0
    mute.click()
    assert audio(deck).evaluate("el=>el.volume>0&&!el.muted&&!el.paused")
    slider.click(position={"x":mobile_slider["width"]/3,"y":mobile_slider["height"]/2})
    chosen_volume = audio(deck).evaluate("el=>el.volume")
    assert .2 < chosen_volume < .5, chosen_volume
    mute.click()
    assert audio(deck).evaluate("el=>el.muted&&!el.paused")
    mute.click()
    assert audio(deck).evaluate("el=>!el.muted&&!el.paused")
    assert audio(deck).evaluate("el=>el.volume") == chosen_volume
    popup.set_viewport_size({"width":460,"height":670})
    before=audio(deck).evaluate("el=>el.currentTime")
    button(single,"popout").click()
    expect(single.locator(PREFIX+"live-message")).to_contain_text("Opened in DJRoxy Player",timeout=15000)
    assert audio(deck).evaluate("el=>el.currentTime")>=before
    assert not audio(deck).evaluate("el=>el.paused")

    # Transfer a paused playlist; only its own list may scroll at compact height.
    playlist.scroll_into_view_if_needed()
    wait_audio(playlist,"ready")
    assert audio(playlist).evaluate("el=>el.paused")
    button(playlist,"popout").click()
    expect(deck.locator(PREFIX+"collection-name")).to_have_text("Engine collection",timeout=20000)
    wait_audio(deck,"ready")
    expect(playlist.locator(PREFIX+"live-message")).to_contain_text("Opened in DJRoxy Player",timeout=15000)
    assert audio(deck).evaluate("el=>el.paused")
    popup.set_viewport_size({"width":460,"height":390})
    tracklist=deck.locator(PREFIX+"track-list")
    assert tracklist.evaluate("el=>el.scrollHeight>el.clientHeight"),"Compact playlist does not scroll independently"
    fixed=deck.locator(PREFIX+"control-bar").bounding_box()["y"]
    tracklist.evaluate("el=>el.scrollTop=el.scrollHeight")
    assert abs(deck.locator(PREFIX+"control-bar").bounding_box()["y"]-fixed)<1
    popup.screenshot(path=str(OUT/f"{BROWSER}-engine-popout-compact.png"))

    # Reject forged messages with incorrect origin or sender.
    popup.evaluate("""()=>{
        const last=window.__rpciMessages.filter(m=>m.type==='transfer').at(-1);
        for(const [origin,source] of [['https://unrelated.example',window.opener],[location.origin,window]]) {
            window.dispatchEvent(new MessageEvent('message',{origin,source,data:{channel:'djroxyplayer-lite/v1',type:'appearance',id:last.id,appearance:{theme:'light'}}}));
        }
    }""")
    assert deck.evaluate("el=>el.style.getPropertyValue('--djroxyplayer-player-bg')")=="#17191d"
    expect(deck.locator(PREFIX+"player")).to_have_css("background-color","rgb(23, 25, 29)")
    click_play(deck)
    before=audio(deck).evaluate("el=>el.currentTime")
    page.close()
    popup.wait_for_function("before=>{const a=document.querySelector('audio');return a&&!a.paused&&a.currentTime>before+.25;}",arg=before,timeout=10000)
    button(deck,"play").click()
    wait_audio(deck,"paused")
    assert not errors, errors
    # The receiver has no public data; unrelated public pages do not load the engine.
    other_page=context.new_page()
    other_page.goto(BASE)
    assert other_page.locator("#djroxyplayer-engine-css,script[src*='/assets/engine.js']").count()==0
    # Simulate the native volume setter being ignored, including a handover
    # already at the browser's default volume. Native playback and mute stay real.
    mobile = browser.new_context(viewport={"width":320,"height":740},has_touch=True)
    mobile.add_init_script("""Object.defineProperty(HTMLMediaElement.prototype,'volume',{
        ...Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype,'volume'),
        set() {}
    });""")
    phone_page = mobile.new_page()
    phone_page.goto(ENGINE)
    phone_source = phone_page.locator("[data-djroxyplayer-engine]").first
    with phone_page.expect_popup(timeout=15000) as opened:
        button(phone_source,"popout").click()
    phone_window = opened.value
    phone_window.set_viewport_size({"width":320,"height":740})
    phone = phone_window.locator("[data-djroxyplayer-window]")
    expect(phone.locator(PREFIX+"track-title")).to_have_text("Approved test tone",timeout=20000)
    expect(phone.locator(PREFIX+"volume")).to_have_attribute("hidden","")
    expect(phone.locator(PREFIX+"volume")).not_to_be_visible()
    hint = phone.locator(PREFIX+"device-volume-hint")
    expect(hint).to_be_hidden()
    phone_mute = button(phone,"volume")
    expect(phone_mute).to_have_accessible_description(hint.text_content())
    expect(phone_mute).to_have_accessible_name("Mute")
    click_play(phone)
    phone_mute.tap()
    expect(phone_mute).to_have_accessible_name("Unmute")
    assert audio(phone).evaluate("el=>el.muted&&!el.paused")
    phone_mute.tap()
    assert audio(phone).evaluate("el=>!el.muted&&!el.paused")
    assert phone.locator(PREFIX+"control-bar").evaluate("el=>el.scrollWidth<=el.clientWidth+1")
    mobile.close()

    # An Apple mobile browser can report successful volume writes even when
    # actual output stays fixed. Keep the native setter here to cover that case.
    iphone = browser.new_context(viewport={"width":390,"height":680},has_touch=True,
                                 user_agent=playwright.devices["iPhone 13"]["user_agent"])
    iphone_page = iphone.new_page()
    iphone_page.goto(ENGINE)
    inline_playlist = iphone_page.locator("[data-djroxyplayer-engine]").nth(1)
    inline_playlist.evaluate("(el)=>{el.style.width='340px';}")
    expect(inline_playlist.locator(PREFIX+"volume")).to_be_visible()
    inline_playlist.locator(PREFIX+"volume").evaluate("""el=>{
        el.valueAsNumber=.35;
        el.dispatchEvent(new Event('input',{bubbles:true}));
    }""")
    assert .3 < audio(inline_playlist).evaluate("el=>el.volume") < .4
    with iphone_page.expect_popup(timeout=15000) as opened:
        button(inline_playlist,"popout").click()
    iphone_window = opened.value
    iphone_window.set_viewport_size({"width":390,"height":680})
    iphone_deck = iphone_window.locator("[data-djroxyplayer-window]")
    expect(iphone_deck.locator(PREFIX+"collection-name")).to_have_text("Engine collection",timeout=20000)
    expect(iphone_deck.locator(PREFIX+"volume")).to_have_attribute("hidden","")
    iphone_mute = button(iphone_deck,"volume")
    expect(iphone_mute).to_be_visible()
    for control in ("prev","next","shuffle","repeat"):
        expect(button(iphone_deck,control)).to_be_visible()
        assert abs(button(iphone_deck,control).evaluate("el=>el.getBoundingClientRect().y+el.offsetHeight/2") -
                   iphone_mute.evaluate("el=>el.getBoundingClientRect().y+el.offsetHeight/2")) < 1
    iphone_list = iphone_deck.locator(PREFIX+"track-list")
    list_height = iphone_list.bounding_box()["height"]
    row_height = iphone_list.locator(PREFIX+"track-row").first.bounding_box()["height"]
    assert list_height >= 3 * row_height, (list_height,row_height)
    button(iphone_deck,"next").click()
    expect(iphone_deck.locator(PREFIX+"track-title")).to_have_text("Direct URL tone")
    click_play(iphone_deck)
    iphone_mute.tap()
    assert audio(iphone_deck).evaluate("el=>el.muted&&!el.paused")
    iphone_mute.tap()
    assert audio(iphone_deck).evaluate("el=>!el.muted&&!el.paused")
    iphone.close()
    browser.close()
    print(f"{BROWSER}: real audio, waveform, PCM scratch, ID3, baseline geometry, instance isolation, CORS fallback and independent handover passed.",flush=True)
