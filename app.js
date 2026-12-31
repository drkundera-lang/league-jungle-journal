import { VERSION, PLAYER, ERROR_TYPES } from './js/config.js';
import { state, demo, load, saveMatches, saveSettings, onStorageError, normalize, newId, hasNotes, NOTE_FIELDS, exportData, importData } from './js/store.js';
import { syncProfile, syncRecent, syncOlder } from './js/api.js';
import * as S from './js/stats.js';
import { esc, day, hour, route, trend, lpChart, hideTip } from './js/charts.js';
import { demoData } from './js/demo.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const main = $('#main'), sheet = $('#sheet'), M = S.METRICS;
const ui = { result: 'all', champ: '', notes: 'all', q: '', limit: 30, picking: false, pick: [], scope: 'all', by: 'champion', busy: false, more: true };
const TITLES = { resumen: 'Resumen', partidas: 'Partidas', analisis: 'Análisis', diario: 'Diario', ajustes: 'Ajustes' };
const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;
const all = () => S.newestFirst(state.matches), valid = () => all().filter(m => !S.isRemake(m));
const word = m => S.isRemake(m) ? 'Remake' : m.result === 'win' ? 'Victoria' : 'Derrota';

const ask = text => demo || confirm(text);   // la demo no guarda nada, así que no pregunta
let toastTimer;
function toast(text) { const t = $('#toast'); t.textContent = text; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 3500); }
function notice(text, action, fn) {
  const n = $('#notice'); n.hidden = !text; n.textContent = text || '';
  if (action) { const b = document.createElement('button'); b.type = 'button'; b.className = 'link'; b.textContent = action; b.onclick = fn; n.append(' ', b); }
}
let ddragon = null;
// Retratos del CDN público de Riot; si no cargan, quedan las iniciales.
function face(id, size = '') {
  const safe = /^[A-Za-z]+$/.test(id || '') ? (id === 'FiddleSticks' ? 'Fiddlesticks' : id) : null;
  return `<span class="face ${size}" aria-hidden="true">${esc(S.champName(id).slice(0, 2))}${safe && ddragon ? `<img loading="lazy" alt="" src="https://ddragon.leagueoflegends.com/cdn/${ddragon}/img/champion/${safe}.png">` : ''}</span>`;
}
document.addEventListener('error', e => { if (e.target.matches?.('.face img')) e.target.remove(); }, true);

/* ---------- Piezas ---------- */
const chip = m => `<span class="res ${S.isRemake(m) ? 'remake' : m.result}">${word(m)}</span>`;
function row(m) {
  const on = ui.pick.includes(m.id);
  return `<li><button type="button" class="game" data-open="${esc(m.id)}" ${ui.picking ? `aria-pressed="${on}"` : ''}>${face(m.champion)}
    <span class="who"><b>${esc(S.champName(m.champion))}</b><small>${m.enemy ? 'contra ' + esc(S.champName(m.enemy)) : 'Rival sin dato'}</small></span>${chip(m)}
    <span class="kda">${m.kills ?? '–'} / ${m.deaths ?? '–'} / ${m.assists ?? '–'}</span>
    <span class="wide">${S.show('csm', M.csm.fn(m))} <small>CS/min</small></span><span class="wide">${S.show('kp', m.kp)} <small>KP</small></span>
    <span class="when">${hour(m.date)}<small>${m.duration ? Math.round(m.duration) + ' min' : ''}</small></span>
    <span class="flag">${hasNotes(m) ? 'Con notas' : 'Anotar'}</span></button></li>`;
}
function byDay(list, pool = list) {
  let out = '', cur = '';
  for (const m of list) {
    const d = day(m.date, { weekday: 'long', day: 'numeric', month: 'long' });
    if (d !== cur) { const g = pool.filter(x => day(x.date, { weekday: 'long', day: 'numeric', month: 'long' }) === d && !S.isRemake(x)), w = S.wins(g); out += `${cur ? '</ul>' : ''}<h3 class="dayhead">${d[0].toUpperCase() + d.slice(1)}<span>${w} V, ${g.length - w} D</span></h3><ul class="games">`; cur = d; }
    out += row(m);
  }
  return out + (cur ? '</ul>' : '');
}
const rateRow = r => `<li class="rate${r.n < 5 ? ' few' : ''}"><span class="rl">${esc(r.label)}</span><span class="rn">${plural(r.n, 'partida', 'partidas')}</span><span class="bar"><i style="width:${r.wr}%"></i></span><b>${Math.round(r.wr)}%</b></li>`;
const empty = () => `<div class="blank"><h1>Aún no hay partidas</h1><p>Trae tus últimas clasificatorias desde Riot o registra una a mano. Todo se guarda en este dispositivo.</p><p class="acts"><button class="btn main" type="button" data-do="sync">Actualizar</button><button class="btn" type="button" data-do="manual">Registrar partida</button></p></div>`;

