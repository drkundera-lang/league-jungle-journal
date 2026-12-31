// Cálculos puros: no tocan la pantalla ni el almacenamiento.
import { SESSION_GAP_HOURS, REMAKE_MINUTES } from './config.js';
const div = (a, b) => a === null || a === undefined || !b ? null : a / b;
export const METRICS = {
  deaths: { name: 'Muertes', d: 1, up: false, fn: m => m.deaths ?? null },
  csm:    { name: 'CS por minuto', d: 1, up: true, fn: m => div(m.cs, m.duration) },
  kp:     { name: 'Participación en kills', d: 0, unit: '%', up: true, fn: m => m.kp ?? null },
  kda:    { name: 'KDA', d: 1, up: true, fn: m => m.kills == null || m.assists == null || m.deaths == null ? null : (m.kills + m.assists) / Math.max(1, m.deaths) },
  gpm:    { name: 'Oro por minuto', d: 0, up: true, fn: m => div(m.gold, m.duration) },
  dpm:    { name: 'Daño por minuto', d: 0, up: true, fn: m => div(m.damage, m.duration) },
  wards:  { name: 'Wards colocados', d: 1, up: true, fn: m => m.wards ?? null },
  wardsKilled: { name: 'Wards destruidos', d: 1, up: true, fn: m => m.wardsKilled ?? null },
};
export const fmt = (v, d = 1) => v === null || v === undefined || !Number.isFinite(v) ? '–' : v.toLocaleString('es-MX', { minimumFractionDigits: d, maximumFractionDigits: d });
export const showGoal = g => fmt(g.target, Number.isInteger(g.target) && g.metric !== 'csm' ? 0 : 1) + (METRICS[g.metric].unit || '');
export const show = (k, v) => fmt(v, METRICS[k].d) + (v === null ? '' : METRICS[k].unit || '');
export const isRemake = m => m.duration !== null && m.duration < REMAKE_MINUTES;
export const avg = (list, fn) => { const v = list.map(fn).filter(x => x !== null && Number.isFinite(x)); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
export const wins = l => l.filter(m => m.result === 'win').length;
export const winRate = l => l.length ? wins(l) / l.length * 100 : null;
export const time = m => +new Date(m.date);
export const newestFirst = l => [...l].sort((a, b) => time(b) - time(a));

const ODD = { MonkeyKing: 'Wukong', KSante: "K'Sante", Khazix: "Kha'Zix", RekSai: "Rek'Sai", Belveth: "Bel'Veth", Chogath: "Cho'Gath", Velkoz: "Vel'Koz", Kaisa: "Kai'Sa", KogMaw: "Kog'Maw", FiddleSticks: 'Fiddlesticks', DrMundo: 'Dr. Mundo', Leblanc: 'LeBlanc', Nunu: 'Nunu y Willump', JarvanIV: 'Jarvan IV' };
export const champName = id => !id ? 'Sin dato' : ODD[id] || id.replace(/([a-z])([A-Z])/g, '$1 $2');

// Agrupa por sesión. Recibe cualquier orden; devuelve de la más antigua a la más reciente.
export function sessions(list) {
  const out = [];
  for (const m of [...list].sort((a, b) => time(a) - time(b))) {
    const s = out.at(-1);
    if (s && time(m) - time(s.at(-1)) < SESSION_GAP_HOURS * 36e5) s.push(m); else out.push([m]);
  }
  return out;
}
export function groupBy(list, key) {
  const map = new Map();
  for (const m of list) { const k = key(m); if (k === null || k === undefined || k === '') continue; map.has(k) ? map.get(k).push(m) : map.set(k, [m]); }
  return map;
}
const lengthBand = m => m.duration == null ? null : m.duration < 25 ? 'Menos de 25 min' : m.duration < 30 ? '25 a 30 min' : m.duration < 35 ? '30 a 35 min' : '35 min o más';
const dayBand = m => { const h = new Date(m.date).getHours(); return h < 6 ? 'Madrugada (0 a 6 h)' : h < 12 ? 'Mañana (6 a 12 h)' : h < 18 ? 'Tarde (12 a 18 h)' : 'Noche (18 a 24 h)'; };
const ORDER = {
  length: ['Menos de 25 min', '25 a 30 min', '30 a 35 min', '35 min o más'],
  day: ['Madrugada (0 a 6 h)', 'Mañana (6 a 12 h)', 'Tarde (12 a 18 h)', 'Noche (18 a 24 h)'],
  nth: ['1.ª y 2.ª de la sesión', '3.ª y 4.ª', '5.ª en adelante'],
  prev: ['Primera de la sesión', 'Después de ganar', 'Después de perder', 'Tras 2 o más derrotas'],
};
export function context(list) {   // posición en la sesión y qué pasó justo antes
  const c = new Map();
  for (const s of sessions(list)) {
    let streak = 0;
    s.forEach((m, i) => {
      c.set(m, { nth: ORDER.nth[i < 2 ? 0 : i < 4 ? 1 : 2], prev: ORDER.prev[!i ? 0 : !streak ? 1 : streak === 1 ? 2 : 3] });
      streak = m.result === 'loss' ? streak + 1 : 0;
    });
  }
  return c;
}
export function split(list, by) {
  const c = by === 'nth' || by === 'prev' ? context(list) : null;
  const g = groupBy(list, { champion: m => champName(m.champion), enemy: m => m.enemy ? champName(m.enemy) : null, length: lengthBand, day: dayBand, nth: m => c.get(m).nth, prev: m => c.get(m).prev }[by]);
  const rows = [...g].map(([label, l]) => ({ label, list: l, n: l.length, wr: winRate(l) }));
  return ORDER[by] ? rows.sort((a, b) => ORDER[by].indexOf(a.label) - ORDER[by].indexOf(b.label)) : rows.sort((a, b) => b.n - a.n || b.wr - a.wr);
}
// Diferencia entre dos proporciones, en errores estándar.
export function zScore(a, b) {
  const p = (wins(a) + wins(b)) / (a.length + b.length), se = Math.sqrt(p * (1 - p) * (1 / a.length + 1 / b.length));
  return se ? (winRate(a) - winRate(b)) / 100 / se : 0;
}
const MIN = 10;
const pc = v => Math.round(v) + '%';
// Busca hábitos (cosas que él decide) que cambian su win rate. Ordena por solidez.
export function findings(all) {
  const list = all.filter(m => !isRemake(m)), out = [];
  if (list.length < MIN * 2) return out;
  const c = context(list), add = (yes, title, advice, weight = 1) => {
    const a = list.filter(yes), b = list.filter(m => !yes(m));
    if (a.length < MIN || b.length < MIN) return;
    const z = zScore(a, b), gap = winRate(a) - winRate(b);
    if (Math.abs(z) < 1.3 || Math.abs(gap) < 8) return;
    const t = title(gap > 0, pc(winRate(a)), pc(winRate(b)));
    if (t) out.push({ title: t, advice: advice(gap > 0), na: a.length, nb: b.length, z: Math.abs(z), solid: Math.abs(z) >= 2.5, inGame: weight < 1, rank: Math.abs(z) * weight });
  };
  add(m => /perder|derrotas/.test(c.get(m).prev), (up, a, b) => up ? null : `Justo después de perder ganas ${a}. En el resto, ${b}.`, () => 'Tómate una pausa antes de volver a buscar partida.', 1.4);
  add(m => c.get(m).nth === ORDER.nth[2], (up, a, b) => up ? `Desde la quinta partida de la sesión ganas ${a}. Antes, ${b}.` : `Desde la quinta partida de la sesión bajas a ${a}. Antes ganas ${b}.`, up => up ? 'Calentar te sirve: juega un par de normales antes de clasificatoria.' : 'Prueba a cerrar la sesión en la cuarta partida.', 1.4);
  for (const [name, l] of groupBy(list, m => m.champion)) add(m => m.champion === name, (up, a, b) => `Con ${champName(name)} ganas ${a}. Con los demás, ${b}.`, up => up ? 'Dale prioridad en la selección.' : 'Juégalo en normales hasta que suba, o resérvalo para matchups claros.', 1.2);
  for (const [name] of groupBy(list, m => m.enemy)) add(m => m.enemy === name, (up, a, b) => `Contra ${champName(name)} ganas ${a}. Contra los demás, ${b}.`, up => up ? 'Matchup favorable: puedes jugarlo con más presión.' : 'Considera banearlo o repasa cómo abre su clear.', 1.1);
  for (const label of ORDER.day) add(m => dayBand(m) === label, (up, a, b) => `En horario de ${label.split(' ')[0].toLowerCase()} ganas ${a}. En el resto, ${b}.`, up => up ? 'Si puedes elegir, juega tus clasificatorias a esa hora.' : 'Deja ese horario para normales.');
  // Estas también dependen de cómo va la partida, así que pesan menos.
  const med = k => { const v = list.map(METRICS[k].fn).filter(x => x !== null).sort((a, b) => a - b); return v[v.length >> 1]; };
  const dm = Math.floor(med('deaths'));
  add(m => m.deaths !== null && m.deaths <= dm, (up, a, b) => up ? `Con ${dm} muertes o menos ganas ${a}. Con más, ${b}.` : null, () => 'Morir menos acompaña a tus victorias, aunque también se muere más cuando la partida ya va mal.', .6);
  return out.sort((a, b) => a.inGame - b.inGame || b.solid - a.solid || b.rank - a.rank);
}
// Meta inicial realista: lo que ya logra en cerca de 4 de cada 10 partidas.
export function suggestTarget(list, k) {
  const M = METRICS[k], v = list.slice(0, 40).map(M.fn).filter(x => x !== null).sort((a, b) => M.up ? b - a : a - b);
  if (!v.length) return { deaths: 5, csm: 6, kp: 50, wards: 5 }[k] ?? 1;
  const x = v[Math.floor(v.length * .4)];
  return k === 'csm' ? Math.round(x * 10) / 10 : Math.round(x);
}
export const meets = (goal, m) => { const v = METRICS[goal.metric].fn(m); return v === null ? null : METRICS[goal.metric].up ? v >= goal.target : v <= goal.target; };
const TIERS = ['IRON', 'BRONZE', 'SILVER', 'GOLD', 'PLATINUM', 'EMERALD', 'DIAMOND'], RANKS = ['IV', 'III', 'II', 'I'];
export const TIER_ES = { IRON: 'Hierro', BRONZE: 'Bronce', SILVER: 'Plata', GOLD: 'Oro', PLATINUM: 'Platino', EMERALD: 'Esmeralda', DIAMOND: 'Diamante', MASTER: 'Maestro', GRANDMASTER: 'Gran Maestro', CHALLENGER: 'Retador' };
export const rankName = r => (TIER_ES[r.tier] || r.tier) + (TIERS.includes(r.tier) ? ' ' + r.rank : '');
export const ladder = r => TIERS.includes(r.tier) ? TIERS.indexOf(r.tier) * 400 + RANKS.indexOf(r.rank) * 100 + r.lp : 2800 + r.lp;
export const ladderName = v => v >= 2800 ? 'Maestro' : `${TIER_ES[TIERS[Math.floor(v / 400)]]} ${RANKS[Math.floor(v % 400 / 100)]}`;
