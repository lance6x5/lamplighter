"""Plays the game in a headless browser: start, play, pause, retry. Usage: python tests/smoke.py [desktop|phone]. Set RELEASE=1 to test it as a web host would serve it, or LIVE to a web address to test that."""
import pathlib, sys
from serve import serve, ROOT
from playwright.sync_api import sync_playwright

OUT = ROOT / "production/qa/evidence"
OUT.mkdir(parents=True, exist_ok=True)
fails = []

def check(name, ok, note=""):
    print(("ok   " if ok else "FAIL ") + name + (f"  [{note}]" if note else ""))
    if not ok: fails.append(name)

def state(page, expr): return page.evaluate(f"(() => {{ const s = lamplighter.state, mode = lamplighter.mode; return {expr}; }})()")

def shot(page, name):
    path = OUT / f"{name}.png"
    page.screenshot(path=str(path))
    return path.stat().st_size

def drawn(page):
    """Compares the canvas alone with an empty page, so menus cannot hide a blank canvas."""
    page.add_style_tag(content=".t-ui #ui { opacity: 0 } .t-canvas canvas { opacity: 0 }")
    page.evaluate("document.body.className = 't-ui'"); full = len(page.screenshot())
    page.evaluate("document.body.className = 't-ui t-canvas'"); empty = len(page.screenshot())
    page.evaluate("document.body.className = ''")
    return full > empty * 2, f"{full} against {empty} bytes"

BOT = """async () => { const { createBot } = await import(new URL('tests/bot.js', document.baseURI)), bot = createBot('throw'), down = {};
  const key = (code, on) => { if (!!down[code] === on) return; down[code] = on; dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code })); };
  window.botTimer = setInterval(() => { if (lamplighter.mode !== 'play') return; const a = bot(lamplighter.state);
    key('KeyD', a.steer > 0); key('KeyA', a.steer < 0); if (a.jumpPressed) { key('Space', false); key('Space', true); } if (a.throwPressed) { key('KeyE', true); key('KeyE', false); } }, 8); }"""

with serve() as url, sync_playwright() as pw:
    browser = pw.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
    for label, w, h, touch in (("desktop", 1280, 800, False), ("phone", 390, 844, True)):
        if len(sys.argv) > 1 and sys.argv[1] != label: continue
        page = browser.new_context(viewport={"width": w, "height": h}, has_touch=touch, is_mobile=touch).new_page()
        errors = []
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("response", lambda r: errors.append(f"{r.status} {r.url}") if r.status >= 400 else None)
        page.on("request", lambda r: errors.append(f"outside request {r.url}") if not r.url.startswith((url + "/", "data:", "blob:")) else None)
        page.goto(f"{url}/?seed=7")
        page.wait_for_selector("button.main")
        shot(page, f"{label}-title"); check(f"{label}: title canvas drawn", *drawn(page))
        page.get_by_text("Settings", exact=True).click()
        page.locator("#volume").fill("40"); page.get_by_label("Reduce motion").check(); shot(page, f"{label}-settings")
        page.get_by_text("Done").click(); page.reload(); page.wait_for_selector("button.main")
        page.get_by_text("Settings", exact=True).click()
        check(f"{label}: settings are kept", page.locator("#volume").input_value() == "40" and page.get_by_label("Reduce motion").is_checked())
        page.get_by_label("Reduce motion").uncheck(); page.get_by_text("Done").click()
        page.wait_for_timeout(100); page.locator("button.main").focus()
        page.locator("button.main").tap() if touch else page.keyboard.press("Enter")
        page.wait_for_function("lamplighter.state.p.s > 1")
        check(f"{label}: sound starts with the first press", page.evaluate("lamplighter.sound") == "running")
        if not touch:
            page.keyboard.down("KeyA"); page.keyboard.down("KeyD"); page.wait_for_timeout(60); x = state(page, "s.p.x"); page.wait_for_timeout(200)
            check("desktop: opposite keys cancel", state(page, "s.p.x") == x)
            page.keyboard.up("KeyA"); page.wait_for_timeout(200)
            check("desktop: steering answers", state(page, "s.p.x") > x)
            page.keyboard.up("KeyD")
        if touch:
            page.locator(".throw").tap()
            page.wait_for_function("lamplighter.state.lampsLit > 0", timeout=3000)
            page.touchscreen.tap(300, 500)
            page.wait_for_function("!lamplighter.state.p.grounded", timeout=1000)
            check("phone: Throw lights a lamp and a tap jumps", True)
        page.evaluate(BOT)
        page.wait_for_function("lamplighter.state.p.s > 90 || lamplighter.mode === 'over'", timeout=20000)
        check(f"{label}: plays past 90 m", state(page, "s.p.s > 90"), str(state(page, "Math.round(s.p.s) + ' m, ' + s.lampsLit + ' lamps'")))
        shot(page, f"{label}-play")
        fps = page.evaluate("() => new Promise(r => { let n = 0, s; const f = t => { s ??= t; n++; t - s < 2000 ? requestAnimationFrame(f) : r(n / 2); }; requestAnimationFrame(f); })")
        info = page.evaluate("lamplighter.info()")
        check(f"{label}: 50 FPS or more, inside the drawing budget", fps >= 50 and info["calls"] < (150 if touch else 400) and info["triangles"] < (250000 if touch else 900000), f"{fps:.0f} FPS, {info['calls']} calls, {info['triangles']} triangles")

        page.evaluate("dispatchEvent(new Event('blur'))")
        t0 = state(page, "s.t"); page.wait_for_timeout(300)
        check(f"{label}: losing focus pauses", state(page, "mode") == "paused" and state(page, "s.t") == t0)
        shot(page, f"{label}-pause")
        check(f"{label}: play canvas drawn", *drawn(page))
        page.keyboard.press("Escape"); page.wait_for_timeout(200)
        check(f"{label}: resumes", state(page, "s.t") > t0)

        page.evaluate("clearInterval(botTimer)")
        page.wait_for_function("lamplighter.mode === 'over'", timeout=60000)
        page.wait_for_timeout(1300)
        shot(page, f"{label}-over")
        page.keyboard.press("KeyR"); page.wait_for_timeout(200)
        memory = page.evaluate("(({ geometries, textures }) => [geometries, textures])(lamplighter.info())")
        ms = page.evaluate("""() => new Promise(r => { const a = performance.now(); dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyR' }));
          const f = () => lamplighter.mode === 'play' && lamplighter.state.t > 0 ? r(performance.now() - a) : requestAnimationFrame(f); f(); })""")
        check(f"{label}: retry gives control within 100 ms", ms < 100, f"{ms:.0f} ms")
        for _ in range(12): page.keyboard.press("KeyR"); page.wait_for_timeout(60)
        page.wait_for_timeout(100); after = page.evaluate("(({ geometries, textures }) => [geometries, textures])(lamplighter.info())")
        check(f"{label}: retries do not pile up memory", after[0] <= memory[0] + 4 and after[1] <= memory[1], f"{memory} then {after} geometries and textures")
        check(f"{label}: nothing overflows", page.evaluate("document.documentElement.scrollWidth <= innerWidth"))
        check(f"{label}: no console errors", not errors, "; ".join(errors)[:300])
        page.close()
    browser.close()
sys.exit(bool(fails))
