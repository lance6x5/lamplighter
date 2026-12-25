"""Checks the awkward cases: settings, blocked storage, silence, lost graphics, rotation. Usage: python tests/edges.py"""
import sys
from serve import serve
from playwright.sync_api import sync_playwright

fails = []
def check(name, ok, note=""):
    print(("ok   " if ok else "FAIL ") + name + (f"  [{note}]" if note else ""))
    if not ok: fails.append(name)

LOSE = "lamplighter.state.p.gliding = true; lamplighter.state.hush = 0.001"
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

    for district in range(1, 6):
        page = opened(query=f"?seed=3&district={district}")
        page.locator("button.main").click(); page.wait_for_function("lamplighter.state.p.s > 12")
        check(f"district {district} runs", not page.errors, page.evaluate("lamplighter.state.district.name")); page.close()
    browser.close()
sys.exit(bool(fails))
