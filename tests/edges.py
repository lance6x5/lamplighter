"""Checks the awkward cases, then plays the whole city: storage, silence, lost graphics, rotation, unlocks, speed. Usage: python tests/edges.py [cases|city|speed]"""
import sys
from serve import serve
from playwright.sync_api import sync_playwright

fails = []
part = sys.argv[1] if len(sys.argv) > 1 else ''
def check(name, ok, note=""):
    print(("ok   " if ok else "FAIL ") + name + (f"  [{note}]" if note else ""))
    if not ok: fails.append(name)

LOSE = "lamplighter.state.p.gliding = true; lamplighter.state.hush = 0.001"
FPS = "() => new Promise(r => { let n = 0, a; const f = t => { a ??= t; n++; t - a < 1500 ? requestAnimationFrame(f) : r(n / 1.5); }; requestAnimationFrame(f); })"
SHAKEN = """async () => { let any = false; const until = performance.now() + 700; lamplighter.state.p.y = -9; lamplighter.state.p.grounded = false; lamplighter.state.p.s = 27;
  while (performance.now() < until) { any ||= lamplighter.info().shake; await new Promise(requestAnimationFrame); } return [any, lamplighter.state.falls]; }"""

with serve() as url, sync_playwright() as pw:
    browser = pw.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"])
    def opened(script="", query="?seed=7", **options):
        page = browser.new_context(viewport={"width": 960, "height": 600}, **options).new_page()
        page.errors = []
        page.on("pageerror", lambda e: page.errors.append(str(e)))
        page.on("console", lambda m: page.errors.append(m.text) if m.type == "error" else None)
        if script: page.add_init_script(script)
        page.goto(f"{url}/{query}"); page.wait_for_selector("button.main", timeout=15000)
        return page
    mode = lambda page: page.evaluate("lamplighter.mode")

    if part in ('', 'cases'):
        page = opened()
        page.locator("button.main").click(); page.wait_for_function("lamplighter.state.p.s > 3")
        page.keyboard.press("Escape"); page.get_by_text("Settings", exact=True).click(); page.wait_for_timeout(100)
        at = page.evaluate("lamplighter.state.t")
        page.keyboard.press("KeyR"); page.keyboard.press("KeyP")
        check("R and P do nothing in settings", mode(page) == "paused" and page.evaluate("lamplighter.state.t") == at)
        page.keyboard.press("Escape")
        check("Escape goes from settings back to pause", mode(page) == "paused" and page.get_by_text("Resume").is_visible())
        page.wait_for_timeout(700)
        check("a pause is silent", page.evaluate("lamplighter.loudness") < 0.002, f"{page.evaluate('lamplighter.loudness'):.4f}")
        page.keyboard.press("Escape"); page.wait_for_timeout(900)
        check("play is not silent", page.evaluate("lamplighter.loudness") > 0.002, f"{page.evaluate('lamplighter.loudness'):.4f}")

        shaken = page.evaluate(SHAKEN)
        page.set_viewport_size({"width": 390, "height": 844}); page.wait_for_timeout(200)
        size = page.evaluate("[game.width / game.height, innerWidth / innerHeight]")
        check("turning the screen keeps the run and refits the picture", mode(page) == "play" and abs(size[0] - size[1]) < 0.01)
        page.evaluate(LOSE); page.wait_for_function("lamplighter.mode === 'ending'"); page.keyboard.press("KeyR"); page.wait_for_timeout(100)
        check("R restarts during the ending", mode(page) == "play" and page.evaluate("lamplighter.state.t") < 1)
        for level in range(5): page.evaluate(f"lamplighter.setLevel({level})"); page.wait_for_timeout(120)
        page.evaluate("lamplighter.setLevel(0)"); page.wait_for_timeout(200)
        textures = page.evaluate("lamplighter.info().textures")
        for level in (4, 2, 0): page.evaluate(f"lamplighter.setLevel({level})"); page.wait_for_timeout(120)
        page.wait_for_timeout(100)
        check("every picture level draws, and changing it leaks nothing", page.evaluate("lamplighter.info().textures") <= textures and not page.errors, f"{textures} textures {page.errors[:1]}")
        page.evaluate("window.lost = game.getContext('webgl2').getExtension('WEBGL_lose_context'); lost.loseContext()"); page.wait_for_timeout(300)
        page.evaluate("lost.restoreContext()"); page.wait_for_timeout(900)
        page.evaluate("document.getElementById('ui').style.opacity = 0")
        check("the picture returns after the graphics are lost", len(page.screenshot()) > 200000, f"{len(page.screenshot())} bytes")
        page.close()

        calm = opened(reduced_motion="reduce")
        calm.locator("button.main").click(); calm.wait_for_function("lamplighter.state.p.s > 1")
        still = calm.evaluate(SHAKEN)
        check("a fall shakes the camera, but not with reduced motion", shaken == [True, 1] and still == [False, 1], f"{shaken} {still}")
        calm.close()

        blocked = opened("for (const k of ['localStorage', 'sessionStorage']) Object.defineProperty(window, k, { get() { throw new DOMException('blocked', 'SecurityError'); } });")
        blocked.get_by_text("Settings", exact=True).click()
        check("blocked storage: settings say so", blocked.get_by_text("This browser blocks saving").is_visible())
        blocked.get_by_text("Done").click(); blocked.locator("button.main").click(); blocked.wait_for_function("lamplighter.state.p.s > 1")
        check("blocked storage: the game still plays", not blocked.errors, "; ".join(blocked.errors)[:200])
        blocked.close()

    if part in ('', 'city'):
        # Play the whole city: every win opens the next district, and the save keeps it.
        WIN = """async () => { const { step } = await import('/src/sim/sim.js'), { createBot } = await import('/tests/bot.js'), s = lamplighter.state, bot = createBot('mixed');
          while (s.status === 'running' && s.p.s < s.district.length - 12) { s.hush = 8; s.meter = 90; step(s, bot(s)); }
          const id = setInterval(() => { s.hush = 8; s.meter = Math.max(60, s.meter); if (s.status !== 'running') clearInterval(id); }, 20); }"""
        page = opened(query="?seed=3")
        page.get_by_text("Map", exact=True).click(); page.wait_for_timeout(100)
        check("a new map opens only the first district", page.locator(".place:not(:disabled)").count() == 1 and page.locator(".cloak input:not(:disabled)").count() == 1)
        page.keyboard.press("Escape"); page.wait_for_timeout(100)
        check("Escape leaves the map", page.locator("h1").is_visible())
        page.get_by_text("Map", exact=True).click(); page.set_viewport_size({"width": 780, "height": 360}); page.wait_for_timeout(300)
        page.evaluate("document.querySelector('.screen').scrollTop = 0")
        check("a low screen can scroll to the top of the map", page.evaluate("document.querySelector('.map h2').getBoundingClientRect().top >= 0 && document.querySelector('.screen').scrollHeight > innerHeight"))
        page.set_viewport_size({"width": 960, "height": 600}); page.keyboard.press("Escape"); page.wait_for_timeout(100)
        page.locator("button.main").click()
        for district in range(1, 6):
            page.wait_for_function("lamplighter.mode === 'play' && lamplighter.state.p.s > 5")
            name = page.evaluate("lamplighter.state.district.name")
            helpers = page.evaluate("lamplighter.state.helpers.length")
            page.evaluate(WIN)
            page.wait_for_function("lamplighter.mode === 'over'", timeout=20000)
            check(f"{name}: a win gives stars and a way on", page.evaluate("lamplighter.state.won") and helpers == min(district - 1, 4) and page.locator(".screen > .stars").get_attribute("aria-label")[0] in "123", page.locator(".screen > .stars").get_attribute("aria-label"))
            page.wait_for_timeout(600); page.locator("button.main").click()
        page.wait_for_function("lamplighter.mode === 'play' && lamplighter.state.p.s > 5")
        check("lighting all five leads into the endless night", page.evaluate("lamplighter.state.district.endless === true"))
        page.evaluate(LOSE); page.wait_for_function("lamplighter.mode === 'over'")
        check("the endless night shows distance, not a finish", "into the night" in page.locator(".screen").inner_text() and "NaN" not in page.locator(".screen").inner_html())
        page.reload(); page.wait_for_selector("button.main"); page.get_by_text("Map", exact=True).click()
        check("the lit city is still lit after a reload", page.locator(".place:not(:disabled)").count() == 6)
        page.locator(".cloak input").nth(1).check(); page.reload(); page.wait_for_selector("button.main"); page.get_by_text("Map", exact=True).click()
        check("the chosen cloak is kept", page.locator(".cloak input").nth(1).is_checked())
        check("the whole city plays without errors", not page.errors, "; ".join(page.errors)[:200])
        page.close()

    if part in ('', 'speed'):
        for district in range(1, 7):
            page = opened(query=f"?seed=3&district={district}&level=0")
            page.locator("button.main").click(); page.wait_for_function("lamplighter.state.p.s > 12")
            fps, info = page.evaluate(FPS), page.evaluate("lamplighter.info()")
            check(f"district {district} holds 50 FPS", fps >= 50 and not page.errors, f"{page.evaluate('lamplighter.state.district.name')}, {fps:.0f} FPS, {info['calls']} calls, {info['triangles']} triangles"); page.close()
    browser.close()
sys.exit(bool(fails))
