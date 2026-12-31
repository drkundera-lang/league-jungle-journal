import { API, PAGE_SIZE } from './config.js';
import { state, merge, recordLp, saveSettings } from './store.js';

async function getJson(path) {
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 25000);
  let r;
  try { r = await fetch(API + path, { signal: ctl.signal }); }
  catch { throw new Error(navigator.onLine === false ? 'No hay conexión a internet.' : 'El servidor de datos no respondió.'); }
  finally { clearTimeout(timer); }
  if (r.status === 429) throw new Error('Riot limitó las consultas. Espera dos minutos y vuelve a actualizar.');
  if (r.status === 401 || r.status === 403) throw new Error('Riot rechazó la clave. Hay que renovarla en Cloudflare.');
  if (!r.ok) throw new Error(`El servidor de datos devolvió el error ${r.status}.`);
  try { return await r.json(); } catch { throw new Error('El servidor de datos envió una respuesta ilegible.'); }
}
export async function syncProfile() {
  const p = await getJson('/api/profile');
  state.settings.profile = p;
  recordLp(p.rankedSolo);
  saveSettings();
}
const page = start => getJson(`/api/matches?start=${start}&count=${PAGE_SIZE}`);
const riotCount = () => state.matches.filter(m => m.source === 'riot').length;

// Trae lo nuevo. Si hace días que no se abre la app, sigue hasta empalmar con lo guardado.
export async function syncRecent() {
  const had = riotCount() > 0;
  let start = 0, added = 0;
  for (let i = 0; i < 4; i++) {
    const p = await page(start), list = p.matches || [], n = merge(list).added;
    added += n;
    if (!had || !list.length || n < list.length || p.hasMore === false) break;
    start = p.nextStart ?? start + PAGE_SIZE;
  }
  state.settings.lastSync = new Date().toISOString();
  saveSettings();
  return added;
}
// Trae partidas anteriores a las guardadas, un lote por clic para cuidar el límite de Riot.
let cursor = null;
export async function syncOlder() {
  cursor ??= Math.max(0, riotCount() - 1);
  let added = 0, more = true;
  for (let i = 0; i < 3 && !added && more; i++) {
    const p = await page(cursor), list = p.matches || [];
    added += merge(list).added;
    cursor = p.nextStart ?? cursor + PAGE_SIZE;
    more = p.hasMore ?? list.length === PAGE_SIZE;
  }
  return { added, more };
}
