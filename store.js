// Almacenamiento local. Mantiene la clave ljj_v1 y el formato de las versiones 1 a 3.
const KEY = 'ljj_v1', SETTINGS = 'ljj_settings', SAFETY = 'ljj_v1_antes_de_v4', BROKEN = 'ljj_v1_danado';
export const NOTE_FIELDS = ['errorType', 'mistake', 'best', 'lesson', 'next', 'pathing'];
const NUMBERS = ['duration', 'kills', 'deaths', 'assists', 'cs', 'gold', 'damage', 'wards', 'wardsKilled', 'kp'];
const TEXTS = ['id', 'riotMatchId', 'champion', 'enemy', 'patch', 'rank', ...NOTE_FIELDS];

export const demo = new URLSearchParams(location.search).has('demo') || window.LJJ_DEMO === true;
export const state = { matches: [], settings: { theme: 'dark', goal: null, lp: [], profile: null, lastSync: null } };
let onError = () => {};
export const onStorageError = fn => { onError = fn; };

const get = k => { try { return localStorage.getItem(k); } catch { return null; } };
const put = (k, v) => {
  if (demo) return true;
  try { localStorage.setItem(k, v); return true; } catch { onError(); return false; }
};

// Devuelve una partida limpia, o null si no se puede usar.
export function normalize(m) {
  if (!m || typeof m !== 'object') return null;
  const t = new Date(m.date);
  if (isNaN(t) || !['win', 'loss'].includes(m.result)) return null;
  const out = { ...m, date: m.date, result: m.result, source: m.source === 'riot' ? 'riot' : 'manual' };
  for (const k of NUMBERS) {
    const v = m[k];
    out[k] = v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Number(v);
  }
  for (const k of TEXTS) if (out[k] !== undefined && out[k] !== null) out[k] = String(out[k]);
  out.id ||= out.riotMatchId ? 'riot-' + out.riotMatchId : newId();
  return out;
}
export const newId = () => crypto.randomUUID?.() ?? String(Date.now()) + Math.random().toString(16).slice(2);
export const hasNotes = m => NOTE_FIELDS.some(k => m[k]);

export function load() {
  if (demo) return;
  const raw = get(KEY);
  if (raw) {
    try {
      const list = JSON.parse(raw);
      if (!Array.isArray(list)) throw 0;
      if (!get(SAFETY)) put(SAFETY, raw);           // copia intacta antes del primer cambio
      state.matches = list.map(normalize).filter(Boolean);
    } catch { put(BROKEN, raw); }                    // nunca se pisa un historial ilegible
  }
  try { Object.assign(state.settings, JSON.parse(get(SETTINGS) || '{}')); } catch { /* ajustes por defecto */ }
}
export const saveMatches = () => put(KEY, JSON.stringify(state.matches));
export const saveSettings = () => put(SETTINGS, JSON.stringify(state.settings));

// Une partidas nuevas con las guardadas. Si ya existe, conserva las notas más recientes.
export function merge(incoming) {
  const byId = new Map(), byRiot = new Map();
  for (const m of state.matches) { byId.set(m.id, m); if (m.riotMatchId) byRiot.set(m.riotMatchId, m); }
  let added = 0, notes = 0, skipped = 0;
  for (const raw of incoming) {
    const m = normalize(raw);
    if (!m) { skipped++; continue; }
    const old = (m.riotMatchId && byRiot.get(m.riotMatchId)) || byId.get(m.id);
    if (!old) {
      state.matches.push(m); byId.set(m.id, m);
      if (m.riotMatchId) byRiot.set(m.riotMatchId, m);
      added++;
    } else if (hasNotes(m) && (!hasNotes(old) || (m.notesAt || '') > (old.notesAt || ''))) {
      for (const k of [...NOTE_FIELDS, 'notesAt']) old[k] = m[k] ?? null;
      notes++;
    }
  }
  if (added || notes) saveMatches();
  return { added, notes, skipped };
}
export function recordLp(r) {
  if (!r) return;
  const s = state.settings, last = s.lp.at(-1), now = { t: new Date().toISOString(), tier: r.tier, rank: r.rank, lp: r.leaguePoints };
  if (!last || last.tier !== now.tier || last.rank !== now.rank || last.lp !== now.lp) s.lp.push(now);
}
export function exportData() {
  return JSON.stringify({ app: 'League Jungle Journal', schemaVersion: 4, exportedAt: new Date().toISOString(),
    matches: state.matches, lp: state.settings.lp, goal: state.settings.goal }, null, 2);
}
export function importData(text) {
  const j = JSON.parse(text), list = Array.isArray(j) ? j : j?.matches;
  if (!Array.isArray(list)) throw new Error('formato');
  const res = merge(list), s = state.settings;
  if (Array.isArray(j.lp)) {
    const seen = new Set(s.lp.map(x => x.t));
    s.lp = [...s.lp, ...j.lp.filter(x => x && typeof x.t === 'string' && Number.isFinite(x.lp) && !seen.has(x.t))].sort((a, b) => a.t.localeCompare(b.t));
  }
  if (!s.goal && j.goal && typeof j.goal.metric === 'string' && Number.isFinite(j.goal.target)) s.goal = j.goal;
  saveSettings();
  return res;
}
