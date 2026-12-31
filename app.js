{
// Холст 2400x1800: на айпаде это точка в точку. Области ищем на уменьшенной копии 1600x1200
const $ = i => document.getElementById(i), W = 2400, H = 1800, Z = 1.5, LW = W / Z, LH = H / Z, N = LW * LH;
const mk = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const say = t => { $('msg').textContent = t; $('msg').hidden = false; clearTimeout(say.t); say.t = setTimeout(() => $('msg').hidden = true, 3000); };
const ask = (t, fn) => { $('q').textContent = t; $('ask').showModal(); $('yes').onclick = () => { $('ask').close(); fn(); }; };
$('no').onclick = () => { SND.fx('tap'); $('ask').close(); };

/* ---------- Хранение рисунков в браузере ---------- */
const mem = new Map();
const dbp = new Promise(ok => { try { const q = indexedDB.open('raskraska', 1); q.onupgradeneeded = () => q.result.createObjectStore('kv'); q.onsuccess = () => ok(q.result); q.onerror = () => ok(null); } catch { ok(null); } });
const kv = async (mode, fn) => { const db = await dbp; if (!db) return; return new Promise(ok => { try { const t = db.transaction('kv', mode), q = fn(t.objectStore('kv')); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => ok(); } catch { ok(); } }); };
const put = (key, v) => { mem.set(key, v); return kv('readwrite', s => s.put(v, key)); };
const get = async key => mem.get(key) || await kv('readonly', s => s.get(key));
const drop = key => { mem.delete(key); return kv('readwrite', s => s.delete(key)); };
const keys = async () => [...new Set([...mem.keys(), ...(await kv('readonly', s => s.getAllKeys()) || [])])];


/* ---------- Значки ---------- */
const ic = (d, w = 3) => `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICON = {
  back: ic('<path d="M19 7L10 16L19 25"/>', 4), undo: ic('<path d="M11 7L5 13L11 19M6 13H19a6.500 6.500 0 0 1 0 13H13"/>'), redo: ic('<path d="M21 7L27 13L21 19M26 13H13a6.500 6.500 0 0 0 0 13H19"/>'),
  clear: ic('<path d="M6 9H26M12.500 9V5.500H19.500V9M8.500 9L10 26H22L23.500 9M14 14V21M18 14V21"/>'), done: ic('<path d="M7 17L13.500 23.500L26 9.500"/>', 4.5),
  sound: ic('<path d="M5 13V19H9.500L16 24.500V7.500L9.500 13Z" fill="currentColor"/><path d="M20.500 12a6 6 0 0 1 0 8M24 8.500a11 11 0 0 1 0 15"/>'),
  keep: ic('<path d="M16 4.500C7 4.500 4 12 6.500 19S17 28.500 23.500 24S27 4.500 16 4.500Z" stroke-dasharray=".1 5.200"/><path class="in" d="M10 14Q14 9 18 13T22 18Q19 23 14 21T10 14Z" fill="currentColor"/>') };
for (const i in ICON) for (const b of document.querySelectorAll(`[data-i=${i}]`)) b.innerHTML = ICON[i];

// Инструменты лежат остриём вправо, цвет краски подставляется через --c
const C = 'var(--c)', gloss = (x, w, y = 8, h = 28) => `<rect x="${x}" y="${y + h * .1}" width="${w}" height="${h * .2}" rx="${h * .1}" fill="#fff" opacity=".45"/><path d="M${x} ${y + h * .72}H${x + w}V${y + h}H${x}Z" fill="#000" opacity=".13"/>`;
const bar = (x, w, fill, q = 0) => `<rect x="${x}" y="8" width="${w}" height="28" rx="${q}" fill="${fill}"/>`;
const marker = (deco, cap = '#fff') => bar(-14, 80, C) + deco + gloss(-14, 80) + `<path d="M66 8H72Q80 10 82 15V29Q80 34 72 36H66Z" fill="${cap}"/><path d="M66 28H82Q80 34 72 36H66Z" fill="#000" opacity=".12"/><path d="M82 15H89Q98 18 98 22T89 29H82Z" fill="${C}"/><path d="M83 17.500H89Q93 19 94 21H83Z" fill="#fff" opacity=".4"/>`;
const ART = {
  fill: `<g transform="rotate(14 56 22)"><path d="M26 7Q8 22 26 37" fill="none" stroke="#8d97ad" stroke-width="4"/><path d="M26 3H72V41H26Q20 22 26 3Z" fill="#dfe5f0"/><path d="M26 31H72V41H26Q24 36 23.500 31Z" fill="#000" opacity=".12"/><path d="M27 8H70V14H26Z" fill="#fff" opacity=".7"/><ellipse cx="72" cy="22" rx="9" ry="19" fill="#b9c3d6"/><ellipse cx="73" cy="22" rx="6.500" ry="15.500" fill="${C}"/></g><path d="M72 27Q88 24 92 33Q93 42 87 42T81 36Q78 33 68 36Z" fill="${C}"/>`,
  pen: marker('', '#f2f4fa'),
  wax: bar(-14, 88, C) + `<path d="M74 8L80 12L98 17Q102 22 98 27L80 32L74 36Z" fill="${C}"/><path d="M74 28L98 25Q99 26 98 27L80 32L74 36Z" fill="#000" opacity=".15"/><path d="M4 8H64V36H4Z" fill="#fff" opacity=".32"/><path d="M10 8V36M58 8V36" stroke="#1f1a2e" stroke-width="3" opacity=".45"/><path d="M18 22q5-8 10 0t10 0t10 0" fill="none" stroke="#1f1a2e" stroke-width="3" opacity=".45"/>` + gloss(-14, 88),
  lead: `<path d="M70 8L98 18.500Q103 22 98 25.500L70 36Z" fill="#f7d7a8"/><path d="M70 29L98 24L98 25.500L70 36Z" fill="#000" opacity=".12"/><path d="M89 15.200L98 18.500Q103 22 98 25.500L89 28.800Z" fill="${C}"/>` + bar(-14, 84, C) + `<path d="M-14 17H70V27H-14Z" fill="#fff" opacity=".28"/><path d="M-14 27H70V36H-14Z" fill="#000" opacity=".16"/><path d="M70 8q-6 4.500 0 9q-6 5 0 10q-6 4.500 0 9Z" fill="#f7d7a8"/>`,
  water: `<path d="M-14 15L52 11V33L-14 29Z" fill="#f0a640"/><path d="M-14 17L52 14V18L-14 20Z" fill="#fff" opacity=".45"/><path d="M-14 25L52 27V33L-14 29Z" fill="#000" opacity=".13"/><path d="M50 10H70V34H50Z" fill="#cdd5e4"/><path d="M55 10V34M64 10V34" stroke="#97a2b8" stroke-width="2.500"/><path d="M50 13H70V17H50Z" fill="#fff" opacity=".7"/><path d="M70 10Q88 6 103 22Q88 38 70 34Z" fill="${C}"/><path d="M72 14Q84 12 92 18Q82 16 72 19Z" fill="#fff" opacity=".45"/>`,
  spray: bar(-14, 72, C, 7) + `<path d="M4 8H40V36H4Z" fill="#fff" opacity=".85"/><circle cx="22" cy="22" r="8" fill="${C}"/>` + gloss(-14, 72) + `<path d="M58 11Q66 12 67 17V27Q66 32 58 33Z" fill="#cdd5e4"/><rect x="67" y="14" width="12" height="16" rx="3" fill="#f2f4fa"/><g fill="${C}"><circle cx="86" cy="22" r="2.600"/><circle cx="92" cy="15" r="2.600"/><circle cx="92" cy="29" r="2.600"/><circle cx="99" cy="22" r="2.600"/><circle cx="101" cy="10" r="2.600"/><circle cx="101" cy="34" r="2.600"/></g>`,
  glit: marker([[6, 15, 6], [24, 27, 8], [42, 15, 7], [56, 28, 5]].map(([x, y, q]) => `<path d="M${x} ${y - q}Q${x + 1} ${y - 1} ${x + q} ${y}Q${x + 1} ${y + 1} ${x} ${y + q}Q${x - 1} ${y + 1} ${x - q} ${y}Q${x - 1} ${y - 1} ${x} ${y - q}Z" fill="#fff"/>`).join(''), '#ffd75e'),
  dots: marker([[4, 15], [18, 28], [32, 15], [46, 28], [60, 15]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" fill="#fff"/>`).join('')),
  love: marker([[8, 22], [30, 22], [52, 22]].map(([x, y]) => `<path d="M${x} ${y + 9}C${x - 16} ${y - 1} ${x - 8} ${y - 12} ${x} ${y - 4}C${x + 8} ${y - 12} ${x + 16} ${y - 1} ${x} ${y + 9}Z" fill="#fff"/>`).join(''), '#ffc2d8'),
  rain: ['#ff4d4d', '#ffb300', '#43c463', '#2f9bff', '#a25bff'].map((x, i) => `<rect x="-14" y="${8 + i * 5.6}" width="80" height="5.800" fill="${x}"/>`).join('') + gloss(-14, 80) + `<path d="M66 8H72Q80 10 82 15V29Q80 34 72 36H66Z" fill="#fff"/>` + ['#ff4d4d', '#ffb300', '#43c463', '#2f9bff', '#a25bff'].map((x, i) => `<path d="M82 ${15 + i * 2.8}H${[92, 96, 98, 96, 92][i]}V${18 + i * 2.8}H82Z" fill="${x}"/>`).join(''),
  star: `<path d="M-14 13H36Q46 13 52 17H60V27H52Q46 31 36 31H-14Z" fill="#f0a640"/><path d="M-14 16H38V19H-14Z" fill="#fff" opacity=".45"/><path d="M-14 26H50Q44 31 36 31H-14Z" fill="#000" opacity=".12"/><path d="${starD(78, 22, 21, 11)}" fill="${C}" stroke="${C}" stroke-width="5" stroke-linejoin="round"/><path d="M70 17Q74 9 79 7" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".6"/>`,
  rub: `<rect x="30" y="5" width="66" height="34" rx="10" fill="#ff8fb0"/><path d="M50 32H96Q95 39 86 39H50Z" fill="#000" opacity=".12"/><path d="M-14 5H62V39H-14Z" fill="#4d7dff"/><path d="M-14 16H62V28H-14Z" fill="#fff"/><path d="M-14 8H62V12H-14Z" fill="#fff" opacity=".4"/><path d="M68 9H86Q90 9 91 13H68Z" fill="#fff" opacity=".5"/>`,
};
const FACE = '<circle cx="24" cy="26" r="2.600" fill="#2b2140"/><circle cx="36" cy="26" r="2.600" fill="#2b2140"/>';
const CI = {
  zoo: `<path d="M12 28L13 9L26 16H34L47 9L48 28Z" fill="#ffb066"/><path d="M16 14L22 17L16 22ZM44 14L38 17L44 22Z" fill="#ff8fa8"/><ellipse cx="30" cy="31" rx="20" ry="17" fill="#ffb066"/><path d="M30 14V20M25 15V19M35 15V19" stroke="#d9742a" stroke-width="2.500" stroke-linecap="round"/><ellipse cx="30" cy="37" rx="9" ry="7" fill="#fff3e2"/>${FACE.replaceAll('cy="26"', 'cy="29"')}<path d="M27.500 33H32.500L30 36Z" fill="#e8506e"/>`,
  car: `<path d="M8 38V29Q9 25 15 24L21 14Q22 12 25 12H36Q39 12 40 14L46 24Q53 25 53 30V38Z" fill="#ff5a5f"/><path d="M20 24L25 16H29V24ZM32 24V16H36L41 24Z" fill="#c9ecff"/><circle cx="19" cy="39" r="7" fill="#2b2140"/><circle cx="42" cy="39" r="7" fill="#2b2140"/><circle cx="19" cy="39" r="3" fill="#fff"/><circle cx="42" cy="39" r="3" fill="#fff"/><circle cx="50" cy="30" r="2.500" fill="#ffe27a"/>`,
  sea: `<path d="M39 30L55 18Q51 30 55 42Z" fill="#ff8a3d"/><path d="M26 16Q34 8 40 15L38 22Z" fill="#ff8a3d"/><ellipse cx="25" cy="30" rx="20" ry="14" fill="#ffb629"/><path d="M27 17.500Q34 30 27 42.500Q34 41 39 36Q43 30 39 24Q34 19 27 17.500Z" fill="#fff" opacity=".6"/><circle cx="16" cy="27" r="4.500" fill="#fff"/><circle cx="16" cy="27" r="2.400" fill="#2b2140"/><path d="M10 34Q14 38 19 35" fill="none" stroke="#2b2140" stroke-width="2" stroke-linecap="round"/>`,
  dino: `<path d="M22 14L28 7L33 14L40 12L41 19L48 21L45 28Z" fill="#ffb629"/><path d="M14 46Q12 34 14 22Q18 11 30 13Q44 16 45 32L46 46Z" fill="#57c84d"/><path d="M6 25Q6 17 16 16Q27 17 27 26Q26 33 15 33Q6 32 6 25Z" fill="#57c84d"/><circle cx="19" cy="22" r="3.800" fill="#fff"/><circle cx="18" cy="22" r="2.200" fill="#2b2140"/><circle cx="9.500" cy="23" r="1.200" fill="#2b2140"/><path d="M9 28Q15 31 21 28" fill="none" stroke="#2b2140" stroke-width="2" stroke-linecap="round"/><path d="M20 46Q20 36 29 36Q36 37 37 46Z" fill="#c9f2a9"/>`,
  tale: `<path d="M10 48V24H20V30H40V24H50V48Z" fill="#c9a5ff"/><path d="M22 30V18H38V30Z" fill="#e0ccff"/><path d="M8 24L15 9L22 24ZM38 24L45 9L52 24ZM20 18L30 3L40 18Z" fill="#ff6fa8"/><path d="M25 48V40Q30 33 35 40V48Z" fill="#7a4a2b"/><circle cx="30" cy="24" r="3" fill="#ffe27a"/><path d="M13 30H17V36H13ZM43 30H47V36H43Z" fill="#ffe27a"/>`,
  princess: `<path d="M9 42L6 18L19 28L30 9L41 28L54 18L51 42Z" fill="#ffc928"/><path d="M9 42H51V48H9Z" fill="#ff9f1c"/><circle cx="6" cy="17" r="4" fill="#ff6fa8"/><circle cx="30" cy="9" r="4.500" fill="#4fc3f7"/><circle cx="54" cy="17" r="4" fill="#ff6fa8"/><path d="M30 40Q20 33 25 29Q28 27 30 31Q32 27 35 29Q40 33 30 40Z" fill="#ff5a8a"/>`,
  pals: `<circle cx="16" cy="15" r="8" fill="#b06a35"/><circle cx="44" cy="15" r="8" fill="#b06a35"/><circle cx="16" cy="15" r="4" fill="#f3c08d"/><circle cx="44" cy="15" r="4" fill="#f3c08d"/><ellipse cx="30" cy="30" rx="22" ry="19" fill="#b06a35"/><ellipse cx="30" cy="37" rx="11" ry="8.500" fill="#f8dcb8"/>${FACE}<ellipse cx="30" cy="33.500" rx="4.500" ry="3" fill="#2b2140"/><path d="M25 39Q27.500 43 30 39Q32.500 43 35 39" fill="none" stroke="#2b2140" stroke-width="2" stroke-linecap="round"/>`,
  ny: `<path d="M26 44H34V51H26Z" fill="#a5673a"/><path d="M30 8L42 22H37L47 33H41L52 45H8L19 33H13L23 22H18Z" fill="#2fae66"/><path d="${starD(30, 8, 7, 3.4)}" fill="#ffd23e"/><circle cx="25" cy="26" r="3" fill="#ff5a5f"/><circle cx="37" cy="31" r="3" fill="#4fc3f7"/><circle cx="22" cy="39" r="3" fill="#ffd23e"/><circle cx="33" cy="41" r="3" fill="#ff6fa8"/>`,
  own: `<rect x="8" y="10" width="44" height="38" rx="7" fill="#fff"/><rect x="12" y="14" width="36" height="26" rx="4" fill="#bfe8ff"/><path d="M12 40V34L22 25L30 33L37 28L48 37V40Z" fill="#57c84d"/><circle cx="38" cy="21" r="4" fill="#ffd23e"/><path d="M42 50L56 34L51 30L37 46L36 52Z" fill="#ff6fa8"/>`,
};

