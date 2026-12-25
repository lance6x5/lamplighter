"""Plays every district with scripted players and prints how they do. Usage: python tests/balance.py [runs]"""
import json, sys
from serve import serve
from playwright.sync_api import sync_playwright

JS = """async ([runs, district]) => {
  const { createRun, step, starsFor } = await import('/src/sim/sim.js'), { createBot } = await import('/tests/bot.js'), { DISTRICTS } = await import('/data/districts.js'), out = [];
  const helpers = DISTRICTS.slice(0, district).map(d => d.helper).filter(Boolean);
  for (const [style, slow, help] of [['carry', 18, true], ['throw', 18, true], ['mixed', 18, true], ['mixed', 18, false]]) {
    const all = Array.from({ length: runs }, (_, i) => { const s = createRun({ seed: 900 + i, district, helpers: help ? helpers : [] }), bot = createBot(style, { slow }), n = { bounce: 0, hurt: 0, banish: 0, snuff: 0, skylight: 0, bell: 0 }; while (s.status === 'running' && s.t < 400) { step(s, bot(s)); for (const e of s.events) if (e.type in n) n[e.type]++; } return Object.assign(s, { n }); });
    const avg = f => (all.reduce((n, s) => n + f(s), 0) / runs), stars = [1, 2, 3].map(k => all.filter(s => starsFor(s) === k).length).join('/'), wins = all.filter(s => s.status === 'won').length;
    out.push(`${DISTRICTS[district].name.padEnd(18)} ${style.padEnd(6)}${help ? 'helped' : 'alone '} won ${String(Math.round(wins / runs * 100)).padStart(3)}%  stars ${stars}  ${avg(s => s.p.s).toFixed(0)} m  ${avg(s => s.t).toFixed(0)} s  lit ${(avg(s => s.lampsLit / s.lampsTotal) * 100).toFixed(0)}%  ${avg(s => s.score).toFixed(0)} pts  falls ${avg(s => s.falls).toFixed(1)}  ends ${['flame', 'hush', 'fall'].map(c => c + ' ' + all.filter(s => s.cause === c).length).join(' ')}  ` + Object.entries(all[0].n).map(([k]) => k + ' ' + avg(s => s.n[k]).toFixed(1)).join(' '));
  }
  return out; }"""

with serve() as url, sync_playwright() as pw:
    browser = pw.chromium.launch()
    page = browser.new_page()
    page.goto(url + "/tests/serve.py")
    for district in (map(int, sys.argv[2]) if len(sys.argv) > 2 else range(6)):
        for line in page.evaluate(JS, [int(sys.argv[1]) if len(sys.argv) > 1 else 30, district]): print(line, flush=True)
    browser.close()
