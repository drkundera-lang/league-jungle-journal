// Gráficas en SVG, sin librerías. Los colores vienen de las variables de styles.css.
import { METRICS, show, fmt, champName, sessions, ladder, ladderName, rankName } from './stats.js';
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const day = (d, o = { day: 'numeric', month: 'short' }) => new Date(d).toLocaleDateString('es-MX', o);
export const hour = d => new Date(d).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
const f = n => n.toFixed(1);
const tip = () => document.getElementById('tip');
function showTip(html, x, y) {
  const t = tip(); t.innerHTML = html; t.hidden = false;
  const w = t.offsetWidth, h = t.offsetHeight;
  t.style.left = Math.max(8, Math.min(innerWidth - w - 8, x - w / 2)) + 'px';
  t.style.top = (y - h - 16 < 8 ? y + 20 : y - h - 16) + 'px';
}
export const hideTip = () => { tip().hidden = true; };
// Conecta puntero y teclado con una serie de puntos {x, y, html}
function interactive(el, pts, onPick) {
  const svg = el.querySelector('svg'), mark = svg.querySelector('.cursor'); let i = -1;
  const focus = n => {
    i = Math.max(0, Math.min(pts.length - 1, n)); const p = pts[i], r = svg.getBoundingClientRect();
    mark.setAttribute('transform', `translate(${p.x} ${p.y})`); mark.style.display = '';
    showTip(p.html, r.left + p.x, r.top + p.y); el.querySelector('[aria-live]').textContent = p.say || '';
  };
  const near = e => { const x = e.clientX - svg.getBoundingClientRect().left; return pts.reduce((b, p, n) => Math.abs(p.x - x) < Math.abs(pts[b].x - x) ? n : b, 0); };
  const out = () => { mark.style.display = 'none'; hideTip(); };
  svg.onpointermove = e => focus(near(e)); svg.onpointerleave = out; svg.onblur = out;
  svg.onfocus = () => { if (svg.matches(':focus-visible')) focus(pts.length - 1); };
  if (onPick) svg.onclick = e => { hideTip(); onPick(near(e)); };
  svg.onkeydown = e => {
    const to = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: pts.length - 1 }[e.key];
    if (to !== undefined) { e.preventDefault(); focus(to); } else if (e.key === 'Enter' && onPick && i >= 0) { hideTip(); onPick(i); }
  };
}
const gameTip = m => `<b>${m.result === 'win' ? 'Victoria' : 'Derrota'} con ${esc(champName(m.champion))}</b>${m.enemy ? `<span>contra ${esc(champName(m.enemy))}</span>` : ''}<span>${m.kills ?? '–'} / ${m.deaths ?? '–'} / ${m.assists ?? '–'}, ${show('csm', METRICS.csm.fn(m))} CS/min</span><span>${day(m.date)}, ${hour(m.date)}</span>`;