/* ---------- Кисти ---------- */
const tiles = {};
const tile = (kind, col) => tiles[kind + col] ||= (() => {
  const s = 160, t = mk(s * Z, s * Z), c = t.getContext('2d'); c.scale(Z, Z); c.fillStyle = col; c.fillRect(0, 0, s, s);
  const light = col === '#ffffff', at = (x, y, fn) => { for (const a of [-s, 0, s]) for (const b of [-s, 0, s]) { c.save(); c.translate(x + a, y + b); fn(); c.restore(); } };
  if (kind === 'glit') for (let i = 0; i < 150; i++) {
    const z = 1.5 + Math.random() * (i % 9 ? 3 : 9), g = Math.random() * 3; c.fillStyle = i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? (light ? '#ffd54a' : '#fff3b0') : (light ? '#b8c4ff' : 'rgba(0,0,0,.22)');
    at(Math.random() * s, Math.random() * s, () => { c.rotate(g); c.beginPath(); for (let j = 0; j < 8; j++) { const q = j % 2 ? z * .35 : z, a = j * Math.PI / 4; c.lineTo(q * Math.cos(a), q * Math.sin(a)); } c.fill(); });
  }
  c.fillStyle = light ? '#ff9ec4' : '#fff';
  if (kind === 'dots') for (const [x, y] of [[20, 20], [60, 60], [100, 20], [140, 60], [20, 100], [60, 140], [100, 100], [140, 140]]) { c.beginPath(); c.arc(x, y, 12, 0, 7); c.fill(); }
  if (kind === 'love') for (const [x, y] of [[40, 40], [120, 40], [0, 100], [80, 100], [40, 148], [120, 148]]) at(x, y, () => { c.beginPath(); c.moveTo(0, 17); c.bezierCurveTo(-30, -3, -14, -22, 0, -7); c.bezierCurveTo(14, -22, 30, -3, 0, 17); c.fill(); });
  return t;
})();
const grain = (gap, soft) => { const t = mk(256, 256), c = t.getContext('2d'), d = c.createImageData(256, 256), n = new Float32Array(65536).map(Math.random);
  for (let i = 0; i < 65536; i++) { const v = (n[i] + n[(i + 1) & 65535] + n[(i + 256) & 65535] + n[(i + 257) & 65535]) / 4; d.data[i * 4 + 3] = Math.max(0, Math.min(255, (v - gap) * soft)); } c.putImageData(d, 0, 0); return t; };
