// Datos inventados para ver la app sin conexión: abre index.html?demo
import { ERROR_TYPES } from './config.js';
export function demoData() {
  let s = 20; const R = () => (s = (s * 16807) % 2147483647) / 2147483647, I = (a, b) => a + Math.floor(R() * (b - a + 1)), P = a => a[I(0, a.length - 1)];
  const matches = [], champs = ['Volibear', 'Volibear', 'Volibear', 'LeeSin', 'LeeSin', 'Viego', 'XinZhao', 'Nocturne'], foes = ['Shyvana', 'LeeSin', 'Khazix', 'Graves', 'Viego', 'Diana', 'JarvanIV', 'Nidalee'];
  let t = new Date(); t.setDate(t.getDate() - 34); let id = 1;
  for (let day = 0; day < 34; day++) {
    t = new Date(t); t.setDate(t.getDate() + 1); if (R() < .32) continue;
    t.setHours(P([10, 16, 19, 20, 21, 22]), I(0, 50)); const n = I(2, 6); let streak = 0, u = +t;
    for (let i = 0; i < n; i++) {
      const c = P(champs), win = R() < .63 - (streak ? .2 : 0) - (i > 3 ? .1 : 0) + (c === 'Volibear' ? .07 : c === 'Viego' ? -.12 : 0), dur = I(210, 392) / 10, k = I(2, win ? 13 : 8), d = I(win ? 1 : 4, win ? 7 : 11), a = I(3, win ? 15 : 9);
      const m = { id: 'demo-' + id, riotMatchId: 'DEMO_' + id++, source: 'riot', date: new Date(u).toISOString(), champion: c, enemy: P(foes.filter(x => x !== c)), result: win ? 'win' : 'loss', patch: '16.24', duration: dur, kills: k, deaths: d, assists: a, cs: Math.round(dur * I(52, 82) / 10), gold: Math.round(dur * I(350, 480)), damage: Math.round(dur * I(430, 980)), wards: I(1, 9), wardsKilled: I(0, 7), kp: I(28, 68), queueId: 420 };
      if (!win && R() < .4) Object.assign(m, { errorType: P(ERROR_TYPES.slice(0, 6).concat(ERROR_TYPES[2], ERROR_TYPES[1])), mistake: P(['Forcé un gank en bot sin prioridad y perdí medio clear.', 'No seguí al jungla rival después del primer dragón.', 'Entré al río sin visión y me encontraron tres.']), lesson: P(['Si no hay prioridad, termino el clear.', 'Revisar el marcador antes de invadir.']), next: P(['Ward en el río al minuto 3.', 'Confirmar oleadas antes de gankear.']) });
      matches.push(m); streak = win ? 0 : streak + 1; u += (dur + I(8, 25)) * 6e4;
    }
  }
  const lp = []; let v = 1480; matches.forEach(m => { v += m.result === 'win' ? I(19, 24) : -I(18, 22); lp.push({ t: m.date, tier: ['SILVER', 'GOLD', 'PLATINUM', 'EMERALD'][Math.floor(v / 400) - 2], rank: ['IV', 'III', 'II', 'I'][Math.floor(v % 400 / 100)], lp: v % 100 }); });
  const z = lp.at(-1);
  return { matches: matches.filter(m => +new Date(m.date) < Date.now()), lp, profile: { account: { gameName: 'Jungla de ejemplo', tagLine: 'DEMO' }, rankedSolo: { tier: z.tier, rank: z.rank, leaguePoints: z.lp, wins: 214, losses: 207 } } };
}