/* ---------- Resumen ---------- */
function playerLine() {
  const p = state.settings.profile, r = p?.rankedSolo, a = p?.account;
  return `<div class="player"><b>${esc(a?.gameName || PLAYER.name)}</b><span>#${esc(a?.tagLine || PLAYER.tag)}, ${PLAYER.server}</span>
    ${r ? `<b class="rank">${esc(S.rankName(r))}, ${Number(r.leaguePoints)} LP</b><span>${Number(r.wins)} V, ${Number(r.losses)} D esta temporada</span>` : p ? '<span>Sin rango esta temporada</span>' : ''}</div>`;
}
function headline(list, found) {
  const last = S.sessions(list).at(-1), tail = []; for (const m of list) { if (m.result !== list[0].result) break; tail.push(m); }
  const fresh = Date.now() - S.time(list[0]) < 2 * 36e5;
  if (fresh && list[0].result === 'loss' && tail.length >= 2 && last.length >= 2) return { h: `Llevas ${tail.length} derrotas seguidas.`, p: 'Buen momento para parar y anotar qué pasó mientras lo tienes fresco.', act: list[0] };
  const top = found.find(x => !x.inGame);   // el titular solo habla de lo que se decide antes de jugar
  if (top) return { h: top.title, p: `${top.advice} ${confidence(top)}` };
  return list.length < 20 ? { h: `Llevas ${plural(list.length, 'partida guardada', 'partidas guardadas')}.`, p: 'Con 20 o más, aquí aparecerá el hábito que más separa tus victorias de tus derrotas. Puedes traer partidas anteriores desde Partidas.' }
    : { h: `Ganas ${Math.round(S.winRate(list))}% de tus partidas guardadas.`, p: 'Ningún hábito destaca todavía. Más partidas ayudan a distinguir un patrón de la suerte.' };
}
const confidence = x => `${x.solid ? 'Patrón claro' : 'Indicio, puede ser suerte'} (${x.na} y ${x.nb} partidas).`;
function goalBox(list) {
  const g = state.settings.goal;
  if (!g || !M[g.metric]) return `<section class="goal"><h2>Tu meta</h2><p>Elige una sola cosa que mejorar. La app revisa cada partida nueva y te dice si la cumpliste.</p><button class="btn" type="button" data-do="goal">Elegir meta</button></section>`;
  const since = list.filter(m => S.time(m) >= +new Date(g.since) && S.meets(g, m) !== null), dots = since.slice(0, 10).reverse(), ok = since.filter(m => S.meets(g, m)).length;
  return `<section class="goal"><h2>Tu meta</h2><p class="target">${M[g.metric].name}: ${S.showGoal(g)} o ${M[g.metric].up ? 'más' : 'menos'}</p>
    ${dots.length ? `<ol class="dots">${dots.map(m => { const y = S.meets(g, m); return `<li class="${y ? 'yes' : 'no'}"><span class="sr">${y ? 'Cumplida' : 'No cumplida'}: </span>${S.fmt(M[g.metric].fn(m), g.metric === 'csm' ? 1 : 0)}</li>`; }).join('')}</ol><p>Cumplida en ${ok} de ${plural(since.length, 'partida', 'partidas')} desde el ${day(g.since)}.</p>` : `<p>Empieza a contar con tu próxima partida.</p>`}
    <button class="btn" type="button" data-do="goal">Cambiar meta</button></section>`;
}
function resumen() {
  const list = valid(); if (!list.length) return void (main.innerHTML = playerLine() + empty());
  const found = S.findings(list), h = headline(list, found), now = list.slice(0, 20), before = list.slice(20, 40), cmp = before.length >= 10;
  const line = (name, a, b, d, unit, up) => {
    const diff = a === null || b === null ? null : a - b, flat = diff === null || Math.abs(diff) < Math.max(.5 / 10 ** d, Math.abs(b) * .05);
    return `<tr><th scope="row">${name}</th><td>${S.fmt(a, d)}${a === null ? '' : unit}</td>${cmp ? `<td>${S.fmt(b, d)}${b === null ? '' : unit}</td><td>${diff === null ? '–' : flat ? 'Similar' : `<span class="delta ${diff > 0 === up ? 'good' : 'bad'}">${diff > 0 ? '+' : '−'}${S.fmt(Math.abs(diff), d)}<span class="sr">, ${diff > 0 === up ? 'mejor' : 'peor'}</span></span>`}</td>` : ''}</tr>`;
  };
  main.innerHTML = `${playerLine()}<div class="lead"><h1>${esc(h.h)}</h1><p>${esc(h.p)}</p>${h.act ? `<button class="btn main" type="button" data-open="${esc(h.act.id)}">Anotar la última</button>` : ''}</div>
    <section class="trailbox"><div class="hd"><h2>Tu ruta</h2><p id="rt"></p></div><div id="route" class="chart"></div>
      <ul class="legend"><li><i class="k win"></i>Victoria, sube uno</li><li><i class="k loss"></i>Derrota, baja uno</li><li><i class="k noted"></i>Tiene notas</li></ul></section>
    <div class="two"><section><h2>Tus últimas ${now.length} partidas</h2><div class="scroll"><table class="nums"><thead><tr><th></th><th scope="col">Ahora</th>${cmp ? `<th scope="col">${before.length} anteriores</th><th scope="col">Cambio</th>` : ''}</tr></thead><tbody>
      ${line('Victorias', S.winRate(now), S.winRate(before), 0, '%', true)}${['kda', 'deaths', 'csm', 'kp', 'wards'].map(k => line(M[k].name, S.avg(now, M[k].fn), S.avg(before, M[k].fn), M[k].d, M[k].unit || '', M[k].up)).join('')}</tbody></table></div></section>${goalBox(list)}</div>
    <section><div class="hd"><h2>Partidas recientes</h2><a href="#partidas">Ver todas</a></div>${byDay(all().slice(0, 6), all())}</section>`;
  const r = route($('#route'), list, m => openMatch(m.id));
  $('#rt').textContent = `Últimas ${r.n} partidas: ${r.net > 0 ? `${r.net} victorias más que derrotas` : r.net < 0 ? `${-r.net} derrotas más que victorias` : 'mismas victorias que derrotas'}. Toca un punto para abrirla.`.replace('1 victorias', '1 victoria').replace('1 derrotas', '1 derrota');
}