const GR = { wax: grain(.34, 1500), lead: grain(.3, 900) };
const line = (c, pts, w, style) => { c.strokeStyle = style; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (const q of pts) c.lineTo(q[0], q[1]); if (pts.length < 2) c.lineTo(pts[0][0] + .01, pts[0][1]); c.stroke(); };
// Обойти точки с заданным шагом
const every = (s, pts, step, fn) => { let q = s.q || pts[0]; if (!s.q) { fn(...q); s.q = q; } for (const t of pts) { let d = Math.hypot(t[0] - q[0], t[1] - q[1]); while (d >= step) { q = [q[0] + (t[0] - q[0]) * step / d, q[1] + (t[1] - q[1]) * step / d]; fn(...q); d -= step; } } s.q = q; };
const dot = (c, x, y, q) => { c.beginPath(); c.arc(x, y, q, 0, 7); c.fill(); };
const pat = kind => (c, s, pts, q) => line(c, pts, q * 2, c.createPattern(tile(kind, s.col), 'repeat'));
const BR = {
  fill: { n: 'Заливка' },
  pen: { n: 'Фломастер', d: (c, s, pts, q) => line(c, pts, q * 2, s.col) },
  wax: { n: 'Мелок', g: 'wax', d: (c, s, pts, q) => line(c, pts, q * 2, s.col) },
  lead: { n: 'Карандаш', g: 'lead', k: .4, d: (c, s, pts, q) => line(c, pts, q * 2, s.col) },
  water: { n: 'Акварель', k: 1.25, d: (c, s, pts, q) => { c.fillStyle = s.col; c.globalAlpha = .045; every(s, pts, q * .22, (x, y) => { for (const z of [1, .85, .68, .5]) dot(c, x + (Math.random() - .5) * q * .2, y + (Math.random() - .5) * q * .2, q * z); }); c.globalAlpha = 1; } },
  spray: { n: 'Спрей', k: 1.5, hold: 1, d: (c, s, pts, q) => { c.fillStyle = s.col; const go = (x, y) => { for (let i = 0; i < 14 + q * .35; i++) { const a = Math.random() * 6.283, z = q * Math.sqrt(Math.random()) * (.55 + Math.random() * .45); dot(c, x + z * Math.cos(a), y + z * Math.sin(a), 2 + Math.random() * 3.6); } }; if (s.held) go(...pts[0]); else every(s, pts, q * .3, go); } },
  glit: { n: 'Блёстки', d: pat('glit') },
  dots: { n: 'Горошек', d: pat('dots') },
  love: { n: 'Сердечки', d: pat('love') },
  rain: { n: 'Радуга', d: (c, s, pts, q) => { let a = pts[0]; for (const b of pts) { s.h = (s.h || 0) + Math.hypot(b[0] - a[0], b[1] - a[1]) * .45; line(c, [a, b], q * 2, `hsl(${s.h % 360} 92% 55%)`); a = b; } } },
  star: { n: 'Звёздочки', k: 1.15, d: (c, s, pts, q) => every(s, pts, q * 2.2, (x, y) => { const z = q * (.75 + Math.random() * .4); c.save(); c.translate(x, y); c.rotate(Math.random() * 1.2 - .6); const o = new Path2D(starD(0, 0, z)); c.lineJoin = 'round'; c.lineWidth = z * .2; c.strokeStyle = c.fillStyle = s.col; c.stroke(o); c.fill(o); c.restore(); }) },
  rub: { n: 'Ластик', k: 1.3, d: (c, s, pts, q) => line(c, pts, q * 2, '#000') },
};
const COLS = ['#e53935', '#ff7043', '#ffa000', '#ffd600', '#fff176', '#c0ca33', '#7cb342', '#2e7d32', '#00897b', '#26c6da', '#4fc3f7', '#1e88e5', '#283593', '#7e57c2', '#ab47bc', '#ec407a', '#f8a5c2', '#ffd9b8', '#d9925b', '#8d5a34', '#4e342e', '#9e9e9e', '#212121', '#ffffff'];
const CN = 'красный,коралловый,оранжевый,жёлтый,лимонный,салатовый,зелёный,тёмно-зелёный,изумрудный,бирюзовый,голубой,синий,тёмно-синий,сиреневый,фиолетовый,малиновый,розовый,персиковый,карамельный,коричневый,шоколадный,серый,чёрный,белый'.split(',');

