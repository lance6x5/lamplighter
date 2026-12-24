const ENDS = { flame: 'Your flame burned out.', hush: 'The Hush caught you.', fall: 'You fell with too little flame to climb back.' };
const el = (tag, props = {}, ...children) => { const n = Object.assign(document.createElement(tag), props); n.append(...children); return n; };

/** HUD and screens. `actions`: start, resume, pause, retry, next, throwNow. */
export function createUI(root, actions) {
  const button = (text, action, className = '') => el('button', { type: 'button', textContent: text, className, onclick: action });
  const bar = className => { const fill = el('i'); return { fill, node: el('div', { className: `bar ${className}` }, fill) }; };
  const flame = bar(''), hush = bar('hush'), flameText = el('span'), hushText = el('span'), goal = el('div'), row = el('div'), score = el('div');
  const shade = el('div', { className: 'shade' }), tip = el('div', { className: 'tip', hidden: true });
  const hud = el('div', { className: 'hud', hidden: true }, el('div', {}, flameText, flame.node), el('div', {}, hushText, hush.node), el('div', { className: 'end' }, goal, score, row));
  const pause = button('II', actions.pause, 'pause'), toss = el('button', { type: 'button', textContent: 'Throw', className: 'throw', hidden: true });
  pause.setAttribute('aria-label', 'Pause');
  pause.hidden = true;
  toss.addEventListener('pointerdown', e => { e.preventDefault(); actions.throwNow(); });
  const screen = el('div', { className: 'screen', role: 'dialog' });
  root.append(shade, hud, tip, toss, pause, screen);

  const touch = matchMedia('(pointer: coarse)').matches;
  const keys = touch
    ? [['Left side', 'drag to steer'], ['Right side', 'tap to jump, hold to glide'], ['Throw', 'send your flame to the ringed lamp']]
    : [['A and D', 'steer'], ['Space', 'jump, hold to glide'], ['Click or E', 'throw your flame'], ['Esc', 'pause']];
  let waiting;
  const show = (title, lines, buttons, focusAfter = 0) => {
    screen.replaceChildren(el('h1', { textContent: title }), ...lines, el('div', { className: 'row' }, ...buttons));
    screen.setAttribute('aria-label', title);
    screen.hidden = false;
    // After a loss, focus waits so a late jump press cannot restart the run.
    clearTimeout(waiting);
    if (focusAfter) waiting = setTimeout(() => { if (!screen.hidden) buttons[0].focus({ preventScroll: true }); }, focusAfter);
    else buttons[0].focus({ preventScroll: true });
  };
  const p = text => el('p', { textContent: text });
  const help = () => el('dl', { className: 'keys' }, ...keys.flatMap(([k, v]) => [el('dt', { textContent: k }), el('dd', { textContent: v })]));
  const text = (node, value) => { if (node.textContent !== value) node.textContent = value; };

  return {
    title() { show('Lamplighter', [p('Light the lamps. Stay ahead of the dark. Your flame can leave you, but go and get it back.'), help()], [button('Start', actions.start, 'main')]); },
    paused() { show('Paused', [help()], [button('Resume', actions.resume, 'main'), button('Restart', actions.retry)]); },
    over(state) {
      const lamps = `${state.lampsLit} lamps lit, ${state.bestRow} in a row at best. ${state.score.toLocaleString('en-US')} points.`;
      if (state.status === 'won') return show(`${state.district.name} is lit`, [p(lamps)], [button('Next district', actions.next, 'main'), button('Run it again', actions.retry)], 500);
      show(ENDS[state.cause], [p(`${Math.max(1, Math.round(state.district.length - state.p.s))} m short of the Great Lamp.`), p(lamps)], [button(touch ? 'Run again' : 'Run again (R)', actions.retry, 'main')], 500);
    },
    hide() { screen.hidden = true; },
    playing(on) { hud.hidden = pause.hidden = toss.hidden = !on; if (!on) tip.hidden = true; },
    update(state, message) {
      const away = state.flame.mode !== 'held';
      text(flameText, `Flame ${Math.ceil(state.meter)}`);
      flame.fill.style.transform = `scaleX(${state.meter / 100})`;
      text(hushText, `The dark: ${state.hush.toFixed(1)} s behind`);
      hushText.className = state.hush < 3 ? 'warn' : '';
      hush.fill.style.transform = `scaleX(${state.hush / state.T.hushMax})`;
      text(goal, `${state.district.name}: ${Math.ceil(state.district.length - state.p.s)} m to go`);
      text(score, `${state.score.toLocaleString('en-US')} points`);
      text(row, state.row > 1 ? `${state.row} lamps in a row` : '');
      shade.style.opacity = Math.max(away ? 0.55 : 0, Math.min(1, (4 - state.hush) / 4));
      toss.disabled = away;
      tip.hidden = !message;
      if (message) text(tip, message);
    },
    touch,
  };
}
