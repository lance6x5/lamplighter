import { DISTRICTS, CLOAKS, STARS } from '../../data/districts.js';

const STAR = 'M12 1.5l3.2 6.9 7.5.9-5.5 5.2 1.4 7.4L12 18.2l-6.6 3.7 1.4-7.4L1.3 9.3l7.5-.9Z';
const FLAME = 'M12 1c1 5 7 8 7 15a7 7 0 0 1-14 0c0-3 2-5 3-7 1 2 2 3 3 3 1-4-1-7 1-11Z';
const icon = (path, box = '0 0 24 24', fill = 'currentColor') => { const t = document.createElement('template'); t.innerHTML = `<svg viewBox="${box}" fill="${fill}" aria-hidden="true">${path}</svg>`; return t.content.firstChild; };
const el = (tag, props = {}, ...children) => { const n = Object.assign(document.createElement(tag), props); n.append(...children); return n; };
const flameIcon = fill => icon(`<path d="${FLAME}"/>`, '0 0 24 26', fill), count = n => n.toLocaleString('en-US');
const starRow = n => { const s = el('span', { className: 'stars' }, ...[0, 1, 2].map(i => icon(`<path d="${STAR}" stroke="${i < n ? '#ffb452' : '#8d97aa'}" stroke-width="1.5"/>`, '0 0 24 24', i < n ? '#ffb452' : 'none'))); s.setAttribute('role', 'img'); s.setAttribute('aria-label', `${n} of 3 stars`); return s; };
const ENDS = { flame: 'Your flame burned out', hush: 'The Hush caught you', fall: 'You fell too far' };
const WHY = { flame: 'Embers refill your flame. Three lamps in one throw cost the same as two by hand.', hush: 'Every lamp pushes the dark back. It moves twice as fast while your flame is away.', fall: 'Climbing back costs flame, and you had too little.' };