const SZ = [22, 50, 100];
let tool = 'pen', col = COLS[0], size = 1, keep = true, cat = CATS[0].id, cur = null;

/* ---------- Холст ---------- */
const paint = $('cp').getContext('2d'), lines = $('cl').getContext('2d'), sc = mk(W, H), sx = sc.getContext('2d'), base = mk(W, H).getContext('2d');
for (const c of [paint, lines, sx, base]) c.imageSmoothingQuality = 'high';
const GP = {}; for (const g in GR) { GP[g] = sx.createPattern(GR[g], 'repeat'); GP[g].setTransform(new DOMMatrix().scale(Z)); }
let labels = new Int32Array(N), masks = new Map(), undo = [], redo = [], dirty = null, unsaved = false;
const queue = new Int32Array(N);
// Картинка с белым фоном превращается в прозрачный слой одних линий
const ink = () => { const d = lines.getImageData(0, 0, W, H), px = d.data; for (let o = 0; o < px.length; o += 4) { const a = 255 - (px[o] * .3 + px[o + 1] * .59 + px[o + 2] * .11) | 0; px[o] = 31; px[o + 1] = 26; px[o + 2] = 46; px[o + 3] = a; } lines.putImageData(d, 0, 0); };
// Разметка замкнутых областей: заливаем всё между линиями, затем дотягиваем области до середины линий
const scan = () => {
  const t = mk(LW, LH), tc = t.getContext('2d', { willReadFrequently: true }); tc.imageSmoothingQuality = 'high'; tc.drawImage(lines.canvas, 0, 0, LW, LH);
  const px = tc.getImageData(0, 0, LW, LH).data, wall = new Uint8Array(N), W = LW, H = LH; labels.fill(0); masks.clear();
  for (let i = 0; i < N; i++) wall[i] = px[i * 4 + 3] > 105 ? 1 : 0;
  let id = 0;
  for (let i = 0; i < N; i++) if (!wall[i] && !labels[i]) {
    let a = 0, b = 1; queue[0] = i; labels[i] = ++id;
    const go = j => { if (!wall[j] && !labels[j]) { labels[j] = id; queue[b++] = j; } };
    while (a < b) { const j = queue[a++], x = j % W; if (x) go(j - 1); if (x < W - 1) go(j + 1); if (j >= W) go(j - W); if (j < N - W) go(j + W); }
    if (b < 90) for (let z = 0; z < b; z++) { labels[queue[z]] = 0; wall[queue[z]] = 1; }
  }
  let a = 0, b = 0; for (let i = 0; i < N; i++) if (labels[i]) { const x = i % W; if ((x && !labels[i - 1]) || (x < W - 1 && !labels[i + 1]) || (i >= W && !labels[i - W]) || (i < N - W && !labels[i + W])) queue[b++] = i; }
  while (a < b) { const j = queue[a++], x = j % W, v = labels[j]; const go = z => { if (!labels[z]) { labels[z] = v; queue[b++] = z; } }; if (x) go(j - 1); if (x < W - 1) go(j + 1); if (j >= W) go(j - W); if (j < N - W) go(j + W); }
};
// Маска области под точкой; координаты и размер сразу в точках большого холста
const maskAt = (X, Y) => {
  const W = LW, H = LH, v = labels[Math.max(0, Math.min(H - 1, Y / Z | 0)) * W + Math.max(0, Math.min(W - 1, X / Z | 0))]; let m = masks.get(v);
  if (m) { masks.delete(v); masks.set(v, m); return m; }
  let x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (let i = 0; i < N; i++) if (labels[i] === v) { const q = i % W, z = i / W | 0; if (q < x0) x0 = q; if (q > x1) x1 = q; if (z < y0) y0 = z; if (z > y1) y1 = z; }
  x0 &= ~1; y0 &= ~1; const w = (x1 - x0 + 2) & ~1, h = (y1 - y0 + 2) & ~1, cv = mk(w, h), c = cv.getContext('2d'), d = c.createImageData(w, h), u = new Uint32Array(d.data.buffer);
  for (let q = 0; q < h; q++) for (let z = 0, o = (q + y0) * W + x0; z < w; z++) if (labels[o + z] === v) u[q * w + z] = 0xff000000;
  c.putImageData(d, 0, 0); m = { cv, x: x0 * Z, y: y0 * Z, w: w * Z, h: h * Z }; masks.set(v, m); if (masks.size > 6) masks.delete(masks.keys().next().value); return m;
};
const grow = (x0, y0, x1, y1) => { dirty = dirty ? [Math.min(dirty[0], x0), Math.min(dirty[1], y0), Math.max(dirty[2], x1), Math.max(dirty[3], y1)] : [x0, y0, x1, y1]; };
const dab = (s, pts) => {
  const b = BR[s.tool], m = s.q0 * 1.5 + 9; let x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (const [x, y] of s.q ? [...pts, s.q] : pts) { x0 = Math.min(x0, x - m); y0 = Math.min(y0, y - m); x1 = Math.max(x1, x + m); y1 = Math.max(y1, y + m); }
  x0 = Math.max(0, x0 | 0); y0 = Math.max(0, y0 | 0); x1 = Math.min(W, Math.ceil(x1)); y1 = Math.min(H, Math.ceil(y1)); const w = x1 - x0, h = y1 - y0; if (w < 1 || h < 1) return;
  sx.save(); sx.beginPath(); sx.rect(x0, y0, w, h); sx.clip(); sx.clearRect(x0, y0, w, h);
  b.d(sx, s, pts, s.r);
  sx.globalCompositeOperation = 'destination-in';
  if (b.g) { sx.fillStyle = GP[b.g]; sx.fillRect(x0, y0, w, h); }
  if (s.mask) sx.drawImage(s.mask.cv, s.mask.x, s.mask.y, s.mask.w, s.mask.h);
  sx.restore();
  paint.globalCompositeOperation = s.tool === 'rub' ? 'destination-out' : 'source-over';
  paint.drawImage(sc, x0, y0, w, h, x0, y0, w, h); paint.globalCompositeOperation = 'source-over'; grow(x0, y0, x1, y1);
};
const crop = (src, [x0, y0, x1, y1]) => { const c = mk(x1 - x0, y1 - y0); c.getContext('2d').drawImage(src, -x0, -y0); return { c, box: [x0, y0, x1, y1] }; };
const paste = (ctx, src, [x0, y0, x1, y1], ox, oy) => { ctx.clearRect(x0, y0, x1 - x0, y1 - y0); ctx.drawImage(src, ox, oy, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0); };
const btns = () => { $('undo').disabled = !undo.length; $('redo').disabled = !redo.length; };
// Давние шаги отмены сжимаем, чтобы большой холст не съел память айпада
const pack = list => { for (const s of list.slice(0, -3)) if (s.c && !s.z) { s.z = 1; s.c.toBlob(b => { if (b && !s.used) { s.b = b; s.c.width = 0; s.c = null; } }); } };
const commit = () => { if (!dirty) return; undo.push(crop(base.canvas, dirty)); if (undo.length > 40) undo.shift(); pack(undo); redo = []; paste(base, paint.canvas, dirty, dirty[0], dirty[1]); dirty = null; touch(); btns(); };
const step = async (from, to, name) => {
  if (ptrs.size || busy || !from.length) return; busy = true; SND.fx(name); const s = from.pop(); s.used = 1;
  try { const src = s.c || await blobImg(s.b); to.push(crop(paint.canvas, s.box)); pack(to); paste(paint, src, s.box, 0, 0); paste(base, src, s.box, 0, 0); touch(); } finally { busy = false; btns(); }
};
$('undo').onclick = () => step(undo, redo, 'undo'); $('redo').onclick = () => step(redo, undo, 'redo');
$('clear').onclick = () => { SND.fx('tap'); ask('Стереть весь рисунок?', () => { SND.fx('clear'); paint.clearRect(0, 0, W, H); grow(0, 0, W, H); commit(); }); };

