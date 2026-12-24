"""Runs the rule tests in a headless browser. Usage: python tests/run_rules.py"""
import sys
from serve import serve
from playwright.sync_api import sync_playwright

with serve() as url, sync_playwright() as pw:
    browser = pw.chromium.launch()
    page = browser.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.goto(f"{url}/tests/rules.html")
    try:
        page.wait_for_function("window.results", timeout=60000)
        results = page.evaluate("window.results")
    except Exception as e:
        print("Did not finish:", e, errors); sys.exit(1)
    browser.close()
for r in results:
    print(("ok   " if r["ok"] else "FAIL ") + r["name"] + (f"  [{r['note']}]" if r["note"] else ""))
failed = [r for r in results if not r["ok"]]
print(f"{len(results) - len(failed)} of {len(results)} passed", errors or "")
sys.exit(bool(failed or errors))