/* ---------- Partidas ---------- */
function filtered() {
  const q = ui.q.trim().toLowerCase();
  return all().filter(m => (ui.result === 'all' || m.result === ui.result) && (!ui.champ || m.champion === ui.champ) && (ui.notes === 'all' || hasNotes(m) === (ui.notes === 'yes'))
    && (!q || [S.champName(m.champion), m.champion, S.champName(m.enemy), m.enemy, ...NOTE_FIELDS.map(k => m[k])].join(' ').toLowerCase().includes(q)));
}
const opt = (v, t, cur) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(t)}</option>`;
function partidas() {
  if (!state.matches.length) return void (main.innerHTML = empty());
  const champs = [...new Set(all().map(m => m.champion))].filter(Boolean).sort();
  main.innerHTML = `<div class="hd page"><h1>Partidas</h1><div class="acts"><button class="btn" type="button" data-do="pick">${ui.picking ? 'Cancelar comparación' : 'Comparar dos'}</button><button class="btn" type="button" data-do="manual">Registrar partida</button></div></div>
    <div class="filters"><label>Buscar<input id="q" type="search" value="${esc(ui.q)}" placeholder="Campeón, rival o nota"></label>
    <label>Resultado<select data-f="result">${opt('all', 'Todos', ui.result)}${opt('win', 'Victorias', ui.result)}${opt('loss', 'Derrotas', ui.result)}</select></label>
    <label>Campeón<select data-f="champ">${opt('', 'Todos', ui.champ)}${champs.map(c => opt(c, S.champName(c), ui.champ)).join('')}</select></label>
    <label>Notas<select data-f="notes">${opt('all', 'Todas', ui.notes)}${opt('yes', 'Con notas', ui.notes)}${opt('no', 'Sin notas', ui.notes)}</select></label></div>
    ${ui.picking ? `<p class="hint">Elige dos partidas de la lista. Llevas ${ui.pick.length} de 2.</p>` : ''}<div id="list"></div>`;
  drawList();
}
function drawList() {
  const list = filtered(), v = list.filter(m => !S.isRemake(m));
  $('#list').innerHTML = !list.length ? `<div class="blank"><h2>Ninguna partida coincide</h2><button class="btn" type="button" data-do="clearfilters">Quitar filtros</button></div>`
    : `<p class="quiet">${plural(list.length, 'partida', 'partidas')}${v.length ? `, ${Math.round(S.winRate(v))}% de victorias` : ''}</p>${byDay(list.slice(0, ui.limit), list)}
      <p class="acts center">${list.length > ui.limit ? '<button class="btn" type="button" data-do="showmore">Mostrar más</button>' : ''}${!demo && ui.more ? '<button class="btn" type="button" data-do="older">Traer anteriores de Riot</button>' : ''}</p>`;
}

/* ---------- Análisis ---------- */
const BY = { champion: 'Campeón', enemy: 'Jungla rival', prev: 'Tras ganar o perder', nth: 'Orden en la sesión', day: 'Horario', length: 'Duración' };
function analisis() {
  const every = valid(); if (!every.length) return void (main.innerHTML = empty());
  const champs = S.split(every, 'champion').filter(c => c.n >= 5);
  if (ui.scope !== 'all' && !champs.some(c => c.list[0].champion === ui.scope)) ui.scope = 'all';
  const list = ui.scope === 'all' ? every : every.filter(m => m.champion === ui.scope);
  const found = S.findings(list).slice(0, 5), W = list.filter(m => m.result === 'win'), L = list.filter(m => m.result === 'loss'), lp = state.settings.lp;
  main.innerHTML = `<div class="hd page"><h1>Análisis</h1><label class="inline">Partidas con<select id="scope">${opt('all', `Todos los campeones (${every.length})`, ui.scope)}${champs.map(c => opt(c.list[0].champion, `${c.label} (${c.n})`, ui.scope)).join('')}</select></label></div>
    <section><h2>Qué cambia tu porcentaje de victorias</h2>${found.length ? `<ul class="finds">${found.map(x => `<li><b>${esc(x.title)}</b><p>${esc(x.advice)}</p><small class="${x.solid ? 'solid' : ''}">${confidence(x)}</small></li>`).join('')}</ul><p class="quiet">La app revisa muchos hábitos a la vez, así que alguno puede salir por casualidad. Confía más en los que se mantienen al sumar partidas.</p>` : `<p class="quiet">${list.length < 20 ? `Hacen falta 20 partidas y hay ${list.length}. Trae más desde Partidas.` : 'Ningún hábito destaca en esta muestra.'}</p>`}</section>
    <section><div class="hd"><h2>Porcentaje de victorias por</h2></div><div class="seg" role="group" aria-label="Agrupar por">${Object.entries(BY).map(([k, t]) => `<button type="button" data-by="${k}" aria-pressed="${ui.by === k}">${t}</button>`).join('')}</div><div id="rates"></div></section>
    <section><h2>Tus victorias frente a tus derrotas</h2>${W.length && L.length ? `<ul class="legend"><li><i class="k win"></i>Promedio al ganar</li><li><i class="k loss"></i>Promedio al perder</li></ul><ul class="bells">${Object.keys(M).map(k => bell(k, W, L, list)).join('')}</ul><p class="quiet">Muestra qué acompaña a cada resultado, no qué lo causa.</p>` : '<p class="quiet">Hacen falta victorias y derrotas para comparar.</p>'}</section>
    <section><h2>Evolución</h2><p class="quiet">Últimas ${Math.min(60, list.length)} partidas. Los puntos son partidas, la línea es el promedio de las 10 más recientes y la punteada, el promedio de todas.</p><div class="minis">${['csm', 'deaths', 'kp', 'wards', 'gpm', 'dpm'].map(k => `<div><h3>${M[k].name}</h3><div class="chart" data-trend="${k}"></div></div>`).join('')}</div></section>
    <section><h2>LP en el tiempo</h2>${lp.length > 1 ? '<div id="lp" class="chart"></div>' : '<p class="quiet">Riot no entrega el historial de LP. La app lo anota cada vez que actualizas, así que la gráfica aparecerá con el próximo cambio.</p>'}</section>`;
  drawRates(list);
  $$('[data-trend]').forEach(el => trend(el, list, el.dataset.trend));
  if ($('#lp')) lpChart($('#lp'), lp);
}
function scoped() { const v = valid(); return ui.scope === 'all' ? v : v.filter(m => m.champion === ui.scope); }
function drawRates(list = scoped()) {
  const rows = S.split(list, ui.by), top = rows.slice(0, 10);
  $('#rates').innerHTML = rows.length ? `<ul class="rates">${top.map(rateRow).join('')}</ul><p class="quiet">La marca vertical es 50%.${top.some(r => r.n < 5) ? ' En tono apagado, los que tienen menos de 5 partidas.' : ''}${rows.length > 10 ? ` Se muestran los 10 más frecuentes de ${rows.length}.` : ''}</p>` : '<p class="quiet">Tus partidas no tienen este dato.</p>';
}
function bell(k, W, L, list) {
  const a = S.avg(W, M[k].fn), b = S.avg(L, M[k].fn); if (a === null || b === null) return '';
  const v = list.map(M[k].fn).filter(x => x !== null).sort((x, y) => x - y), lo = v[Math.floor(v.length * .1)], hi = v[Math.floor((v.length - 1) * .9)] || 1, P = x => Math.max(2, Math.min(98, (x - lo) / (hi - lo || 1) * 100));
  return `<li><span class="rl">${M[k].name}</span><span class="bell"><i class="link2" style="left:${Math.min(P(a), P(b))}%;width:${Math.abs(P(a) - P(b))}%"></i><i class="k loss" style="left:${P(b)}%"></i><i class="k win" style="left:${P(a)}%"></i></span><span class="pair"><b>${S.show(k, a)}</b> al ganar, <b>${S.show(k, b)}</b> al perder</span></li>`;
}

/* ---------- Diario ---------- */
function diario() {
  const list = all(); if (!list.length) return void (main.innerHTML = empty());
  const noted = list.filter(hasNotes), pending = list.filter(m => m.result === 'loss' && !hasNotes(m) && !S.isRemake(m)).slice(0, 3), errs = [...S.groupBy(noted, m => m.errorType)].sort((a, b) => b[1].length - a[1].length), max = errs[0]?.[1].length, next = noted.filter(m => m.next).slice(0, 3);
  main.innerHTML = `<div class="hd page"><h1>Diario</h1><button class="btn" type="button" data-do="manual">Registrar partida</button></div>
    ${pending.length ? `<section><h2>Derrotas sin anotar</h2><p class="quiet">Un minuto por partida basta: qué falló y qué harás distinto.</p><ul class="games">${pending.map(row).join('')}</ul></section>` : ''}
    ${next.length ? `<section><h2>Lo que te propusiste</h2><ul class="next">${next.map(m => `<li><b>${esc(m.next)}</b><small>${esc(S.champName(m.champion))}, ${day(m.date)}</small></li>`).join('')}</ul></section>` : ''}
    ${errs.length ? `<section><h2>Errores que más repites</h2><ul class="rates count">${errs.map(([k, l]) => `<li class="rate"><span class="rl">${esc(k)}</span><span class="bar"><i style="width:${l.length / max * 100}%"></i></span><b>${l.length}</b></li>`).join('')}</ul></section>` : ''}
    <section><h2>Notas</h2>${noted.length ? `<ul class="notes">${noted.slice(0, ui.limit).map(m => `<li><button type="button" class="link" data-open="${esc(m.id)}">${esc(S.champName(m.champion))}${m.enemy ? ' contra ' + esc(S.champName(m.enemy)) : ''}, ${day(m.date)}</button> ${chip(m)}
      <dl>${[['Tipo de error', 'errorType'], ['Qué falló', 'mistake'], ['Qué salió bien', 'best'], ['Aprendizaje', 'lesson'], ['Próxima vez', 'next'], ['Pathing', 'pathing']].filter(([, k]) => m[k]).map(([t, k]) => `<div><dt>${t}</dt><dd>${esc(m[k])}</dd></div>`).join('')}</dl></li>`).join('')}</ul>${noted.length > ui.limit ? '<p class="acts center"><button class="btn" type="button" data-do="showmore">Mostrar más</button></p>' : ''}` : '<p class="quiet">Abre cualquier partida para escribir la primera.</p>'}</section>`;
}

/* ---------- Ajustes ---------- */
function ajustes() {
  const s = state.settings, riot = state.matches.filter(m => m.source === 'riot').length;
  main.innerHTML = `<div class="hd page"><h1>Ajustes</h1></div>
    <section><h2>Apariencia</h2><div class="seg" role="group" aria-label="Tema">${[['dark', 'Oscuro'], ['light', 'Claro']].map(([k, t]) => `<button type="button" data-theme-set="${k}" aria-pressed="${s.theme === k}">${t}</button>`).join('')}</div></section>
    <section><h2>Respaldo</h2><p>Hay ${plural(riot, 'partida de Riot', 'partidas de Riot')}, ${plural(state.matches.length - riot, 'registrada', 'registradas')} a mano y ${plural(state.matches.filter(hasNotes).length, 'nota', 'notas')} en este dispositivo. Para pasarlas a otro, exporta aquí e importa allá. Al importar se combinan las notas y no se duplica nada.</p>
      <p class="acts"><button class="btn main" type="button" data-do="export">Exportar respaldo</button><label class="btn">Importar respaldo<input id="file" class="sr" type="file" accept=".json,application/json"></label></p></section>
    <section><h2>Borrar datos</h2><p>Quita de este dispositivo todas las partidas y notas. Las de Riot se pueden volver a traer, las notas no.</p><p class="acts"><button class="btn bad" type="button" data-do="wipe">Borrar todo</button></p></section>
    <p class="quiet">Versión ${VERSION}. ${s.lastSync ? `Última actualización: ${day(s.lastSync)}, ${hour(s.lastSync)}. ` : ''}Este proyecto no está avalado por Riot Games.</p>`;
}

/* ---------- Panel lateral: partida, meta, comparar, registro ---------- */
let guard = null, opener = null;
function openSheet(html) { opener ??= document.activeElement; sheet.innerHTML = html; guard = null; hideTip(); if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0; $('#sheet-title').focus(); }
function closeSheet(force) { if (!force && guard?.() && !ask('Hay cambios sin guardar. ¿Cerrar de todos modos?')) return; guard = null; sheet.close(); }
sheet.addEventListener('cancel', e => { e.preventDefault(); closeSheet(); });
sheet.addEventListener('close', () => { const id = opener?.dataset?.open; const el = opener?.isConnected ? opener : id && $(`[data-open="${CSS.escape(id)}"]`); opener = null; el?.focus?.(); });
sheet.addEventListener('mousedown', e => { if (e.target === sheet) closeSheet(); });
const head = t => `<div class="sh"><h2 id="sheet-title" tabindex="-1">${t}</h2><button class="btn" type="button" data-do="close">Cerrar</button></div>`;
const area = (k, t, m, ph = '') => `<label>${t}<textarea name="${k}" rows="2" placeholder="${ph}">${esc(m[k])}</textarea></label>`;
const noteFields = m => `<fieldset><legend>Tipo de error principal</legend><div class="chips">${['', ...ERROR_TYPES].map(e => `<label><input type="radio" name="errorType" value="${esc(e)}"${(m.errorType || '') === e ? ' checked' : ''}><span>${e || 'Ninguno'}</span></label>`).join('')}</div></fieldset>
  ${area('mistake', 'Qué falló', m, 'Forcé un gank sin prioridad en bot')}${area('next', 'Qué harás distinto la próxima vez', m, 'Confirmar oleadas antes de gankear')}
  <details${m.best || m.lesson || m.pathing ? ' open' : ''}><summary>Más notas</summary>${area('best', 'Qué salió bien', m)}${area('lesson', 'Aprendizaje', m)}${area('pathing', 'Pathing', m)}</details>`;
function openMatch(id) {
  const m = state.matches.find(x => x.id === id); if (!m) return;
  const list = valid(), same = list.filter(x => x.champion === m.champion && x !== m), base = same.length >= 5 ? same : list.filter(x => x !== m), order = all(), i = order.indexOf(m);
  openSheet(`${head(`${esc(S.champName(m.champion))}${m.enemy ? ' contra ' + esc(S.champName(m.enemy)) : ''}`)}
    <p class="meta">${chip(m)}<span>${day(m.date, { weekday: 'long', day: 'numeric', month: 'long' })}, ${hour(m.date)}${m.duration ? `, ${Math.round(m.duration)} min` : ''}${m.patch ? `, parche ${esc(m.patch)}` : ''}</span></p>
    <p class="big">${m.kills ?? '–'} / ${m.deaths ?? '–'} / ${m.assists ?? '–'}</p>
    <form id="notes"><h3>Notas</h3>${noteFields(m)}<p class="acts"><button class="btn main">Guardar notas</button></p></form>
    <h3>Frente a tu promedio${same.length >= 5 ? ` con ${esc(S.champName(m.champion))}` : ''}</h3>
    <table class="nums"><thead><tr><th></th><th scope="col">Esta</th><th scope="col">Promedio</th></tr></thead><tbody>${Object.keys(M).map(k => { const v = M[k].fn(m), a = S.avg(base, M[k].fn), good = v !== null && a !== null && (M[k].up ? v > a * 1.1 : v < a * .9), bad = v !== null && a !== null && (M[k].up ? v < a * .9 : v > a * 1.1); return `<tr><th scope="row">${M[k].name}</th><td><span class="${good ? 'delta good' : bad ? 'delta bad' : ''}">${S.show(k, v)}${good ? '<span class="sr">, mejor</span>' : bad ? '<span class="sr">, peor</span>' : ''}</span></td><td>${S.show(k, a)}</td></tr>`; }).join('')}</tbody></table>
    <p class="acts spread">${order[i + 1] ? `<button class="btn" type="button" data-open="${esc(order[i + 1].id)}">Anterior</button>` : '<span></span>'}${m.source !== 'riot' ? `<button class="btn" type="button" data-edit="${esc(m.id)}">Editar datos</button><button class="btn bad" type="button" data-del="${esc(m.id)}">Eliminar</button>` : ''}${order[i - 1] ? `<button class="btn" type="button" data-open="${esc(order[i - 1].id)}">Siguiente</button>` : '<span></span>'}</p>`);
  const form = $('#notes'), read = () => JSON.stringify([...new FormData(form)]), first = read(); guard = () => read() !== first;
  form.onsubmit = e => { e.preventDefault(); const d = new FormData(form); for (const k of NOTE_FIELDS) m[k] = String(d.get(k) || '').trim() || null; m.notesAt = new Date().toISOString(); const ok = saveMatches(); closeSheet(true); render(); if (ok) toast('Notas guardadas.'); };
}
function openGoal() {
  const g = state.settings.goal, list = valid(), keys = ['deaths', 'csm', 'kp', 'wards'];
  openSheet(`${head('Elegir meta')}<form id="goal"><fieldset><legend>Qué quieres mejorar</legend><div class="chips">${keys.map((k, i) => `<label><input type="radio" name="metric" value="${k}"${(g?.metric || keys[0]) === k ? ' checked' : ''}><span>${M[k].name}</span></label>`).join('')}</div></fieldset>
    <label><span id="gl"></span><input name="target" type="number" min="0" step="0.1" required inputmode="decimal"></label><p class="quiet" id="gs"></p><p class="acts"><button class="btn main">Guardar meta</button>${g ? '<button class="btn" type="button" data-do="nogoal">Quitar meta</button>' : ''}</p></form>`);
  const form = $('#goal'), fill = first => { const k = form.metric.value, s = S.suggestTarget(list, k); form.target.value = first && g?.metric === k ? g.target : s; $('#gl').textContent = `Por partida, ${M[k].up ? 'al menos' : 'como máximo'}`; $('#gs').textContent = `Tu promedio reciente es ${S.show(k, S.avg(list.slice(0, 40), M[k].fn))}. Te sugerimos ${S.showGoal({ metric: k, target: s })}, que ya logras en unas 4 de cada 10 partidas.`; };
  fill(true); $$('[name=metric]', form).forEach(x => x.onchange = () => fill());
  form.onsubmit = e => { e.preventDefault(); state.settings.goal = { metric: form.metric.value, target: Number(form.target.value), since: new Date().toISOString() }; saveSettings(); closeSheet(true); render(); toast('Meta guardada.'); };
}
function openCompare() {
  const [a, b] = ui.pick.map(id => state.matches.find(m => m.id === id)), name = m => `${esc(S.champName(m.champion))}<small>${day(m.date)}, ${hour(m.date)}</small>${chip(m)}`;
  openSheet(`${head('Comparación')}<table class="nums cmp"><thead><tr><th></th><th scope="col">${name(a)}</th><th scope="col">${name(b)}</th></tr></thead><tbody>
    <tr><th scope="row">Rival</th><td>${esc(S.champName(a.enemy))}</td><td>${esc(S.champName(b.enemy))}</td></tr><tr><th scope="row">Duración</th><td>${S.fmt(a.duration, 0)} min</td><td>${S.fmt(b.duration, 0)} min</td></tr>
    ${Object.keys(M).map(k => { const x = M[k].fn(a), y = M[k].fn(b), w = x === null || y === null || x === y ? 0 : (x > y) === M[k].up ? 1 : 2, c = (v, on) => `<td>${on ? `<b class="best">${S.show(k, v)}<span class="sr">, mejor</span></b>` : S.show(k, v)}</td>`; return `<tr><th scope="row">${M[k].name}</th>${c(x, w === 1)}${c(y, w === 2)}</tr>`; }).join('')}</tbody></table>`);
  ui.picking = false; ui.pick = []; render();
}
function openManual(id) {
  const m = state.matches.find(x => x.id === id) || {}, d = m.date ? new Date(m.date) : new Date(), local = new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
  const num = (k, t, max = '', step = 1) => `<label>${t}<input name="${k}" type="number" inputmode="decimal" min="0" ${max && `max="${max}"`} step="${step}" value="${m[k] ?? ''}"></label>`;
  openSheet(`${head(id ? 'Editar partida' : 'Registrar partida')}<form id="manual"><div class="grid"><label>Campeón<input name="champion" required maxlength="40" value="${esc(m.champion)}"></label><label>Jungla rival<input name="enemy" maxlength="40" value="${esc(m.enemy)}"></label>
    <label>Resultado<select name="result">${opt('win', 'Victoria', m.result)}${opt('loss', 'Derrota', m.result)}</select></label><label>Fecha y hora<input name="date" type="datetime-local" required value="${local}"></label>
    ${num('kills', 'Asesinatos')}${num('deaths', 'Muertes')}${num('assists', 'Asistencias')}${num('duration', 'Duración (min)', 120, .1)}${num('cs', 'CS total')}${num('kp', 'Participación en kills (%)', 100)}${num('gold', 'Oro total')}${num('damage', 'Daño a campeones')}${num('wards', 'Wards colocados')}${num('wardsKilled', 'Wards destruidos')}</div>
    <p class="quiet">Lo que dejes vacío no cuenta en los promedios.</p>${noteFields(m)}<p class="acts"><button class="btn main">Guardar partida</button></p></form>`);
  const form = $('#manual'), read = () => JSON.stringify([...new FormData(form)]), first = read(); guard = () => read() !== first;
  form.onsubmit = e => {
    e.preventDefault(); const o = Object.fromEntries(new FormData(form)); for (const k in o) o[k] = o[k].trim() || null;
    const now = new Date().toISOString(), clean = normalize({ ...m, ...o, date: new Date(o.date).toISOString(), id: m.id || newId(), source: 'manual', createdAt: m.createdAt || now, notesAt: now });
    if (id) Object.assign(m, clean); else state.matches.push(clean);
    const ok = saveMatches(); closeSheet(true); render(); if (ok) toast('Partida guardada.');
  };
}

/* ---------- Acciones ---------- */
async function sync(quiet) {
  if (demo) return toast('Estás viendo datos de ejemplo.');
  if (ui.busy) return; ui.busy = true; const b = $('#sync'); b.disabled = true; b.textContent = 'Actualizando…';
  const [p, r] = await Promise.allSettled([syncProfile(), syncRecent()]), err = r.reason || p.reason;
  ui.busy = false; b.disabled = false; b.textContent = 'Actualizar';
  if (err) notice(`${err.message} ${state.matches.length ? 'Ves lo último guardado.' : ''}`, 'Reintentar', () => sync()); else notice('');
  if (r.value) toast(plural(r.value, 'partida nueva.', 'partidas nuevas.')); else if (!err && !quiet) toast('Ya estabas al día.');
  if (r.value || !quiet || current() === 'resumen') render();
}
const ACT = {
  sync: () => sync(), manual: () => openManual(), goal: openGoal, close: () => closeSheet(),
  nogoal() { state.settings.goal = null; saveSettings(); closeSheet(true); render(); },
  pick() { ui.picking = !ui.picking; ui.pick = []; partidas(); },
  clearfilters() { Object.assign(ui, { result: 'all', champ: '', notes: 'all', q: '' }); partidas(); },
  showmore() { ui.limit += 30; current() === 'diario' ? diario() : drawList(); },
  async older(b) {
    if (ui.busy) return; ui.busy = true; b.disabled = true; b.textContent = 'Trayendo…';
    try { const r = await syncOlder(); ui.more = r.more; ui.limit += r.added; toast(r.added ? plural(r.added, 'partida anterior.', 'partidas anteriores.') : 'No hay partidas anteriores.'); notice(''); }
    catch (e) { notice(e.message); }
    ui.busy = false; if (current() === 'partidas') drawList();
  },
  export() { if (demo) return toast('En la demo no hay nada que exportar.'); const u = URL.createObjectURL(new Blob([exportData()], { type: 'application/json' })), a = document.createElement('a'); a.href = u; a.download = `diario-jungla-${new Date().toLocaleDateString('en-CA')}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1000); toast('Respaldo exportado.'); },
  wipe() { if (!ask('¿Borrar todas las partidas y notas de este dispositivo? No se puede deshacer.')) return; state.matches = []; saveMatches(); try { localStorage.removeItem('ljj_v1_antes_de_v4'); } catch { /* sin almacenamiento */ } render(); toast('Datos borrados.'); },
};
document.addEventListener('click', e => {
  const t = e.target.closest('[data-do],[data-open],[data-by],[data-theme-set],[data-edit],[data-del]'); if (!t) return; const d = t.dataset;
  if (d.do) ACT[d.do](t);
  else if (d.by) { ui.by = d.by; $$('[data-by]').forEach(b => b.setAttribute('aria-pressed', b === t)); drawRates(); }
  else if (d.themeSet) { state.settings.theme = d.themeSet; saveSettings(); theme(); $$('[data-theme-set]').forEach(b => b.setAttribute('aria-pressed', b === t)); }
  else if (d.edit) openManual(d.edit);
  else if (d.del) { if (ask('¿Eliminar esta partida y sus notas?')) { state.matches = state.matches.filter(m => m.id !== d.del); saveMatches(); closeSheet(true); render(); toast('Partida eliminada.'); } }
  else if (ui.picking && !sheet.open) { ui.pick = ui.pick.includes(d.open) ? ui.pick.filter(x => x !== d.open) : [...ui.pick, d.open]; if (ui.pick.length === 2) openCompare(); else { const y = scrollY; partidas(); scrollTo(0, y); $(`[data-open="${CSS.escape(d.open)}"]`)?.focus(); } }
  else if (!sheet.open || !guard?.() || ask('Hay cambios sin guardar. ¿Continuar?')) openMatch(d.open);
});
main.addEventListener('input', e => { if (e.target.id === 'q') { ui.q = e.target.value; ui.limit = 30; drawList(); } });
main.addEventListener('change', async e => {
  const t = e.target;
  if (t.dataset.f) { ui[t.dataset.f] = t.value; ui.limit = 30; drawList(); }
  else if (t.id === 'scope') { ui.scope = t.value; const y = scrollY; analisis(); scrollTo(0, y); $('#scope').focus(); }
  else if (t.id === 'file' && t.files[0]) {
    try { const r = importData(await t.files[0].text()); ajustes(); toast(`${plural(r.added, 'partida importada', 'partidas importadas')} y ${plural(r.notes, 'nota combinada', 'notas combinadas')}.${r.skipped ? ` ${r.skipped} no se pudieron leer.` : ''}`); }
    catch { toast('Ese archivo no es un respaldo de esta app.'); t.value = ''; }
  }
});
$('#sync').onclick = () => sync();