/* ---------- Автосохранение ---------- */
let timer; const touch = () => { unsaved = true; clearTimeout(timer); timer = setTimeout(() => ptrs.size ? touch() : flush(), 1200); };
const forget = k => { if (urls[k]) { URL.revokeObjectURL(urls[k]); delete urls[k]; } };
const flush = async () => {
  clearTimeout(timer); if (!unsaved || !cur) return; unsaved = false; const id = cur;
  const t = mk(800, 600), c = t.getContext('2d'); c.imageSmoothingQuality = 'high'; c.fillStyle = '#fff'; c.fillRect(0, 0, 800, 600); c.drawImage(paint.canvas, 0, 0, 800, 600);
  const [big, small] = await Promise.all([new Promise(k => paint.canvas.toBlob(k)), new Promise(k => t.toBlob(k, 'image/jpeg', .88))]);
  if (big) await put('paint:' + id, big); if (small) { forget('thumb:' + id); await put('thumb:' + id, small); }
};
document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });

/* ---------- Пальцы и стилус ---------- */
const ptrs = new Map(), paper = $('paper'); let rect, penAt = 0;
const pos = ev => [(ev.clientX - rect.left) * W / rect.width, (ev.clientY - rect.top) * H / rect.height];
const rad = ev => SZ[size] * (BR[tool].k || 1) * (ev.pointerType === 'pen' && ev.pressure ? .6 + ev.pressure * .8 : 1);
const ripple = ev => { const d = document.createElement('i'); d.className = 'rip'; d.style.left = ev.clientX - rect.left + 'px'; d.style.top = ev.clientY - rect.top + 'px'; paper.append(d); setTimeout(() => d.remove(), 600); };
paper.addEventListener('touchstart', ev => ev.preventDefault(), { passive: false }); paper.addEventListener('touchmove', ev => ev.preventDefault(), { passive: false });
paper.addEventListener('pointerdown', ev => {
  if (ev.button || !cur || busy) return; ev.preventDefault();
  if (ev.pointerType === 'pen') { // ладонь под стилусом не рисует
    penAt = Date.now(); if ([...ptrs.values()].some(s => s.type === 'touch')) { ptrs.clear(); if (dirty) { paste(paint, base.canvas, dirty, dirty[0], dirty[1]); dirty = null; } }
  } else if (ev.pointerType === 'touch' && Date.now() - penAt < 1500) return;
  rect = paper.getBoundingClientRect(); try { paper.setPointerCapture(ev.pointerId); } catch {}
  const a = pos(ev);
  if (tool === 'fill') {
    const m = maskAt(...a), t = mk(m.w, m.h), c = t.getContext('2d'); c.drawImage(m.cv, 0, 0, m.w, m.h); c.globalCompositeOperation = 'source-in'; c.fillStyle = col; c.fillRect(0, 0, m.w, m.h);
    paint.drawImage(t, m.x, m.y); grow(m.x, m.y, m.x + m.w, m.y + m.h); if (!ptrs.size) commit(); SND.fx('fill'); ripple(ev); return;
  }
  const s = { type: ev.pointerType, tool, col, r: rad(ev), q0: SZ[size] * 1.4 * (BR[tool].k || 1), mask: keep ? maskAt(...a) : null, last: a, mid: a, at: ev.timeStamp };
  ptrs.set(ev.pointerId, s); dab(s, [a]); SND.brush(tool, .35);
});
paper.addEventListener('pointermove', ev => {
  const s = ptrs.get(ev.pointerId); if (!s) return; if (s.type === 'pen') penAt = Date.now();
  const evs = ev.getCoalescedEvents?.() || [], out = [s.mid], was = s.last; s.r = s.tool === tool ? rad(ev) : s.r;
  for (const v of evs.length ? evs : [ev]) { const b = pos(v), m = [(s.last[0] + b[0]) / 2, (s.last[1] + b[1]) / 2], n = Math.max(1, Math.min(24, Math.hypot(m[0] - s.mid[0], m[1] - s.mid[1]) / 10 | 0));
    for (let i = 1; i <= n; i++) { const t = i / n, u = 1 - t; out.push([u * u * s.mid[0] + 2 * u * t * s.last[0] + t * t * m[0], u * u * s.mid[1] + 2 * u * t * s.last[1] + t * t * m[1]]); } s.mid = m; s.last = b; }
  dab(s, out); SND.brush(s.tool, .15 + Math.hypot(s.last[0] - was[0], s.last[1] - was[1]) / Math.max(4, ev.timeStamp - s.at) / 4); s.at = ev.timeStamp;
});
const end = ev => { const s = ptrs.get(ev.pointerId); if (!s) return; if (s.last !== s.mid) dab(s, [s.mid, s.last]); ptrs.delete(ev.pointerId); if (!ptrs.size) commit(); };
paper.addEventListener('pointerup', end); paper.addEventListener('pointercancel', end);
setInterval(() => { for (const s of ptrs.values()) if (BR[s.tool].hold) { s.held = 1; dab(s, [s.last]); s.held = 0; SND.brush(s.tool, 1); } }, 60);
document.addEventListener('gesturestart', ev => ev.preventDefault()); document.addEventListener('contextmenu', ev => ev.preventDefault());