/** HUD and screens. `actions`: start, resume, pause, retry, next, choose, throwNow, change, click. */
export function createUI(root, actions, save) {
  const touch = matchMedia('(pointer: coarse)').matches;
  const button = (label, action, main) => { const b = el('button', { type: 'button', className: main ? 'main' : '', onclick: () => { actions.click(); action(); } }, label); if (main) b.prepend(flameIcon()); return b; };
  const bar = kind => { const fill = el('i'); return { fill, node: el('div', { className: `bar ${kind}` }, fill) }; };
  const flame = bar(''), hush = bar('hush'), warn = el('div', { className: 'warn', hidden: true }, 'The Hush is close');
  const metres = el('b'), points = el('span'), row = el('div');
  const meter = (label, picture, part, ...more) => { const n = el('div', { className: 'meter' }, picture, part.node, ...more); part.node.setAttribute('role', 'meter'); part.node.setAttribute('aria-label', label); part.node.setAttribute('aria-valuemin', 0); part.node.setAttribute('aria-valuemax', part === flame ? 100 : 8); return n; };
  const hud = el('div', { className: 'hud', hidden: true },
    el('div', { className: 'meters' }, meter('Flame', flameIcon('#ffb452'), flame), meter('Seconds ahead of the Hush', icon('<path d="M2 17c0-3 2-5 5-5 0-4 3-7 6-7 4 0 6 3 6 6 2 0 4 2 4 4 0 3-2 4-4 4H6c-2 0-4-1-4-2Z"/>', '0 0 24 24', '#a98bff'), hush, warn)),
    el('div', { className: 'goal' }, metres, points, row));
  const tip = el('p', { className: 'tip', hidden: true });
  const pause = el('button', { type: 'button', className: 'pause', hidden: true, onclick: actions.pause }, icon('<path d="M4 3h5v18H4zM15 3h5v18h-5z"/>'));
  const toss = el('button', { type: 'button', className: 'throw', hidden: true }, flameIcon('#ffb452'));
  pause.setAttribute('aria-label', 'Pause'); toss.setAttribute('aria-label', 'Throw flame');
  toss.addEventListener('pointerdown', e => { e.preventDefault(); actions.throwNow(); });
  toss.addEventListener('click', e => { if (e.detail === 0) actions.throwNow(); }); // From a keyboard or a screen reader.
  const screen = el('div', { className: 'screen', role: 'dialog' }), pops = Array.from({ length: 6 }, () => el('div', { className: 'pop' }));
  root.replaceChildren(hud, tip, ...pops, toss, pause, screen);

  let waiting, nextPop = 0, leave = null;
  /** Shows a screen. Focus can wait, so a late jump press cannot restart a run. */
  function show(name, title, children, first, focusAfter = 0) {
    leave = null;
    screen.className = `screen ${name}`;
    screen.replaceChildren(...children);
    screen.setAttribute('aria-label', title);
    screen.hidden = false;
    // Restarts the entrance.
    screen.style.animation = 'none'; screen.offsetWidth; screen.style.animation = '';
    clearTimeout(waiting);
    waiting = setTimeout(() => { if (!screen.hidden) first.focus({ preventScroll: true }); }, focusAfter);
  }
  const say = text => el('p', { textContent: text }), head = (tag, text) => el(tag, { textContent: text });
  const set = (node, value) => { if (node.textContent !== value) node.textContent = value; };
  const keys = touch
    ? [['Left side', 'drag to steer'], ['Right side', 'tap to jump, hold to glide'], ['Flame button', 'throw your flame']]
    : [['A and D', 'steer'], ['Space', 'jump, hold to glide'], ['Click or E', 'throw your flame'], ['R', 'start again']];

  function settings(back) {
    const s = save.settings, lamp = icon(`<path d="M10 28 24 12l14 16Z" fill="#8d97aa"/><path d="M12 28h24l-4 36H16Z" fill="#ede4d3" opacity=".16"/><path d="M12 28l4 36M36 28l-4 36" stroke="#8d97aa" stroke-width="2"/><g class="fire"><path transform="translate(12 34)" d="${FLAME}" fill="#ffb452"/></g><path d="M13 64h22v5H13zM21 69h6v19h-6z" fill="#8d97aa"/>`, '0 0 48 88');
    const range = el('input', { type: 'range', id: 'volume', min: 0, max: 100, step: 5, value: Math.round(s.volume * 100) }), out = el('span');
    const mute = el('input', { type: 'checkbox', checked: s.muted }), calm = el('input', { type: 'checkbox', checked: s.reduced ?? matchMedia('(prefers-reduced-motion: reduce)').matches });
    const draw = () => { lamp.querySelector('.fire').style.transform = `scale(${s.muted ? 0 : 0.15 + s.volume * 0.95})`; out.textContent = s.muted ? 'Sound is off' : `${Math.round(s.volume * 100)}%`; };
    range.oninput = () => { s.volume = range.value / 100; s.muted = mute.checked = false; draw(); actions.change(); };
    range.onchange = () => actions.click();
    mute.onchange = () => { s.muted = mute.checked; draw(); actions.change(); };
    calm.onchange = () => { s.reduced = calm.checked; actions.change(); };
    draw();
    const done = button('Done', back, true);
    show('', 'Settings', [el('div', { className: 'sign' }, head('h2', 'Settings'), el('div', { className: 'fields' },
      el('div', { className: 'volume' }, lamp, el('label', { htmlFor: 'volume' }, 'Volume: ', out), range),
      el('label', { className: 'check' }, 'Mute all sound', mute), el('label', { className: 'check' }, 'Reduce motion', calm)),
    ...(save.kept ? [] : [el('p', { className: 'note', textContent: 'This browser blocks saving, so settings and scores last until you close the page.' })]), done)], range);
    leave = back;
  }

  /** The map of Vesper: where to run next, who helps, and which cloak to wear. */
  function map(back) {
    const rows = DISTRICTS.map((d, i) => {
      const open = save.open(i), n = save.stars[i] ?? 0, best = save.best[i] ? `Best ${count(save.best[i])} points` : '';
      const about = !open ? `Light ${DISTRICTS[i - 1].name.replace(/^The /, 'the ')} first` : d.endless ? best || 'How far can you go?' : n && d.helper ? `${d.neighbor} ${d.help}` : n ? best : 'Still dark';
      const b = el('button', { type: 'button', className: 'place', disabled: !open, onclick: () => { actions.click(); actions.choose(i); } }, flameIcon(n ? '#ffb452' : 'none'), el('span', { className: 'name' }, el('b', { textContent: d.name }), el('small', { textContent: about })));
      b.firstChild.setAttribute('stroke', n ? '#ffb452' : '#8d97aa'); b.firstChild.setAttribute('stroke-width', 1.5);
      if (!d.endless && open) b.append(starRow(n));
      if (i === actions.district) b.setAttribute('aria-current', 'true');
      return b;
    });
    const cloaks = el('fieldset', { className: 'cloaks' }, el('legend', {}, 'Cloak'), ...CLOAKS.map((c, i) => {
      const r = el('input', { type: 'radio', name: 'cloak', checked: save.cloak === i, disabled: save.total < c.stars, onchange: () => { save.cloak = i; actions.click(); actions.change(); } });
      return el('label', { className: `cloak c${i}` }, r, el('span', {}, c.name, ...(r.disabled ? [el('small', { textContent: `${c.stars} stars` })] : [])));
    }));
    const now = rows[actions.district];
    show('', 'Map of Vesper', [el('div', { className: 'sign map' }, head('h2', 'Vesper'), say(`${save.total} of 15 stars`), el('div', { className: 'places' }, ...rows), cloaks, button('Back', back))], now?.disabled ? rows[0] : now);
    leave = back;
  }

  /** The run as a map: every lamp you passed, lit or dark, and where it ended. */
  function street(state, passed) {
    const endless = state.district.endless, L = endless ? state.p.s : state.district.length, X = s => 20 + s / L * 960, Y = x => 45 - x * 5, stop = X(Math.min(L, state.p.s));
    const dots = passed.map(l => (l.lit ? `<circle cx="${X(l.s)}" cy="${Y(l.x)}" r="16" fill="#ffb452" opacity=".22"/><circle cx="${X(l.s)}" cy="${Y(l.x)}" r="6" fill="#ffb452"/>` : `<circle cx="${X(l.s)}" cy="${Y(l.x)}" r="4.5" fill="none" stroke="#8d97aa" stroke-width="2"/>`)).join('');
    const map = icon(`<path d="M20 45H980" stroke="#34466a" stroke-width="26" stroke-linecap="round"/><path d="M20 45H${stop}" stroke="#ede4d3" stroke-width="3" opacity=".5"/>${dots}${endless ? '' : `<path transform="translate(${980 - 30} 8) scale(2.5)" d="${FLAME}" fill="${state.won ? '#ffb452' : '#0b1422'}" stroke="#ede4d3"/>`}${state.won ? '' : `<path d="M${stop} 20v50" stroke="#b4483a" stroke-width="7" stroke-linecap="round"/>`}`, '0 0 1000 90', 'none');
    map.setAttribute('class', 'street');
    return map;
  }

  return {
    title() { const go = button('Light the lantern', actions.start, true); show('title', 'Lamplighter', [el('div', {}, head('h1', 'Lamplighter'), say('Light the lamps. Outrun the dark.'), say(`Tonight: ${DISTRICTS[actions.district].name.replace(/^The /, 'the ')}`)), el('div', { className: 'row' }, go, button('Map', () => map(() => this.title())), button('Settings', () => settings(() => this.title())))], go); },
    paused() { const go = button('Resume', actions.resume, true); show('', 'Paused', [el('div', { className: 'sign' }, head('h2', 'Paused'), el('dl', { className: 'keys' }, ...keys.flatMap(([k, v]) => [el('dt', { textContent: k }), el('dd', { textContent: v })])), go, el('div', { className: 'row' }, button('Start again', actions.retry), button('Settings', () => settings(() => this.paused()))))], go); },
    over(state, passed, { best: newBest, stars, first, cloak }) {
      const won = state.status === 'won', d = state.district, left = Math.max(1, Math.round(d.length - state.p.s)), burning = state.lampsLit - state.snuffed, share = STARS[stars - 1], again = button(touch ? 'Run again' : 'Run again (R)', actions.retry, !won), next = won && button(state.districtIndex === 4 ? 'Into the endless night' : 'Next district', actions.next, true), toMap = button('Map', () => map(() => this.over(state, passed, { best: newBest, stars, first, cloak })));
      const story = first ? (d.helper ? `${d.neighbor} is at the window again, and now ${d.help} on every run.` : 'Morning comes to Vesper. Marrow keeps the lighthouse burning, and the endless night is open.') : share ? `Keep ${Math.round(share * 100)}% of the lamps burning for ${stars === 1 ? 'two' : 'three'} stars.` : 'Every star in this district is yours.';
      const stat = (label, value, isNew) => el('div', { className: isNew ? 'new' : '' }, el('dt', { textContent: label }), el('dd', { textContent: value }));
      show('over', won ? 'District lit' : 'Run over', [head('h2', won ? `${d.name} ${/s$/.test(d.name) ? 'are' : 'is'} lit` : ENDS[state.cause]), ...(won ? [starRow(stars)] : []), say(won ? story : `${d.endless ? `${count(Math.round(state.p.s))} m into the night.` : `${left} m short of the Great Lamp.`} ${WHY[state.cause]}`), ...(cloak ? [el('p', { className: 'prize', textContent: `New cloak: ${cloak.name}. Put it on from the map.` })] : []), street(state, passed),
        el('dl', { className: 'stats' }, stat('lamps burning', won ? `${count(burning)} of ${count(state.lampsTotal)}` : count(burning)), stat('most in a row', count(state.bestRow)), stat(newBest ? 'points, a new best' : save.best[state.districtIndex] ? `points, best ${count(save.best[state.districtIndex])}` : 'points', count(state.score), newBest)),
        el('div', { className: 'row' }, ...(won ? [next, again] : [again]), toMap)], won ? next : again, 500);
    },
    /** True while a screen that goes back to another is open. */
    get canLeave() { return !!leave; },
    leave() { leave?.(); },
    hide() { leave = null; clearTimeout(waiting); screen.hidden = true; screen.replaceChildren(); },
    playing(on) { hud.hidden = pause.hidden = toss.hidden = !on; if (!on) tip.hidden = true; },
    calm(on) { document.body.classList.toggle('calm', on); },
    /** A number that rises from a place on the screen and fades. */
    pop(text, [x, y], bad, still) {
      const n = pops[nextPop++ % pops.length], px = Math.max(24, Math.min(innerWidth - 72, x)), py = Math.max(104, Math.min(innerHeight - 40, y));
      n.textContent = text; n.className = bad ? 'pop bad' : 'pop';
      const at = (dy, scale) => `translate(${px}px, ${py + dy}px) scale(${scale})`;
      n.getAnimations().forEach(a => a.cancel());
      n.animate(still ? [{ opacity: 1, transform: at(-20, 1) }, { opacity: 1, transform: at(-20, 1), offset: 0.7 }, { opacity: 0, transform: at(-20, 1) }] : [{ opacity: 0, transform: at(0, 0.7) }, { opacity: 1, transform: at(-24, 1.1), offset: 0.18 }, { opacity: 1, transform: at(-34, 1), offset: 0.6 }, { opacity: 0, transform: at(-56, 1) }], { duration: 900, easing: 'cubic-bezier(.16,1,.3,1)' });
    },
    update(state, message) {
      const away = state.flame.mode !== 'held';
      flame.fill.style.transform = `scaleX(${state.meter / state.T.flameMax})`;
      hush.fill.style.transform = `scaleX(${state.hush / state.T.hushMax})`;
      const f = String(Math.ceil(state.meter)), h = String(Math.ceil(state.hush));
      if (flame.node.ariaValueNow !== f) flame.node.ariaValueNow = f;
      if (hush.node.ariaValueNow !== h) hush.node.ariaValueNow = h;
      warn.hidden = state.hush >= 3;
      set(metres, state.district.endless ? `${count(Math.floor(state.p.s))} m` : `${Math.ceil(state.district.length - state.p.s)} m`);
      set(points, `${count(state.score)} points`);
      set(row, state.row > 1 ? `${state.row} in a row` : '');
      if (toss.disabled !== away) toss.disabled = away;
      tip.hidden = !message;
      if (message) set(tip, message);
    },
    touch,
  };
}