/* ---------- Arranque ---------- */
const VIEWS = { resumen, partidas, analisis, diario, ajustes };
const current = () => { const h = location.hash.slice(1); return VIEWS[h] ? h : 'resumen'; };
function render() { hideTip(); VIEWS[current()](); }
function theme() { const t = state.settings.theme === 'light' ? 'light' : 'dark'; document.documentElement.dataset.theme = t; $('meta[name=theme-color]').content = t === 'light' ? '#f3f6f1' : '#17231f'; }
function go() {
  if (location.hash === '#main') return;
  const v = current(); if (sheet.open) closeSheet(true);
  if (v !== 'partidas') { ui.picking = false; ui.pick = []; } ui.limit = 30;
  $$('nav a').forEach(a => a.hash === '#' + v ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  document.title = `${TITLES[v]}, Shadowstrike`; render(); scrollTo(0, 0);
}
addEventListener('hashchange', go);
let width = innerWidth, rt; addEventListener('resize', () => { if (innerWidth === width) return; width = innerWidth; clearTimeout(rt); rt = setTimeout(() => ['resumen', 'analisis'].includes(current()) && render(), 150); });
onStorageError(() => notice('No se pudo guardar: el navegador no tiene espacio o bloquea el almacenamiento. Exporta un respaldo en Ajustes.'));
load(); if (demo) { const d = demoData(); state.matches = d.matches; Object.assign(state.settings, { lp: d.lp, profile: d.profile, goal: { metric: 'deaths', target: 5, since: new Date(Date.now() - 6 * 864e5).toISOString() } }); }
theme(); go();
if (demo) notice('Estás viendo datos de ejemplo. Nada de lo que cambies se guarda.'); else sync(true);
if (!window.LJJ_DEMO) fetch('https://ddragon.leagueoflegends.com/api/versions.json').then(r => r.json()).then(v => { if (/^[\d.]+$/.test(v[0])) { ddragon = v[0]; if (!sheet.open && !main.contains(document.activeElement)) render(); } }).catch(() => {});
if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !demo) navigator.serviceWorker.register('./sw.js').catch(() => {});