/* ---------- Экран рисования ---------- */
const press = (box, on) => [...box.children].forEach((b, i) => b.setAttribute('aria-pressed', on(b, i)));
const sync = () => { document.documentElement.style.setProperty('--c', col); press($('brushes'), b => b.dataset.t === tool); press($('colors'), b => b.dataset.c === col); press($('sizes'), (b, i) => i === size); $('keep').setAttribute('aria-pressed', keep); };
$('brushes').innerHTML = Object.entries(BR).map(([t, b]) => `<button data-t="${t}" aria-label="${b.n}" title="${b.n}"><svg viewBox="0 0 108 44">${ART[t]}</svg></button>`).join('');
$('colors').innerHTML = COLS.map((c, i) => `<button data-c="${c}" style="--x:${c}" aria-label="${CN[i]}"></button>`).join('');
$('sizes').innerHTML = [9, 17, 27].map((d, i) => `<button aria-label="${['Тонкая', 'Средняя', 'Толстая'][i]}"><span style="width:${d}px;height:${d}px"></span></button>`).join('');
const idx = b => [...b.parentNode.children].indexOf(b);
$('brushes').onclick = ev => { const b = ev.target.closest('button'); if (b) { tool = b.dataset.t; sync(); SND.fx('tool', idx(b)); b.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' }); } };
$('colors').onclick = ev => { const b = ev.target.closest('button'); if (b) { col = b.dataset.c; if (tool === 'rub' || tool === 'rain') tool = 'pen'; sync(); SND.fx('color', idx(b)); } };
$('sizes').onclick = ev => { const b = ev.target.closest('button'); if (b) { size = idx(b); sync(); SND.fx('size', size); } };
$('keep').onclick = () => { keep = !keep; sync(); SND.fx(keep ? 'on' : 'off'); say(keep ? 'Краска остаётся внутри контура' : 'Можно рисовать везде'); };
const loadImg = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
const blobImg = async b => { const u = URL.createObjectURL(b); try { return await loadImg(u); } finally { setTimeout(() => URL.revokeObjectURL(u), 5000); } };
let busy = false;
const findPic = id => { for (const c of CATS) if (c.pics[id]) return c.pics[id]; };
const open = async id => {
  if (busy) return; busy = true;
  try {
    const pic = findPic(id), own = !pic && id !== 'blank' ? await get('own:' + id) : null; if (!pic && !own && id !== 'blank') return;
    paint.clearRect(0, 0, W, H); lines.fillStyle = '#fff'; lines.fillRect(0, 0, W, H);
    $('home').hidden = true; $('draw').hidden = false; await new Promise(k => setTimeout(k, 30));
    if (pic) lines.drawImage(await loadImg('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgOf(pic[1]))), 0, 0, W, H); else if (own) lines.drawImage(await blobImg(own), 0, 0, W, H);
    ink(); scan(); const old = await get('paint:' + id); if (old) paint.drawImage(await blobImg(old), 0, 0, W, H); // старые рисунки были 1600x1200
    base.clearRect(0, 0, W, H); base.drawImage(paint.canvas, 0, 0); undo = []; redo = []; dirty = null; unsaved = false; cur = id; btns(); sync();
  } catch { $('draw').hidden = true; $('home').hidden = false; say('Не получилось открыть картинку'); } finally { busy = false; }
};
const leave = async () => { if (busy) return; busy = true; ptrs.clear(); commit(); await flush(); cur = null; $('draw').hidden = true; $('home').hidden = false; await home(); busy = false; };
$('back').onclick = () => { SND.fx('back'); leave(); };

/* ---------- Готово: праздник и сохранение ---------- */
let file = null;
$('done').onclick = async () => {
  if (busy || ptrs.size) return; SND.fx('done');
  const t = mk(W, H), c = t.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); c.drawImage(paint.canvas, 0, 0); c.drawImage(lines.canvas, 0, 0);
  const s = mk(1200, 900), q = s.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(t, 0, 0, 1200, 900); s.setAttribute('role', 'img'); s.setAttribute('aria-label', 'Готовый рисунок'); $('art').replaceChildren(s);
  file = null; $('save').disabled = true; $('fin').showModal(); party();
  await new Promise(k => setTimeout(k, 600)); // сначала анимация, потом тяжёлое сжатие
  t.toBlob(b => { t.width = 0; if (b) { file = new File([b], 'raskraska.png', { type: 'image/png' }); $('save').disabled = false; } });
};
$('save').onclick = async () => {
  SND.fx('tap'); if (!file) return;
  try {
    if (navigator.maxTouchPoints > 0 && navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file] });
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  } catch (er) { if (er?.name !== 'AbortError') say('Картинка не сохранилась'); }
};
$('more').onclick = () => { SND.fx('tap'); $('fin').close(); }; $('other').onclick = () => { SND.fx('back'); $('fin').close(); leave(); };
const party = () => {
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const cv = $('conf'), w = cv.width = innerWidth, h = cv.height = innerHeight, c = cv.getContext('2d'), t0 = performance.now();
  const bits = Array.from({ length: 130 }, (_, i) => ({ x: w * (i % 2 ? .05 : .95), y: h * .75, u: (i % 2 ? 1 : -1) * (.15 + Math.random() * .75) * w, v: -(.6 + Math.random() * .8) * h * 1.25, a: Math.random() * 6, s: 7 + Math.random() * 9, c: COLS[Math.floor(Math.random() * 17)] }));
  const go = now => { const t = (now - t0) / 1000; c.clearRect(0, 0, w, h); if (t > 3.2 || !$('fin').open) return; for (const b of bits) { const d = 1 - Math.exp(-1.6 * t); c.save(); c.translate(b.x + b.u * d / 1.3, b.y + b.v * d / 1.6 + h * .28 * t * t); c.rotate(b.a + t * 5); c.scale(1, Math.cos(b.a + t * 8)); c.fillStyle = b.c; c.fillRect(-b.s / 2, -b.s / 3, b.s, b.s * .66); c.restore(); } requestAnimationFrame(go); };
  requestAnimationFrame(go);
};

/* ---------- Музыка и звуки ---------- */
const sw = () => { $('mus').setAttribute('aria-checked', SND.opt.music); $('sfx').setAttribute('aria-checked', SND.opt.sfx); press($('tunes'), (b, i) => i === SND.opt.tune); $('tunes').classList.toggle('dim', !SND.opt.music); };
$('tunes').innerHTML = SND.tunes.map(n => `<button>${n}</button>`).join('');
for (const b of document.querySelectorAll('[data-i=sound]')) b.onclick = () => { SND.fx('tap'); sw(); $('snd').showModal(); };
$('mus').onclick = () => { SND.set('music', !SND.opt.music); SND.fx(SND.opt.music ? 'on' : 'off'); sw(); };
$('sfx').onclick = () => { SND.set('sfx', !SND.opt.sfx); SND.fx('on'); sw(); };
$('tunes').onclick = ev => { const b = ev.target.closest('button'); if (b) { SND.set('tune', idx(b)); if (!SND.opt.music) SND.set('music', true); SND.fx('tap'); sw(); } };
$('sok').onclick = () => { SND.fx('tap'); $('snd').close(); };
for (const d of document.querySelectorAll('dialog')) d.addEventListener('click', ev => { if (ev.target === d) d.close(); });

/* ---------- Выбор картинки ---------- */
// Цвета раздела: верх, низ, светлый фон
const TINT = { zoo: ['#e05a10', '#ff9a4d', '#ffe6d1'], car: ['#1c63d6', '#4fa8ff', '#d9ebff'], sea: ['#067f8c', '#22c3c4', '#cff4f2'], dino: ['#35801f', '#77c94e', '#e0f5d3'], tale: ['#b3297f', '#f56fb0', '#ffdeee'], princess: ['#6a3bd0', '#aa7bff', '#eaddff'], pals: ['#9c5200', '#f0a52e', '#ffefcb'], ny: ['#bd1f3c', '#ff6b75', '#ffdfe2'], own: ['#3f4cd0', '#7f8dff', '#dfe3ff'] };
const all = [...CATS, { id: 'own', name: 'Мои' }], urls = {};
$('cats').innerHTML = all.map(c => `<button data-k="${c.id}"><svg viewBox="0 0 60 56" aria-hidden="true">${CI[c.id]}</svg>${c.name}</button>`).join('');
$('cats').onclick = ev => { const b = ev.target.closest('button'); if (b) { cat = b.dataset.k; SND.fx('cat', idx(b)); b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); home(); $('home').scrollTop = 0; } };
const blobUrl = async key => urls[key] ||= await get(key).then(b => b ? URL.createObjectURL(b) : '');
let turn = 0;
const home = async () => {
  const me = ++turn, c = all.find(q => q.id === cat); TINT[cat].forEach((v, i) => document.documentElement.style.setProperty('--k' + i, v)); press($('cats'), b => b.dataset.k === cat);
  const have = new Set(await keys()), items = [];
  const col1 = async id => { const k = ['thumb:', 'paint:'].map(q => q + id).find(q => have.has(q)); return k ? `<img alt="" src="${await blobUrl(k)}">` : ''; };
  const card = (id, name, done, art, del = '') => `<div class="card${done ? ' on' : ''}" style="--n:${items.length}"><button data-p="${id}"><span class="pic">${done}${art}</span><b>${name}</b></button>${del}</div>`;
  if (c.pics) for (const id in c.pics) items.push(card(id, c.pics[id][0], await col1(id), svgOf(c.pics[id][1]).replace('<svg', '<svg class="art" aria-hidden="true"').replaceAll('#000', '#1f1a2e')));
  else {
    items.push(card('blank', 'Чистый лист', await col1('blank'), ''));
    items.push(`<div class="card" style="--n:1"><button id="add"><span class="pic plus">${ic('<path d="M16 6V26M6 16H26"/>', 4)}</span><b>Добавить свою</b></button></div>`);
    for (const key of [...have].filter(q => q.startsWith('own:')).sort()) { const id = key.slice(4); items.push(card(id, 'Моя картинка', await col1(id) || '<i></i>', `<img class="art" alt="" src="${await blobUrl(key)}">`, `<button class="del" data-d="${id}" aria-label="Удалить картинку">${ic('<path d="M9 9L23 23M23 9L9 23"/>', 4)}</button>`)); }
  }
  if (me === turn) $('grid').innerHTML = items.join('');
};
$('grid').onclick = ev => { const b = ev.target.closest('button'); if (!b) return; if (b.id === 'add') { SND.fx('tap'); $('file').click(); } else if (b.dataset.d) { SND.fx('tap'); ask('Удалить эту картинку?', async () => { SND.fx('clear'); const id = b.dataset.d; for (const k of ['own:', 'paint:', 'thumb:']) { forget(k + id); await drop(k + id); } home(); }); } else { SND.fx('open'); open(b.dataset.p); } };
// Своя картинка: осветляем фон, усиливаем линии
$('file').onchange = async () => {
  const fl = $('file').files[0]; $('file').value = ''; if (!fl) return;
  try {
    const im = await blobImg(fl), t = mk(W, H), c = t.getContext('2d'), z = Math.min(W / im.width, H / im.height), w = im.width * z, h = im.height * z; c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); c.drawImage(im, (W - w) / 2, (H - h) / 2, w, h);
    const d = c.getImageData(0, 0, W, H), q = d.data; for (let i = 0; i < q.length; i += 4) { const v = Math.max(0, Math.min(255, (q[i] * .3 + q[i + 1] * .59 + q[i + 2] * .11 - 70) * 2.1)); q[i] = q[i + 1] = q[i + 2] = v; } c.putImageData(d, 0, 0);
    const b = await new Promise(k => t.toBlob(k)), id = 'my' + Date.now(); await put('own:' + id, b); await open(id);
  } catch { say('Этот файл не открылся. Подойдёт обычная картинка JPG или PNG'); }
};


sync(); home();
navigator.serviceWorker?.register('sw.js').catch(() => {}); navigator.storage?.persist?.().catch(() => {});
}