// La ruta: cada victoria sube un escalón y cada derrota baja uno.
export function route(el, newest, onPick) {
  const W = el.clientWidth, H = W < 600 ? 230 : 270, L = 34, R = 18, T = 24, B = 34;
  const n = Math.min(newest.length, W < 600 ? 20 : 40), list = newest.slice(0, n).reverse();
  let v = 0; const val = list.map(m => v += m.result === 'win' ? 1 : -1);
  const lo = Math.min(0, ...val), hi = Math.max(0, ...val), span = Math.max(4, hi - lo);
  const step = (W - L - R) / Math.max(1, n), X = i => L + step * (i + .5), Y = k => T + (hi + (span - hi + lo) / 2 - k) / span * (H - T - B);
  let bands = '', i = 0, lastLabel = -99;
  sessions(list).forEach((s, k) => {
    const x = L + step * i, w = step * s.length;
    if (k % 2) bands += `<rect class="band" x="${f(x)}" y="0" width="${f(w)}" height="${H - B + 8}"/>`;
    if (x + w / 2 - lastLabel > 52 && x + w / 2 > L + 12 && x + w / 2 < W - 20) { bands += `<text class="ax" x="${f(x + w / 2)}" y="${H - 8}" text-anchor="middle">${day(s[0].date)}</text>`; lastLabel = x + w / 2; }
    i += s.length;
  });
  const pts = [[L, Y(0)], ...val.map((k, j) => [X(j), Y(k)])], r = W < 600 ? 5.5 : 6.5;
  const line = pts.map((p, j) => (j ? 'L' : 'M') + f(p[0]) + ' ' + f(p[1])).join('');
  const ticks = [...new Set([lo, 0, hi])];
  const nodes = list.map((m, j) => {
    const [x, y] = pts[j + 1], note = m.errorType || m.mistake || m.lesson || m.next || m.best || m.pathing;
    return (note ? `<circle class="noted" cx="${f(x)}" cy="${f(y)}" r="${r + 4.5}"/>` : '') + (m.result === 'win'
      ? `<circle class="node win" cx="${f(x)}" cy="${f(y)}" r="${r}"/>`
      : `<rect class="node loss" x="${f(x - r * .88)}" y="${f(y - r * .88)}" width="${f(r * 1.76)}" height="${f(r * 1.76)}" transform="rotate(45 ${f(x)} ${f(y)})"/>`);
  }).join('');
  el.innerHTML = `<svg width="${W}" height="${H}" tabindex="0" role="application" aria-label="Ruta de las últimas ${n} partidas. Usa las flechas para recorrerlas y Enter para abrir una.">${bands}
    ${ticks.map(k => `<line class="${k ? 'grid' : 'zero'}" x1="${L}" x2="${W - R}" y1="${f(Y(k))}" y2="${f(Y(k))}"/><text class="ax" x="${L - 8}" y="${f(Y(k) + 4)}" text-anchor="end">${k > 0 ? '+' + k : k < 0 ? '−' + -k : 0}</text>`).join('')}
    <path class="land" d="${line}L${f(X(n - 1))} ${H - B + 8}L${L} ${H - B + 8}Z"/><path class="trail" d="${line}"/>${nodes}<circle class="cursor" r="${r + 7}" style="display:none"/></svg><span class="sr" aria-live="polite"></span>`;
  interactive(el, list.map((m, j) => ({ x: pts[j + 1][0], y: pts[j + 1][1], html: gameTip(m), say: `${m.result === 'win' ? 'Victoria' : 'Derrota'} con ${champName(m.champion)}, ${day(m.date)}` })), j => onPick(list[j]));
  return { n, net: v };
}
// Una métrica en el tiempo: puntos por partida y promedio móvil de 10.
export function trend(el, newest, key) {
  const M = METRICS[key], list = newest.slice(0, 60).reverse().filter(m => M.fn(m) !== null);
  if (list.length < 5) { el.innerHTML = '<p class="quiet">Hacen falta al menos 5 partidas con este dato.</p>'; return; }
  const W = el.clientWidth, H = 130, L = 40, R = 12, T = 10, B = 12, vals = list.map(M.fn);
  const roll = vals.map((_, i) => { const s = vals.slice(Math.max(0, i - 9), i + 1); return s.reduce((a, b) => a + b, 0) / s.length; });
  const hi = Math.max(...vals), lo = Math.min(...vals), sp = hi - lo || 1, X = i => L + i * (W - L - R) / (list.length - 1), Y = v => T + (hi - v) / sp * (H - T - B);
  const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
  el.innerHTML = `<svg width="${W}" height="${H}" tabindex="0" role="application" aria-label="${M.name}, últimas ${list.length} partidas">
    ${[lo, hi].map(v => `<line class="grid" x1="${L}" x2="${W - R}" y1="${f(Y(v))}" y2="${f(Y(v))}"/><text class="ax" x="${L - 7}" y="${f(Y(v) + 4)}" text-anchor="end">${fmt(v, key === 'csm' || key === 'kda' ? 1 : 0)}</text>`).join('')}
    <line class="mean" x1="${L}" x2="${W - R}" y1="${f(Y(mean))}" y2="${f(Y(mean))}"/>
    ${vals.map((v, i) => `<circle class="dot" cx="${f(X(i))}" cy="${f(Y(v))}" r="2.5"/>`).join('')}
    <path class="serie" d="${roll.slice(4).map((v, i) => (i ? 'L' : 'M') + f(X(i + 4)) + ' ' + f(Y(v))).join('')}"/><circle class="cursor" r="7" style="display:none"/></svg><span class="sr" aria-live="polite"></span>`;
  interactive(el, list.map((m, i) => ({ x: X(i), y: Y(vals[i]), html: `<b>${show(key, vals[i])}</b><span>Promedio de 10: ${show(key, roll[i])}</span><span>${esc(champName(m.champion))}, ${day(m.date)}</span>`, say: show(key, vals[i]) })));
}
export function lpChart(el, lp) {
  const list = lp.slice(-80), v = list.map(ladder), W = el.clientWidth, H = 190, L = 82, R = 14, T = 14, B = 26;
  const lo = Math.min(...v) - 15, hi = Math.max(...v) + 15, X = i => L + i * (W - L - R) / (v.length - 1), Y = k => T + (hi - k) / (hi - lo) * (H - T - B);
  let grid = '', gap = Math.max(1, Math.ceil((hi - lo) / 600)) * 100;
  for (let k = Math.ceil(lo / gap) * gap; k <= hi; k += gap) grid += `<line class="grid" x1="${L}" x2="${W - R}" y1="${f(Y(k))}" y2="${f(Y(k))}"/><text class="ax" x="${L - 8}" y="${f(Y(k) + 4)}" text-anchor="end">${ladderName(k)}</text>`;
  el.innerHTML = `<svg width="${W}" height="${H}" tabindex="0" role="application" aria-label="Evolución de LP">${grid}
    <text class="ax" x="${L}" y="${H - 6}">${day(list[0].t)}</text><text class="ax" x="${W - R}" y="${H - 6}" text-anchor="end">${day(list.at(-1).t)}</text>
    <path class="serie" d="${v.map((k, i) => (i ? 'L' : 'M') + f(X(i)) + ' ' + f(Y(k))).join('')}"/><circle class="cursor" r="7" style="display:none"/></svg><span class="sr" aria-live="polite"></span>`;
  interactive(el, list.map((r, i) => ({ x: X(i), y: Y(v[i]), html: `<b>${esc(rankName(r))}, ${r.lp} LP</b><span>${day(r.t)}, ${hour(r.t)}</span>`, say: `${rankName(r)}, ${r.lp} LP` })));
}
