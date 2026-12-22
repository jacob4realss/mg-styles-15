// "Doomsday's ending, but it's a video game": vertical pixel-art reel.
// Indexed 180x320 frame, scaled x6 through a CRT pass (after demos/20-pixel). Every frame is a pure function of t.
const W = 180, H = 320, FPS = 30;
const cues = await (await fetch('cues.json')).json();
const L = Object.fromEntries(cues.lines.map(l => [l.id, l]));
const DUR = cues.dur, T = cues.at;   // T: word times used as cue points (cues.py)
let BARE = false;                      // Doom without the mask
// ---------------------------------------------------------------- palette
const PAL = [[0, 0, 0]], C = {};
const def = o => { for (const [n, h] of Object.entries(o)) { C[n] = PAL.length; PAL.push([0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16))); } };
def({ k: '0d0b1a', k2: '1b1a33', n1: '2a2f5a', n2: '3d4a8a', b1: '4f6fc0', b2: '5b9bea', b3: '8cc8f5', b4: 'c8ecff', w: 'ffffff',
  p0: '1d1030', p1: '3b1f47', p2: '6b2d5c', p3: 'b0415f', r0: '7a1f2e', r1: 'd23c3c', r2: 'f0685a', o1: 'f59a4a', y1: 'ffd166', y2: 'fff3b0',
  g0: '0b2a22', g1: '135239', g2: '1f8a4c', g3: '3cc45e', g4: '8cf07a', g5: 'd8ffa0', br0: '2b1a1f', br1: '5a3326', br2: '8a5236', br3: 'c07a45', br4: 'e8b27c',
  sk: 'f2b08c', sk2: 'cf8464', m0: '343a55', m1: '596284', m2: '8c97b8', m3: 'c3cde2', m4: 'eef3ff', wh1: 'a9b2d6', wh2: 'dfe5fa', st0: '1c1b30', st1: '2d2b48', st2: '434066', st3: '625e8c' });
// ---------------------------------------------------------------- helpers
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), R = Math.round, FL = Math.floor;
const seg = (t, a, b) => clamp((t - a) / (b - a)), eo = x => 1 - (1 - x) ** 3, ei = x => x * x * x;
const hash = (x, y = 0) => { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], bay = (x, y) => (BAY[(y & 3) * 4 + (x & 3)] + .5) / 16;
const mk = (w, h) => ({ w, h, d: new Uint8Array(w * h) });
const FB = mk(W, H); let G = FB, shk = [0, 0], white = 0;
const px = (x, y, c) => { x |= 0; y |= 0; if (x >= 0 && x < G.w && y >= 0 && y < G.h) G.d[y * G.w + x] = c; };
const rect = (x, y, w, h, c) => { for (let j = R(y); j < R(y + h); j++) for (let i = R(x); i < R(x + w); i++) px(i, j, c); };
const ell = (cx, cy, rx, ry, c) => { for (let y = FL(cy - ry); y <= cy + ry; y++) for (let x = FL(cx - rx); x <= cx + rx; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) px(x, y, typeof c === 'function' ? c(x, y) : c); };
const poly = (P, c) => { let y0 = 1e9, y1 = -1e9; for (const p of P) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  for (let y = FL(y0); y <= y1; y++) { const X = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], q = y + .5; if ((a[1] <= q) !== (b[1] <= q)) X.push(a[0] + (q - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); }
    X.sort((a, b) => a - b); for (let i = 0; i + 1 < X.length; i += 2) for (let x = R(X[i]); x < R(X[i + 1]); x++) px(x, y, typeof c === 'function' ? c(x, y) : c); } };
const line = (x0, y0, x1, y1, th, c) => { const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0))); for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; if (th <= 1) px(R(x), R(y), c); else rect(x - th / 2, y - th / 2, th, th, c); } };
const glow = (cx, cy, r, c, a = 1) => { for (let y = FL(cy - r); y <= cy + r; y++) for (let x = FL(cx - r); x <= cx + r; x++) { const q = 1 - Math.hypot(x - cx, y - cy) / r; if (q > 0 && q * a > bay(x, y)) px(x, y, c); } };
const grad = (y0, y1, cs) => { for (let y = y0; y < y1; y++) { const u = (y - y0) / (y1 - y0) * (cs.length - 1); for (let x = 0; x < W; x++) px(x, y, cs[Math.min(cs.length - 1, FL(u) + (u % 1 > bay(x, y) ? 1 : 0))]); } };
function make(w, h, fn, ol = C.k) { const s = mk(w, h), o = G; G = s; fn(); G = o; if (!ol) return s; const d = s.d.slice();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!s.d[y * w + x] && ((x && s.d[y * w + x - 1]) || (x < w - 1 && s.d[y * w + x + 1]) || (y && s.d[(y - 1) * w + x]) || (y < h - 1 && s.d[(y + 1) * w + x]))) d[y * w + x] = ol;
  return { w, h, d }; }
const cache = new Map(), memo = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
// blit with optional flip / recolour map / solid flash / dissolve 0..1
function blit(s, x, y, { flip, map, solid, dis = 0, sy = 1 } = {}) { x = R(x); y = R(y); const h = R(s.h * sy);
  for (let j = 0; j < h; j++) for (let i = 0; i < s.w; i++) { const jj = Math.min(s.h - 1, FL(j / sy)); let c = s.d[jj * s.w + (flip ? s.w - 1 - i : i)]; if (!c) continue; if (dis && hash(i >> 1, jj >> 1) < dis) continue;
    px(x + i, y + j, solid || (map && map[c]) || c); } }
// ---------------------------------------------------------------- text (Press Start 2P, 8 px)
const tc = Object.assign(document.createElement('canvas'), { width: 8, height: 10 }).getContext('2d', { willReadFrequently: true });
const glyph = ch => memo('g' + ch, () => { tc.clearRect(0, 0, 8, 10); tc.font = '8px PS2P'; tc.textBaseline = 'alphabetic'; tc.fillStyle = '#fff'; tc.fillText(ch, 0, 8); const d = tc.getImageData(0, 0, 8, 10).data, o = []; for (let i = 0; i < 80; i++) if (d[i * 4 + 3] > 110) o.push([i % 8, FL(i / 8)]); return o; });
const text = (s, x, y, c, sh = C.k) => { [...s].forEach((ch, i) => { for (const [a, b] of glyph(ch)) { if (sh) px(x + i * 8 + a + 1, y + b + 1, sh); } }); [...s].forEach((ch, i) => { for (const [a, b] of glyph(ch)) px(x + i * 8 + a, y + b, c); }); };
const ctext = (s, cx, y, c, sh) => text(s, R(cx - s.length * 4), y, c, sh);
function big(s, cx, y, k, ramp, { solid, ext = 2 } = {}) { // chunky outlined logo type
  const sp = memo(`B${s}|${k}|${ramp}`, () => { const w = s.length * 8 * k + 6, h = 8 * k + 8, m = mk(w, h), o = G; G = m;
    const each = f => [...s].forEach((ch, i) => glyph(ch).forEach(([a, b]) => f(3 + (i * 8 + a) * k, 3 + b * k, b)));
    each((X, Y) => rect(X - 2, Y - 2, k + 4, k + 4 + ext, C.k)); each((X, Y) => rect(X, Y + ext, k, k, ramp[0]));
    each((X, Y, b) => { for (let j = 0; j < k; j++) rect(X, Y + j, k, 1, ramp[1 + Math.min(ramp.length - 2, FL((b * k + j) / (7 * k) * (ramp.length - 1)))]); }); G = o; return m; });
  blit(sp, cx - sp.w / 2, y, { solid }); }
const GOLD = [C.r0, C.y2, C.y1, C.o1, C.r2], GRN = [C.g0, C.g5, C.g4, C.g3, C.g2], RED = [C.p1, C.y1, C.r2, C.r1, C.r0], ICE = [C.n1, C.w, C.b4, C.b3, C.b2];
const slam = (t, a) => t < a ? null : t < a + .1 ? -R(30 * (1 - (t - a) / .1)) : t < a + .17 ? 2 : 0;
// ---------------------------------------------------------------- cast
const WHITE = { [C.g0]: C.m1, [C.g1]: C.wh1, [C.g2]: C.wh2, [C.g3]: C.w, [C.g4]: C.y2 };
// the face under the mask: goatee, swept hair, burn scars
function tonyFace(x, y, k, ex = 0) { ell(x, y + k, 13 * k, 16 * k, (a) => a > x + 7 * k ? C.sk2 : C.sk);
  poly([[x - 13 * k, y - 3 * k], [x - 12 * k, y - 13 * k], [x - 4 * k, y - 17 * k], [x + 5 * k, y - 16 * k], [x + 12 * k, y - 12 * k], [x + 13 * k, y - 3 * k], [x + 10 * k, y - 8 * k], [x + 1 * k, y - 10 * k], [x - 9 * k, y - 8 * k]], (a, b) => b < y - 12 * k && a < x ? C.br2 : C.br1);
  rect(x - 9 * k, y - 5 * k, 7 * k, 2 * k, C.br1); rect(x + 2 * k, y - 5 * k, 7 * k, 2 * k, C.br1); rect(x - 8 * k, y - 2 * k, 5 * k, 3 * k, C.w); rect(x + 3 * k, y - 2 * k, 5 * k, 3 * k, C.w); rect(x - 6 * k + ex, y - 2 * k, 2 * k, 3 * k, C.g2); rect(x + 5 * k + ex, y - 2 * k, 2 * k, 3 * k, C.g2);
  rect(x - k, y + 2 * k, 2 * k, 3 * k, C.sk2); rect(x - 5 * k, y + 6 * k, 10 * k, k, C.br0); rect(x - 4 * k, y + 8 * k, 8 * k, k, C.r0); rect(x - 3 * k, y + 10 * k, 6 * k, 4 * k, C.br0); rect(x - 6 * k, y + 7 * k, k, 4 * k, C.br0); rect(x + 5 * k, y + 7 * k, k, 4 * k, C.br0);
  line(x + 6 * k, y - 9 * k, x + 10 * k, y + 5 * k, Math.max(1, k), C.r1); line(x + 9 * k, y - 4 * k, x + 7 * k, y + 8 * k, Math.max(1, k), C.r2); }
// big Doom, 100 x 104. arm: 0 rest, 1 pointing left, 2 both raised
const doom = (arm = 0, eye = 0, sway = 0) => memo(`doom${arm}${eye}${sway}${BARE}`, () => make(100, 104, () => {
  const s = sway; poly([[34, 34], [66, 34], [86 + s, 102], [74 + s, 98], [62, 103], [50, 99], [38, 103], [26 + s, 98], [12 + s, 102]], (x, y) => { const f = (x * 1.0 - (x - 50) * (y - 34) / 95); return FL(f) % 9 < 2 ? C.g0 : x > 62 ? C.g0 : C.g1; });
  poly([[38, 44], [62, 44], [67, 97], [33, 97]], (x, y) => x > 57 ? C.g1 : (x - 50) * 40 / (y) % 5 < 1 && y > 68 ? C.g1 : C.g2);
  rect(40, 95, 8, 7, C.m2); rect(52, 95, 8, 7, C.m1);
  rect(36, 66, 28, 5, C.br2); rect(36, 66, 28, 1, C.br3); rect(46, 65, 8, 7, C.y1); rect(48, 67, 4, 3, C.o1);
  const armor = (P) => { for (let i = 0; i + 1 < P.length; i++) { line(...P[i], ...P[i + 1], 8, C.m1); } for (let i = 0; i + 1 < P.length; i++) line(P[i][0] - 1, P[i][1] - 1, P[i + 1][0] - 1, P[i + 1][1] - 1, 4, C.m2); const h = P[P.length - 1]; ell(h[0], h[1], 5, 5, C.m2); ell(h[0] - 1, h[1] - 1, 3, 3, C.m3); const e = P[1]; ell(e[0], e[1], 4, 4, C.m3); };
  if (arm === 1) { armor([[35, 47], [24, 54], [8, 50]]); rect(1, 48, 5, 2, C.m3); armor([[65, 47], [74, 60], [68, 72]]); }
  else if (arm === 2) { armor([[35, 47], [22, 40], [16, 24]]); armor([[65, 47], [78, 40], [84, 24]]); }
  else { armor([[35, 47], [25, 60], [31, 72]]); armor([[65, 47], [75, 60], [69, 72]]); }
  poly([[28, 44], [50, 36], [72, 44], [68, 54], [50, 49], [32, 54]], (x, y) => x > 60 ? C.g1 : y < 43 ? C.g3 : C.g2);
  ell(35, 48, 4, 4, C.y1); ell(34, 47, 2, 2, C.y2); ell(65, 48, 4, 4, C.o1); ell(64, 47, 2, 2, C.y1);
  poly([[50, 1], [62, 6], [70, 18], [70, 34], [64, 43], [36, 43], [30, 34], [30, 18], [38, 6]], (x, y) => x > 63 ? C.g1 : x < 36 && y < 28 ? C.g3 : y < 7 ? C.g3 : C.g2);
  if (BARE) { ell(50, 25, 15, 18, C.g0); tonyFace(50, 25, 1); return; }
  ell(50, 25, 15, 18, C.g0); ell(50, 26, 13, 16, (x, y) => x > 57 ? C.m1 : x < 43 ? C.m3 : C.m2);
  rect(40, 17, 20, 2, C.m3); rect(39, 19, 22, 1, C.m0); 
  const e = eye ? C.w : C.g4; rect(41, 22, 7, 4, C.k); rect(52, 22, 7, 4, C.k); rect(42, 23, 5, 2, e); rect(53, 23, 5, 2, e); if (eye) { rect(40, 23, 20, 2, C.g5); }
  rect(49, 24, 2, 7, C.m3); rect(51, 25, 1, 6, C.m0);
  rect(43, 34, 14, 5, C.k); for (let x = 44; x < 57; x += 3) rect(x, 34, 1, 5, C.m2); for (const [x, y] of [[39, 30], [61, 30], [42, 13], [58, 13]]) px(x, y, C.m4);
}));
// chibi hero, 48 x 60; feet at y 58, centre x 24
function chibi(id, { legs = 0, hL = [10, 40], hR = [38, 40], bob = 0, back, suit, suit2, pants, boots, chest, hair, beard, sleeve, held, face = 0 }) {
  return memo(['ch', id, legs, hL, hR, bob, face].join(), () => make(48, 60, () => { const b = bob;
    back && back(b); const l = [[0, 0], [-3, 2], [0, 0], [3, 2]][legs], l2 = [[0, 0], [3, 0], [0, 0], [-3, 0]][legs];
    rect(17 + l[0], 44, 6, 13 - l[1], pants); rect(25 + l2[0], 44, 6, 13 - l2[1] - (legs === 3 ? 2 : 0), pants); rect(16 + l[0], 53 - l[1], 8, 5, boots); rect(24 + l2[0], 53 - (legs === 3 ? 2 : 0), 8, 5, boots);
    line(16, 33 + b, ...hL, 6, sleeve || suit); ell(hL[0], hL[1], 3, 3, C.sk);
    rect(14, 29 + b, 20, 17 - b, suit); rect(29, 30 + b, 5, 16 - b, suit2); chest && chest(b);
    held && held(hR, b); line(32, 33 + b, ...hR, 6, sleeve || suit2); ell(hR[0], hR[1], 3, 3, C.sk2);
    ell(24, 17 + b, 11, 11, (x) => x > 31 ? C.sk2 : C.sk); beard && beard(b); hair(b);
    if (face === 1) { rect(18, 16 + b, 4, 5, C.w); rect(27, 16 + b, 4, 5, C.w); rect(20, 18 + b, 2, 2, C.k); rect(29, 18 + b, 2, 2, C.k); ell(24, 25 + b, 2, 2, C.k); }
    else { rect(19, 17 + b, 2, 4, C.k); rect(28, 17 + b, 2, 4, C.k); px(19, 17 + b, C.w); px(28, 17 + b, C.w); rect(22, 24 + b, 5, 1, C.br0); }
  })); }
const axe = ([x, y]) => { line(x, y + 9, x, y - 20, 3, C.br2); line(x - 1, y + 9, x - 1, y - 20, 1, C.br3); poly([[x + 1, y - 26], [x + 8, y - 28], [x + 10, y - 20], [x + 7, y - 12], [x + 1, y - 15]], C.m3); poly([[x - 1, y - 26], [x - 7, y - 24], [x - 7, y - 16], [x - 1, y - 15]], C.m2); line(x + 9, y - 27, x + 9, y - 14, 1, C.b4); };
const thor = o => chibi('thor' + (o.noAxe ? 'n' : ''), { ...o, suit: C.n2, suit2: C.n1, pants: C.k2, boots: C.br2, sleeve: C.m2, held: o.noAxe ? null : axe,
  back: b => poly([[14, 28 + b], [34, 28 + b], [40, 55], [30, 52], [24, 56], [16, 52], [7, 55]], (x) => x % 6 < 2 ? C.r0 : C.r1),
  chest: b => { for (const [x, y] of [[18, 32], [27, 32], [18, 39], [27, 39]]) { rect(x, y + b, 4, 4, C.m3); px(x + 3, y + 3 + b, C.m1); } rect(14, 44, 20, 2, C.y1); },
  beard: b => { poly([[14, 20 + b], [18, 23 + b], [30, 23 + b], [34, 20 + b], [32, 28 + b], [24, 31 + b], [16, 28 + b]], C.y1); },
  hair: b => { rect(11, 13 + b, 5, 16, C.y1); rect(32, 13 + b, 5, 16, C.o1); poly([[12, 14 + b], [14, 6 + b], [24, 3 + b], [34, 6 + b], [36, 14 + b]], (x) => x > 28 ? C.m2 : C.m3); rect(12, 12 + b, 24, 2, C.m1); poly([[12, 13 + b], [3, 2 + b], [5, 0], [15, 9 + b]], C.w); poly([[36, 13 + b], [45, 2 + b], [43, 0], [33, 9 + b]], C.wh2); } });
const tony = o => chibi('tony', { ...o, suit: C.r1, suit2: C.r0, pants: C.r0, boots: C.y1, sleeve: C.y1,
  chest: b => { rect(16, 40, 16, 2, C.y1); ell(24, 35 + b, 4, 4, C.b2); ell(24, 35 + b, 2.5, 2.5, C.w); }, 
  beard: b => { rect(21, 22 + b, 7, 1, C.br0); rect(22, 26 + b, 5, 3, C.br0); px(18, 23 + b, C.br0); },
  hair: b => { poly([[12, 17 + b], [12, 8 + b], [18, 3 + b], [25, 5 + b], [32, 3 + b], [37, 9 + b], [36, 17 + b], [33, 11 + b], [26, 10 + b], [16, 12 + b]], (x, y) => y < 6 + b ? C.br2 : C.br1); } });
const steve = o => chibi('steve', { ...o, suit: C.br2, suit2: C.br1, pants: C.n2, boots: C.br1, sleeve: C.sk,
  chest: b => { line(15, 30 + b, 33, 44, 3, C.br4); line(33, 30 + b, 15, 44, 3, C.br3); ell(24, 37 + b, 4, 4, C.m3); ell(24, 37 + b, 2, 2, C.b1); rect(14, 44, 20, 2, C.y1); rect(11, 28 + b, 7, 5, C.m2); },
  held: ([x, y]) => { line(x, y + 2, x + 5, y - 22, 3, C.m3); line(x + 1, y + 2, x + 6, y - 22, 1, C.w); line(x - 4, y - 3, x + 5, y - 1, 2, C.y1); },
  beard: b => poly([[14, 21 + b], [18, 23 + b], [30, 23 + b], [34, 21 + b], [31, 28 + b], [24, 29 + b], [17, 28 + b]], C.br3),
  hair: b => { poly([[12, 16 + b], [12, 8 + b], [17, 3 + b], [30, 3 + b], [37, 8 + b], [36, 16 + b], [33, 10 + b], [18, 9 + b]], (x, y) => y < 6 + b ? C.y2 : C.y1); } });
const loki = o => chibi('loki', { ...o, suit: C.g2, suit2: C.g1, pants: C.k2, boots: C.br1, sleeve: C.g1, chest: b => { line(15, 30 + b, 24, 44, 2, C.y1); line(33, 30 + b, 24, 44, 2, C.o1); rect(14, 44, 20, 2, C.y1); },
  back: b => poly([[14, 28 + b], [34, 28 + b], [41, 56], [7, 56]], C.g1),
  hair: b => { rect(11, 12 + b, 4, 15, C.k2); rect(33, 12 + b, 4, 15, C.k2); poly([[12, 15 + b], [14, 6 + b], [24, 4 + b], [34, 6 + b], [36, 15 + b], [24, 11 + b]], C.y1); for (const s of [-1, 1]) { line(24 + s * 8, 8 + b, 24 + s * 13, 3 + b, 3, C.y1); line(24 + s * 13, 3 + b, 24 + s * 9, 0, 2, C.y2); } } });
const four = (i, o) => chibi('four' + i, { ...o, suit: C.b1, suit2: C.n2, pants: C.n1, boots: C.w, chest: b => { ell(24, 37 + b, 5, 5, C.w); rect(22, 34 + b, 1, 4, C.k); rect(22, 37 + b, 5, 1, C.k); rect(25, 34 + b, 1, 7, C.k); },
  hair: b => { const h = [C.br1, C.y1, C.o1, C.br3][i], g = [C.m2, C.y2, C.y1, C.o1][i]; if (i === 1) { rect(10, 10 + b, 5, 20, h); rect(33, 10 + b, 5, 20, h); } if (i === 3) { for (const [x, y] of [[14, 9], [21, 7], [28, 9], [32, 14], [13, 22], [30, 24]]) rect(x, y + b, 4, 3, C.br2); rect(12, 7 + b, 24, 5, h); return; }
    poly([[12, 16 + b], [12, 8 + b], [18, 3 + b], [30, 3 + b], [37, 8 + b], [36, 16 + b], [32, 10 + b], [17, 10 + b]], (x) => i === 0 && (x < 15 || x > 33) ? g : h); } });
const small = (sp, k = .62) => { const s = mk(R(sp.w * k), R(sp.h * k)); for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) s.d[y * s.w + x] = sp.d[Math.min(sp.h - 1, FL(y / k)) * sp.w + Math.min(sp.w - 1, FL(x / k))]; return s; };
const james = memo('james', () => small(chibi('james', { suit: C.b2, suit2: C.b1, pants: C.n1, boots: C.r1, hair: b => poly([[12, 16 + b], [12, 8 + b], [18, 3 + b], [30, 3 + b], [37, 8 + b], [36, 16 + b], [32, 10 + b], [17, 10 + b]], C.y1) })));
const shield = make(26, 26, () => { ell(12.5, 12.5, 12, 12, C.br2); ell(12.5, 12.5, 10, 10, C.br3); ell(12.5, 12.5, 7, 7, C.br2); ell(12.5, 12.5, 4, 4, C.m3); ell(11.5, 11.5, 2, 2, C.w); });
const ship = make(46, 26, () => { poly([[0, 13], [14, 5], [34, 4], [45, 12], [45, 15], [34, 21], [14, 21]], (x, y) => y < 9 ? C.m4 : y < 15 ? C.m3 : C.m1); poly([[26, 6], [38, 7], [42, 12], [26, 12]], C.b2); rect(28, 7, 6, 2, C.w); poly([[8, 7], [18, 7], [10, 0], [4, 0]], C.r1); poly([[8, 19], [18, 19], [10, 25], [4, 25]], C.r0); rect(0, 10, 4, 7, C.m0); rect(15, 14, 26, 2, C.r1); });
const throne = make(56, 62, () => { poly([[10, 62], [10, 14], [18, 2], [28, 10], [38, 2], [46, 14], [46, 62]], (x, y) => x > 38 ? C.wh1 : C.wh2); poly([[16, 58], [16, 18], [28, 14], [40, 18], [40, 58]], C.g1); rect(4, 40, 11, 22, C.wh2); rect(41, 40, 11, 22, C.wh1); rect(3, 38, 13, 3, C.y1); rect(40, 38, 13, 3, C.o1); ell(28, 8, 3, 3, C.g4); ell(18, 3, 2, 2, C.y1); ell(38, 3, 2, 2, C.y1); });
// small seated / standing Doom, 40 x 48
const doomS = memo('doomS', () => make(40, 50, () => { poly([[10, 20], [30, 20], [37, 48], [3, 48]], (x) => x > 28 ? C.g0 : x % 7 < 2 ? C.g0 : C.g1); poly([[14, 22], [26, 22], [28, 47], [12, 47]], C.g2); rect(13, 34, 14, 2, C.y1); line(10, 25, 6, 36, 5, C.m2); line(30, 25, 34, 36, 5, C.m1); poly([[20, 0], [29, 5], [32, 14], [29, 23], [11, 23], [8, 14], [11, 5]], (x) => x > 26 ? C.g1 : x < 12 ? C.g3 : C.g2); ell(20, 13, 8, 9, C.g0); ell(20, 13.5, 7, 8, (x) => x > 23 ? C.m1 : C.m3); rect(14, 11, 5, 3, C.k); rect(21, 11, 5, 3, C.k); rect(15, 12, 3, 1, C.g4); rect(22, 12, 3, 1, C.g4); rect(16, 18, 8, 2, C.k); }));
// the green flame player. mood: happy wow scared cry angry think
function flame(cx, by, s, t, mood, press = 0) { const fr = FL(t * 10);
  glow(cx, by - 14 * s, 25 * s, C.g1, .85); glow(cx, by - 13 * s, 20 * s, C.g2, .5);
  for (const [k, col, dy] of [[1, C.g2, 0], [.84, C.g3, 0], [.6, C.g4, 0], [.36, C.g5, 1]]) { const hh = 30 * s * k, ww = 11.5 * s * k;
    for (let j = 0; j < hh; j++) { const u = j / hh, w = ww * (u < .32 ? Math.sqrt(1 - ((.32 - u) / .32) ** 2 * .75) : (1 - (u - .32) / .68) ** .85), sw = Math.sin(fr * 1.3 + u * 5) * 3.2 * s * u * u, sp = u > .45 && u < .62 ? (hash(fr, j >> 1) > .6 ? 1 : 0) : 0; rect(cx + sw - w - sp, by - j - dy, 2 * w + sp * 2, 1, col); } }
  for (let i = 0; i < 3; i++) { const p = (t * .9 + i / 3) % 1; rect(cx + Math.sin(i * 2.4 + t * 2) * 10 * s, by - (20 + p * 20) * s, p < .5 ? 2 : 1, p < .5 ? 2 : 1, C.g4); }
  const ex = 5 * s, ey = by - 13 * s, bl = ((t + 1) % 2.3) < .1 && mood !== 'wow'; const E = (x) => {
    if (bl) return rect(x - 1.5 * s, ey, 3 * s, 1, C.k);
    if (mood === 'wow' || mood === 'scared') { ell(x, ey, 2.8 * s, 3.2 * s, C.w); ell(x, ey + (mood === 'scared' ? 1 : 0), 1.2 * s, 1.5 * s, C.k); }
    else { rect(x - 1.3 * s, ey - 2.4 * s, 2.8 * s, 5 * s, C.k); rect(x - 1.3 * s, ey - 2.4 * s, 1.2 * s, 1.4 * s, C.w); }
    if (mood === 'angry') line(x - 3 * s, ey + (x < cx ? -5 : -3) * s, x + 3 * s, ey + (x < cx ? -3 : -5) * s, 2, C.g0);
    if (mood === 'cry') rect(x - 1, ey + 3 * s + (fr % 4), 2, 3, C.b3); };
  E(cx - ex); E(cx + ex); const my = by - 7 * s, open = (fr % 3) !== 0;
  if (mood === 'wow' || mood === 'scared') ell(cx, my + 1, 2 * s, (open ? 2.6 : 1.8) * s, C.k); else if (mood === 'cry') { rect(cx - 2 * s, my, 4 * s, 1, C.k); px(cx - 3 * s, my + 1, C.k); px(cx + 2 * s, my + 1, C.k); }
  else if (mood === 'angry') { rect(cx - 2.5 * s, my, 5 * s, open ? 2 : 1, C.k); } else { rect(cx - 2.5 * s, my - 1, 5 * s, open ? 3 : 1, C.k); if (open) rect(cx - 1.5 * s, my + 1, 3 * s, 1, C.r2); }
  if (press !== null) { const y = by - 3, d = fr % 2; ell(cx - 11, y + 1, 2, 2, C.g3); ell(cx + 11, y + 1, 2, 2, C.g3); rect(cx - 10, y - 2, 21, 8, C.k); rect(cx - 9, y - 1, 19, 6, C.m2); rect(cx - 9, y - 1, 19, 1, C.m4); rect(cx - 7, y + 1, 4, 1, C.k); rect(cx - 6, y, 1, 3, C.k); px(cx + 4, y + 1 + (d ? 1 : 0), C.r1); px(cx + 5, y + 1 + (d ? 1 : 0), C.r1); px(cx + 7, y + (d ? 0 : 1), C.y1); px(cx + 7, y + 1, C.y1); } }
// ---------------------------------------------------------------- dialogue pages: [line id, [page, page...]], *word* = highlight
const TL = []; for (const l of cues.lines) { let k = 0; for (const p of l.pages) { const n = p.split(' ').length; TL.push({ t0: l.words[k][1], w: l.words.slice(k, k + n).map(q => q[1]), p }); k += n; } } TL[0].t0 = TL[0].w[0] = -1;
const MOOD = [[0, 'happy'], [T.spoilers, 'wow'], [T.boss, 'scared'], [T.loki, 'cry'], [T.stole, 'wow'], [T.two, 'scared'], [T.thor, 'happy'], [T.rips, 'wow'], [T.tonyq, 'think'], [T.killed, 'scared'], [T.freezes, 'wow'], [T.game, 'cry'], [T.son, 'cry'], [T.crashes, 'scared'], [T.builds, 'think'], [T.memories, 'scared'], [T.rules, 'angry'], [T.steve, 'wow'], [T.nomad, 'happy'], [T.but, 'think'], [T.ship, 'wow'], [T.another, 'happy'], [T.continue, 'think'], [T.pick, 'happy']];
function dialog(t) { const x = 5, y = 216, w = 170, h = 44; rect(x, y, w, h, C.k); rect(x + 1, y + 1, w - 2, h - 2, C.w); rect(x + 2, y + 2, w - 4, h - 4, C.n2); rect(x + 3, y + 3, w - 6, h - 6, C.k2); for (let j = y + 3; j < y + h - 3; j++) for (let i = x + 3; i < x + w - 3; i++) if ((j - y) / h * .7 > bay(i, j)) px(i, j, C.n1);
  let m = 'happy'; for (const [a, b] of MOOD) if (t >= a) m = b; const jump = MOOD.some(([a]) => t >= a && t < a + .14 && a) ? 3 : 0;
  flame(27, y + h - 6 - jump, 1.15, t, m);
  let pg = null; for (const q of TL) if (t >= q.t0 - .04) pg = q; if (!pg) return;
  const words = []; let hi = false; for (const raw of pg.p.split(' ')) { let q = raw; if (q[0] === '*') { hi = true; q = q.slice(1); } const end = q.includes('*'); q = q.replace('*', ''); words.push([q, hi]); if (end) hi = false; }
  const lines = [[]]; let n = 0; for (const wd of words) { if (n && n + wd[0].length > 14) { lines.push([]); n = 0; } lines[lines.length - 1].push(wd); n += wd[0].length + 1; }
  let cnt = 0, yy = y + 22 - lines.length * 6 + 1;
  for (const ln of lines) { let xx = 50; for (const [q, hl] of ln) { if (t >= pg.w[cnt] - .05) text(q, xx, yy, hl ? C.y1 : C.w); cnt++; xx += (q.length + 1) * 8; } yy += 12; }
  if (t > pg.w[pg.w.length - 1] + .2 && FL(t * 3) % 2) poly([[162, 251], [169, 251], [165.5, 255]], C.w); }
// ---------------------------------------------------------------- sets
const stars = (t, n = 70, y1 = H) => { for (let i = 0; i < n; i++) { const tw = FL(t * 4 + i) % 5; px(hash(i, 1) * W, hash(i, 2) * y1, tw === 0 ? C.w : tw < 3 ? C.m2 : C.n2); } };
const bricks = (y0, a, b, c) => { for (let y = y0; y < H; y++) for (let x = 0; x < W; x++) { const r = FL((y - y0) / 9), e = (y - y0) % 9 === 0 || (x + (r % 2) * 9) % 18 === 0; let q = e ? a : (y - y0) % 9 === 1 ? c : b; if ((y - 268) / 60 > bay(x, y)) q = C.k; px(x, y, q); } };
const STORM = (() => { const o = G, s = mk(W, 200); G = s; for (let y = 0; y < 200; y++) { const cs = [C.k, C.k2, C.p0, C.p1, C.p2, C.p3], u = y / 200 * 5; for (let x = 0; x < W; x++) px(x, y, cs[Math.min(5, FL(u) + (u % 1 > bay(x, y) ? 1 : 0))]); }
  for (let i = 0; i < 16; i++) { const cx = hash(i, 5) * W, cy = 20 + hash(i, 6) * 75; for (let k = 0; k < 4; k++) ell(cx + k * 10 - 15, cy + hash(i, k) * 5, 11, 5, k % 2 ? C.p1 : C.k2); }
  poly([[0, 200], [0, 150], [22, 128], [40, 152], [62, 120], [88, 150], [116, 126], [140, 148], [162, 118], [180, 140], [180, 200]], C.p0);
  for (const [x, w, y] of [[14, 14, 92], [34, 22, 110], [118, 24, 104], [148, 16, 80]]) { rect(x, y, w, 110, C.k); poly([[x - 3, y], [x + w / 2, y - 24], [x + w + 3, y]], C.k); for (let j = y + 8; j < 185; j += 14) for (let i = x + 4; i < x + w - 3; i += 7) rect(i, j, 2, 4, hash(i, j) > .4 ? C.g3 : C.g1); }
  G = o; return s; })();
function bolt(x, y0, y1, seed, c = C.w) { let q = x; for (let y = y0; y < y1; y += 8) { const n = q + (hash(seed, y) - .5) * 16; line(q, y, n, y + 8, 4, C.b2); line(q, y, n, y + 8, 2, c); q = n; } return q; }
function castle(t, fl) { FB.d.set(STORM.d); if (fl) for (let i = 0; i < W * 125; i++) if (bay(i % W, FL(i / W)) < .35) FB.d[i] = C.b3; for (const x of [70, 108]) { rect(x, 176, 3, 26, C.br1); glow(x + 1, 172, 13, C.g2, .7); ell(x + 1, 172 + FL(t * 9 + x) % 2, 3, 5, C.g4); } rect(0, 198, W, 2, C.st3); bricks(200, C.st0, C.st1, C.st2); }
const bar = (x, y, w, u, c1, c2) => { rect(x, y, w, 8, C.k); rect(x + 1, y + 1, w - 2, 6, C.m4); rect(x + 2, y + 2, w - 4, 4, C.r0); rect(x + 2, y + 2, (w - 4) * clamp(u), 4, c1); rect(x + 2, y + 2, (w - 4) * clamp(u), 1, c2); };
const hud = (hp1, boss, t) => { text('THOR', 8, 34, C.b4); bar(8, 44, 66, hp1, hp1 < .3 && FL(t * 8) % 2 ? C.w : C.y1, C.y2); text('DOOM', 140, 34, C.g4); bar(90, 44, 82, boss, C.g3, C.g5); };
const boom = (x, y, a, r = 30, n = 22, cs = [C.w, C.y2, C.y1, C.o1, C.r1, C.p2]) => { if (a < 0 || a > .9) return; if (a < .12) ell(x, y, r * .8 * a / .12, r * .8 * a / .12, C.w); for (let i = 0; i < n; i++) { const an = i * 2.4 + hash(i, 9), v = .4 + hash(i, 3), d = r * 1.5 * v * eo(a / .9), q = Math.max(0, (1 - a / .9) * r * .24 * (.5 + hash(i, 4))); if (q > .6) ell(x + Math.cos(an) * d, y + Math.sin(an) * d * .8, q, q, cs[Math.min(cs.length - 1, FL(a / .9 * cs.length + hash(i, 7)))]); } };
const planet = (i, x, y, r) => { const cs = [[C.b1, C.g3, C.n2], [C.r1, C.o1, C.r0], [C.p3, C.r2, C.p2], [C.y1, C.y2, C.br3], [C.b2, C.w, C.b1], [C.g2, C.b3, C.g1], [C.m2, C.m4, C.m1]][i % 7]; ell(x, y, r + 1, r + 1, C.k); ell(x, y, r, r, (a, b) => (a - x) + (b - y) > r * .75 ? cs[2] : hash(FL((a - x + 40) / 3) + i * 9, FL((b - y + 40) / 3)) > .6 ? cs[1] : cs[0]); px(x - r * .5, y - r * .5, C.w); };
const heart = (x, y, s) => { const f = (c, k) => { ell(x - 5 * k, y - 3 * k, 5.6 * k, 5.6 * k, c); ell(x + 5 * k, y - 3 * k, 5.6 * k, 5.6 * k, c); poly([[x - 10.4 * k, y - 1 * k], [x + 10.6 * k, y - 1 * k], [x, y + 12 * k]], c); }; f(C.k, s * 1.18); f(C.o1, s); f(C.y1, s * .74); f(C.w, s * .38); };
const box = (x, y, w, h, c = C.k2, b = C.w) => { rect(x - 1, y - 1, w + 2, h + 2, C.k); rect(x, y, w, h, b); rect(x + 2, y + 2, w - 4, h - 4, c); };
const bubble = (s, x, y, tx) => { const w = Math.max(...s.map(q => q.length)) * 8 + 10, h = s.length * 11 + 8; rect(x - 1, y - 1, w + 2, h + 2, C.k); rect(x, y, w, h, C.w); poly([[tx - 5, y + h], [tx + 5, y + h], [tx - 2, y + h + 9]], C.k); poly([[tx - 3, y + h - 1], [tx + 3, y + h - 1], [tx - 1, y + h + 6]], C.w); s.forEach((q, i) => text(q, x + 6, y + 5 + i * 11, C.k, 0)); };
// new world made of blocks
const BLK = (() => { const a = []; for (let gy = 0; gy < 10; gy++) for (let gx = 0; gx < 12; gx++) { const x = 30 + gx * 10, y = 112 + gy * 10; if (Math.hypot(x + 5 - 90, (y + 5 - 158) * 1.1) < 54) a.push({ x, y, o: (9 - gy) * 12 + hash(gx, gy) * 26, b: FL(hash(FL(gx / 3), FL(gy / 3) + 7) * 6), top: gy === 0 }); } a.sort((p, q) => p.o - q.o); a.forEach((b, i) => b.i = i / a.length); return a; })();
function world(t, a, b, dmg) { for (const q of BLK) { const t0 = a + q.i * (b - a), u = seg(t, t0 - .28, t0); if (u <= 0) continue; if (dmg && Math.hypot(q.x - 128, q.y - 128) < 15) continue; const y = R(q.y - (1 - ei(u) * 1) * (u < 1 ? 150 * (1 - u) + 6 : 0)); const c = [[C.g3, C.g2, C.g4], [C.y1, C.o1, C.y2], [C.b2, C.b1, C.b3], [C.m3, C.m2, C.w], [C.g2, C.g1, C.g3], [C.p3, C.p2, C.r2]][q.b]; rect(q.x, y, 10, 10, C.k); rect(q.x, y, 9, 9, t - t0 < .07 && t > t0 ? C.w : c[0]); rect(q.x, y, 9, 2, c[2]); rect(q.x, y + 7, 9, 2, c[1]); if (hash(q.x, q.y) > .5) rect(q.x + 3, y + 4, 2, 2, c[1]); } }
function space(t, warm) { grad(0, H, warm ? [C.k, C.p0, C.k2, C.k] : [C.k, C.k2, C.n1, C.k2, C.k]); for (let i = 0; i < 9; i++) glow(hash(i, 21) * W, 40 + hash(i, 22) * 150, 34, i % 2 ? C.p1 : C.n1, .55); stars(t); }
const ruler = (t, dx = 0, dis = 0) => { blit(throne, 62, 53 + dx, { dis }); blit(doomS, 70, 60 + dx + (FL(t * 2) % 2), { map: WHITE, dis }); };
// ---------------------------------------------------------------- film
// Shots are written on their own clock; cues.shots maps film time onto it (keys [film t, shot t]).
const LIB = [
[0, t => { // boss fight in progress
  const c = t % 1.3, hit = [0, .75, 1.5, 2.3], fl = hit.some(h => t >= h && t < h + .1); castle(t, fl); hud(.45, .92 - .1 * hit.filter(h => t > h).length + 0, t);
  const hurt = hit.some(h => t >= h && t < h + .13), ax = 88 + R(Math.sin(t * 2) * 2); blit(doom(FL(t / .9) % 2 ? 1 : 2, 0, FL(t * 6) % 2), ax, 97, { solid: hurt && FL(t * 30) % 2 ? C.w : 0 });
  for (const h of hit) if (t >= h && t < h + .22) { const e = bolt(130, 0, 110, FL(t * 15)); boom(e, 112, t - h, 18, 12, [C.w, C.b4, C.b3, C.b2, C.b1]); }
  for (let i = 0; i < 4; i++) { const s = i * .8 + .1, a = (t - s) / .55; if (a > 0 && a < 1) { const x = 92 - a * 110, y = 150 + i % 2 * 18; glow(x, y, 13, C.g2, 1); ell(x, y, 5, 5, C.g4); ell(x, y, 3, 3, C.w); } }
  const j = Math.abs(Math.sin(t * Math.PI / .8)), y = 141 - R(j * 34); blit(thor({ legs: j > .2 ? 1 : 0, hR: j > .5 ? [38, 24] : [38, 38], hL: [9, 38] }), 14 + R(8 * Math.sin(t * 1.6)), y);
  if (t < 2.78) { const d = t < .8 ? 0 : t < 1.5 ? 0 : slam(t, 1.4); big('BOSS', 90, 53 + d, 3, GOLD); big('FIGHT!', 90, 79 + d, 3, GOLD); }
  if (t >= 2.8) { const d = slam(t, 2.82); if (d !== null) { for (const y of [70, 101]) for (let x = -20; x < W; x += 14) poly([[x + (t * 30 % 14), y + d], [x + 7 + (t * 30 % 14), y + d], [x + 2 + (t * 30 % 14), y + 6 + d], [x - 5 + (t * 30 % 14), y + 6 + d]], C.y1); rect(0, 76 + d, W, 25, C.r0); big('SPOILERS!', 90, 78 + d, 2, [C.k, C.w, C.y2, C.y1]); } }
  if (fl) shk = [2, 1]; }],
[3.9, t => { const u = eo(seg(t, 3.95, 4.7)); castle(t, t > 4.75 && t < 4.85); for (let y = 0; y < 200; y++) for (let x = 0; x < W; x++) if (bay(x, y) < .42 - .2 * u) px(x, y, C.k);
  glow(90, 130, 88, C.g1, u); glow(90, 125, 55, C.g2, u * .6); blit(doom(t > 4.75 ? 2 : 0, t > 4.75 && t < 5.1, FL(t * 5) % 2), 40, 101 + R((1 - u) * 60)); bricks(200, C.st0, C.st1, C.st2);
  if (t > 4.05) ctext('FINAL BOSS', 90, 36, FL(t * 6) % 2 ? C.r2 : C.w); const d = slam(t, 4.78); if (d !== null) { big('DOCTOR', 90, 43 + d, 3, GRN); big('DOOM', 90, 68 + d, 4, GRN); if (t < 5) shk = [0, 3 - 6 * (FL(t * 30) % 2)]; } }],
[6, t => { const spoke = t > 8.47; castle(t, 0); hud(eo(seg(t, 6.1, 6.7)), 1, t); const wk = t < 7.8, x = -34 + 52 * seg(t, 6, 7.8); blit(doom(0, 0, FL(t * 4) % 2), 88, 97); blit(thor({ legs: wk ? FL(t * 9) % 4 : 0, bob: FL(t * 4) % 2, hL: [10, 40], hR: [39, 36] }), x, 141);
  if (t < 7.3) { const d = slam(t, 6.35); if (d !== null) big('PLAYER 1', 90, 66 + d, 2, ICE); } if (spoke) bubble(['ARE YOU', 'TONY?'], 14, 95, 44); }],
[9.55, t => { const ey = t > 9.75; castle(t, 0); hud(1, 1, t); if (ey) glow(138, 122, 60, C.g2, .8); blit(doom(0, ey, FL(t * 14) % 2), 88 + (ey ? FL(t * 30) % 2 : 0), 97); blit(thor({ face: 1, hR: [40, 34], hL: [8, 34], bob: 1 }), 18 - R(8 * seg(t, 9.8, 10.1)), 141);
  const d = slam(t, 9.78); if (d !== null) { big('X', 90, 57 + d, 6, RED); if (t < 10) shk = [3 - 6 * (FL(t * 30) % 2), 0]; } if (t > 10.3) bubble(['...OH.'], 14, 106, 34); }],
[10.95, t => { grad(0, H, [C.k, C.p0, C.k2, C.p0, C.k]); bricks(206, C.st0, C.st1, C.st2); for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) { const i = r * 4 + c, dt = 11.75 + i * .14, x = 2 + c * 42 + (r % 2) * 5, y = 48 + r * 51; const dead = t > dt; if (t < 11 + i * .03) continue;
    blit(tony({ face: t > dt - .3 ? 1 : 0, bob: FL(t * 5 + i) % 2 }), x, y, { dis: seg(t, dt + .05, dt + .5), solid: dead && t < dt + .07 ? C.w : 0, map: dead ? { [C.b2]: C.m0, [C.w]: C.m1, [C.r1]: C.r0, [C.y1]: C.br2 } : null });
    if (dead && t < dt + .55) { line(x + 10, y + 18, x + 38, y + 46, 4, C.r1); line(x + 38, y + 18, x + 10, y + 46, 4, C.r1); } }
  const k = seg(t, 11.7, 13.5); rect(0, 28, W, 19, C.k); text('TONYS', 8, 34, C.r2); text('x' + String(R(9999 * k * k)).padStart(4, '0') + (k >= 1 ? '+' : ''), 104, 34, k >= 1 && FL(t * 8) % 2 ? C.y1 : C.w); 
  if (t > 12) { const u = seg(t, 12, 13.4); glow(90, 130, 80, C.g1, u * .55); blit(doom(2, 1, FL(t * 5) % 2), 40, 104, { dis: 1 - u }); bricks(206, C.st0, C.st1, C.st2); } }],
[13.85, t => { const h = 14.2, a = t - h; castle(t, a > 0 && a < .08); hud(1 - seg(t, h, h + .35), .16, t); blit(doom(1, 1, 0), 86, 97); if (a > -.25 && a < .42) { const x1 = a < 0 ? 92 - (a + .25) / .25 * 50 : -5; for (let i = 0; i < 3; i++) rect(x1, 146 - [6, 4, 2][i] + (FL(t * 30) % 2), 90 - x1, [13, 9, 4][i], [C.g2, C.g4, C.w][i]); }
  blit(thor({ face: 1, noAxe: true, hL: [5, 26], hR: [43, 26] }), 14 - R(6 * seg(t, h, h + .2)), 141, { solid: a > 0 && a < .12 ? C.w : 0, dis: seg(t, h + .15, h + .8) }); boom(36, 160, a, 26, 20, [C.w, C.g5, C.g4, C.g3, C.g2, C.g1]); if (a > .3) for (let i = 0; i < 26; i++) { const p = a - .3; px(24 + hash(i, 1) * 28, 178 - hash(i, 2) * 40 - p * 34 * (.5 + hash(i, 3)), i % 2 ? C.y1 : C.b3); }
  if (a > 0 && a < .3) shk = [4 - 8 * (FL(t * 30) % 2), 2]; const d = slam(t, 14.55); if (d !== null) { for (let y = 52; y < 110; y++) for (let x = 0; x < W; x++) if (bay(x, y) < .6) px(x, y, C.k); big('GAME', 90, 53 + d, 3, RED); big('OVER', 90, 79 + d, 3, RED); } }],
[15.65, t => { space(t); const hp = seg(t, 15.7, 16.5), pull = 1; for (let i = 0; i < 12; i++) { const an = i / 12 * 6.283 + t * .5, r = 74 + (i % 2) * 8; planet(i, 90 + Math.cos(an) * r, 112 + Math.sin(an) * r * .72, 7 + i % 3 * 2); }
  glow(90, 84, 60 + 5 * Math.sin(t * 8), C.o1, .5 * hp); for (let i = 0; i < 12; i++) { const an = i * .5236 + t * 1.2; line(90 + Math.cos(an) * 26, 80 + Math.sin(an) * 26, 90 + Math.cos(an) * (34 + 4 * (FL(t * 8 + i) % 2)), 80 + Math.sin(an) * (34 + 4 * (FL(t * 8 + i) % 2)), 2, C.y1); }
  blit(doom(2, t > 17, FL(t * 5) % 2), 40, 112); heart(90, 80 - R(34 * (1 - eo(hp))), 1.25 + .15 * Math.max(0, Math.sin(t * 9))); if (t > 16.1 && t < 18) ctext('ITEM GET!', 90, 34, FL(t * 6) % 2 ? C.y1 : C.w); }],
[18.1, t => { space(t); const ok = 19.35, a = t - ok; for (let i = 0; i < 12; i++) { const an = i / 12 * 6.283 + t * .5, r = 74 + (i % 2) * 8, x = 90 + Math.cos(an) * r, y = 112 + Math.sin(an) * r * .72, pt = ok + .08 + i * .055; if (t < pt) planet(i, x, y, 7 + i % 3 * 2); else boom(x, y, t - pt, 12, 9); }
  const o = eo(seg(t, 18.1, 18.3)); if (a < .35) { const h = R(74 * o); box(18, 112 - h / 2, 144, h); if (o >= 1) { ctext('DELETE', 90, 84, C.w); ctext('ALL WORLDS?', 90, 97, C.r2); const yes = t > 18.9; text('YES', 50, 122, yes ? (a > 0 && FL(t * 20) % 2 ? C.w : C.y1) : C.m2); text('NO', 110, 122, yes ? C.m2 : C.y1); const cx = yes ? 38 : 98; poly([[cx, 121], [cx + 7, 125], [cx, 129]], C.w); } }
  if (a > 0 && a < .7) shk = [2 - 4 * (FL(t * 30) % 2), FL(t * 15) % 2 * 2]; if (a > .72) { const u = seg(a, .72, 1.05); for (let i = 0; i < W * H; i++) if (u > bay(i % W, FL(i / W))) FB.d[i] = C.k; if (a > .8) { ctext('WORLDS LEFT', 90, 88, C.m2, 0); big('0', 90, 102, 5, RED); } } else if (a > .6) white = seg(a, .6, .68) * .9; }],
[20.45, t => { space(t, 1); world(t, 20.75, 22.45); const n = BLK.filter(q => t > 20.75 + q.i * 1.7).length; if (t < 22.6) { text('NEW WORLD', 12, 34, C.g4); text(String(R(n / BLK.length * 100)).padStart(3) + '%', 132, 34, C.w); bar(12, 46, 156, n / BLK.length, C.g3, C.g5); }
  const th = 23.42, u = seg(t, 22.85, th); if (u > 0) { ruler(t, u < 1 ? -R(120 * (1 - u * u)) : 0); if (t > th) { boom(90, 114, t - th, 24, 16, [C.w, C.wh2, C.m3, C.m2, C.m1]); if (t < th + .25) shk = [0, 4 - 8 * (FL(t * 30) % 2)]; if (t > th + .3) for (let i = 0; i < 6; i++) { const q = FL(t * 6 + i * 2) % 6; if (q < 2) { const x = 44 + hash(i, 3) * 92, y = 52 + hash(i, 4) * 50; line(x - 3, y, x + 3, y, 1, C.y2); line(x, y - 3, x, y + 3, 1, C.w); } } } } }],
[24.5, t => { space(t, 1); world(t, 0, 1); ruler(t); const ghost = t > 26; if (!ghost) { for (let y = 0; y < 214; y++) for (let x = 0; x < W; x++) if (bay(x, y) < .5) px(x, y, C.k); const d = slam(t, 24.7); if (d !== null) { big('YOU', 90, 66 + d, 5, RED); big('LOSE', 90, 112 + d, 5, RED); } }
  else { const u = seg(t, 26.1, 27.3), x = 14 + u * 18, y = 36 + u * 8, r = 2 + R(5 * Math.abs(Math.sin(t * 7))); glow(x, y, 16, C.b2, .8); line(x - r * 2, y, x + r * 2, y, 1, C.b4); line(x, y - r * 2, x, y + r * 2, 1, C.b4); rect(x - 1, y - 1, 3, 3, C.w); if (t > 26.4) { text('?', 100, 44, FL(t * 8) % 2 ? C.y1 : C.w); } } }],
[27.2, t => { const hit = 28.35, a = t - hit, u = seg(t, 27.2, hit); space(t, 1); world(t, 0, 1, a > 0); ruler(t); if (a > -.7) text('!', 100, 46, C.r2);
  if (a < 0) { const x = -46 + 158 * u, y = 14 + 100 * u * u; for (let i = 1; i < 16; i++) { const v = Math.max(0, u - i * .022), q = Math.max(1, 8 - i * .5); ell(-24 + 158 * v + 5 + (hash(i, FL(t * 20)) - .5) * 5, 26 + 100 * v * v, q, q, i < 4 ? C.y2 : i < 8 ? C.o1 : i < 12 ? C.r1 : C.p2); } blit(ship, x, y); if (t > 27.35) bubble(['HELP!'], clamp(x + 8, 6, 118), Math.max(26, y - 34), clamp(x + 24, 18, 140)); }
  else { boom(134, 130, a, 44, 34); boom(120, 124, a - .12, 26, 16); if (a < .5) shk = [R(5 * (1 - a * 2)) * (FL(t * 30) % 2 ? 1 : -1), R(4 * (1 - a * 2)) * (FL(t * 15) % 2 ? 1 : -1)]; if (a < .07) white = .85; const d = slam(t, hit + .08); if (d !== null) big('CRASH!', 90, 160 + d, 3, GOLD); } }],
[29.3, t => { grad(0, 200, [C.k2, C.n1, C.p2, C.p3, C.o1]); stars(t, 30, 80); poly([[0, 200], [0, 150], [30, 134], [64, 158], [104, 128], [150, 156], [180, 138], [180, 200]], C.p1); rect(120, 60, 20, 90, C.wh1); poly([[116, 62], [130, 44], [144, 62]], C.wh2); blit(throne, 102, 8, { map: { [C.wh2]: C.p2, [C.wh1]: C.p1, [C.g1]: C.p0, [C.y1]: C.p3, [C.o1]: C.p3, [C.g4]: C.g4 } }); rect(0, 197, W, 3, C.g4); bricks(200, C.g0, C.g1, C.g2);
  const up = eo(seg(t, 30.1, 30.8)); for (let i = 0; i < 14; i++) { const p = (t * .5 + i / 14) % 1; ell(126 + Math.sin(i * 3 + t) * 8 + p * 14, 172 - p * 100, 4 + p * 9, 4 + p * 8, p < .15 ? C.o1 : p < .5 ? C.m1 : C.m0); }
  const S = memo('ship2', () => { const s = mk(ship.w * 2, ship.h * 2); for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) s.d[y * s.w + x] = ship.d[(y >> 1) * ship.w + (x >> 1)]; return s; }); ell(120, 201, 52, 7, C.g0); blit(S, 78, 155, { flip: true });
  if (up > 0) { glow(58, 168, 52 * up, C.b2, .6); glow(58, 168, 34 * up, C.b3, .5); const x = 78 - 44 * up; blit(tony({ legs: up < 1 ? FL(t * 10) % 4 : 0, bob: FL(t * 4) % 2, hR: t > 31 ? [42, 22] : [38, 40] }), x, 141, { solid: t < 30.35 ? C.k : 0 }); if (t > 30.4) { const r = 6 + 3 * Math.sin(t * 12); glow(x + 24, 176, r + 6, C.b4, .5); } }
  if (t > 29.5) rect(0, 29, W, 17, C.k); if (t > 29.5) ctext('NEW PLAYER JOINED', 90, 34, FL(t * 6) % 2 ? C.g4 : C.w); const d = slam(t, 31.05); if (d !== null) { big('TONY', 90, 50 + d, 4, GOLD); big('STARK', 90, 86 + d, 4, RED); if (t < 31.3) shk = [0, 2 - 4 * (FL(t * 30) % 2)]; } }],
[32.15, t => { grad(0, 90, [C.p1, C.p3, C.o1]); for (let r = 0; r < 5; r++) for (let i = 0; i < 17; i++) { const x = i * 11 - 4 + (r % 2) * 5, y = 60 + r * 13 - (hash(i + r * 20, FL(t * 7)) > .55 ? 3 : 0); rect(x, y + 6, 10, 14, [C.r0, C.n2, C.br2, C.p2, C.g1][FL(hash(i, r) * 5)]); ell(x + 5, y + 4, 4, 4, [C.sk, C.sk2, C.br3, C.r1][FL(hash(r, i) * 4)]); px(x + 3, y + 3, C.k); px(x + 6, y + 3, C.k); if (hash(i, r + 30) > .6) { line(x, y + 7, x - 2, y - 3, 2, C.sk2); } }
  rect(0, 126, W, 34, C.br1); for (let x = 0; x < W; x += 18) for (let r = 0; r < 4; r++) { rect(x + (r % 2) * 9, 127 + r * 8, 17, 7, C.br2); rect(x + (r % 2) * 9, 127 + r * 8, 17, 1, C.br3); } for (const x of [30, 138]) { rect(x, 136, 16, 24, C.k); for (let i = x + 2; i < x + 16; i += 4) rect(i, 136, 1, 24, C.m1); } for (const x of [10, 86, 166]) { rect(x, 134, 3, 12, C.br0); glow(x + 1, 130, 14, C.o1, .7); ell(x + 1, 130 + FL(t * 9 + x) % 2, 3, 5, C.y1); }
  for (let y = 160; y < H; y++) for (let x = 0; x < W; x++) px(x, y, (y - 250) / 60 > bay(x, y) ? C.k : (y - 160) / 90 > bay(x, y) ? C.br3 : hash(x >> 1, y) > .93 ? C.br3 : C.br4);
  ell(90, 199, 30, 5, C.br2); const s = FL(t * 5) % 2, up = t > 33.4; blit(steve({ bob: s, hL: [9, 38], hR: up ? [40, 20] : [39, 36] }), 66, 141); blit(shield, 58, 166 + s); if (up) glow(112, 142, 8 + 4 * Math.sin(t * 14), C.w, .8);
  const f = FL(t * 5); for (const [x, y, k] of [[8, 84, 0], [98, 70, 1], [40, 106, 1]]) if (t > 33.35 && (f + k * 2) % 4 < 3) { rect(x - 3, y - 2, 57, 12, C.k); text('NOMAD!', x, y, C.y1); } const d = slam(t, 32.45); if (d !== null) big('STEVE', 90, 32 + d, 4, ICE); }],
[35.35, t => { space(t); stars(t + 1, 50); for (let i = 0; i < 9; i++) { const y = ((i * 26 + t * 20) % 234) - 10; line(0, y, W, y, 1, C.n1); } const d = slam(t, 35.95) ?? -200; big('CONTINUE?', 90, 74 + d, 2, GOLD); const n = 9 - FL((t - 35.45) / .19); if (t > 35.45) big(String(clamp(n, 0, 9)), 90, 104, 7, n % 2 ? RED : GOLD); }],
[36.98, t => { const vote = t > 38.9; grad(0, H, [C.k, C.k2, C.n1, C.k2, C.k]); for (let y = 0; y < 214; y += 1) for (let x = 0; x < W; x++) if (FL((x + y + t * 24) / 12) % 2 && bay(x, y) < .5) px(x, y, x < 90 ? C.n1 : C.p1);
  const ts = 38.08, sel = t < ts ? FL(t * 6) % 2 : t < ts + .5 ? 0 : t < ts + 1.05 ? 1 : FL(t * 2.2) % 2, o = eo(seg(t, 36.98, 37.25)); big('PICK YOUR', 90, 24, 2, GOLD); big('FIGHTER', 90, 42, 2, GOLD);
  [[8, C.n2, C.b1, 'STEVE'], [94, C.r0, C.r1, 'TONY']].forEach(([x, a, b, n], i) => { const on = sel === i, X = x + (i ? 1 : -1) * R(100 * (1 - o)); rect(X - 2, 74, 82, 108, C.k); rect(X, 76, 78, 104, on ? (FL(t * 12) % 2 ? C.w : C.y1) : C.m1); rect(X + 3, 79, 72, 98, a); for (let y = 79; y < 177; y++) for (let k = X + 3; k < X + 75; k++) if ((y - 79) / 98 > bay(k, y)) px(k, y, b); glow(X + 39, 128, 40, i ? C.o1 : C.b3, on ? .8 : .3);
    const j = on ? R(5 * Math.abs(Math.sin(t * 9))) : 0; ell(X + 39, 159, 18, 3, C.k2); blit((i ? tony : steve)({ hR: on ? [40, 20] : [38, 38], hL: [9, 38], bob: FL(t * 4) % 2 }), X + 15, 101 - j); if (!i) blit(shield, X + 7, 126 - j); rect(X + 3, 164, 72, 13, C.k); ctext(n, X + 39, 167, on ? C.y1 : C.w); if (on) poly([[X + 33, 66 + FL(t * 6) % 2 * 2], [X + 45, 66 + FL(t * 6) % 2 * 2], [X + 39, 72 + FL(t * 6) % 2 * 2]], C.y1); });
  ell(90, 128, 13, 13, C.k); ell(90, 128, 11, 11, C.r1); ctext('VS', 91, 125, C.w); if (vote) { rect(6, 187, 168, 22, C.k); rect(8, 189, 164, 18, FL(t * 4) % 2 ? C.g2 : C.g1); ctext('COMMENT YOUR PICK', 90, 194, C.w); } }],
];
const old = i => LIB[i][1], cx_ = (r, n, i, t, w = .5) => [90 + Math.cos(i / n * 6.283 + t * w) * r, 112 + Math.sin(i / n * 6.283 + t * w) * r * .72];
const tree = (t, dead) => { const c1 = dead ? C.st1 : C.g2, c2 = dead ? C.st2 : C.g4, tr = dead ? C.st0 : C.br2; for (let i = 0; i < 12; i++) { const an = -2.9 + i * .245, l = 62 + hash(i, 2) * 26, x = 58 + Math.cos(an) * l, y = 138 + Math.sin(an) * l; line(58, 138, x, y, i % 3 ? 2 : 4, tr); if (!dead) glow(x, y, 13, c1, .9); for (let k = 0; k < 9; k++) rect(x + (hash(i, k) - .5) * 22, y + (hash(k, i + 9) - .5) * 20 + (dead ? 0 : Math.sin(t * 3 + k) * 1.5), 3, 3, k % 2 ? c1 : c2); } poly([[46, 202], [51, 130], [66, 130], [72, 202]], tr); line(50, 200, 34, 206, 4, tr); line(68, 200, 84, 206, 4, tr); };
const thorAt = (t, x, y, o = {}) => { for (let i = 0; i < 5; i++) glow(x + 24, y + 30, 44 - i * 6 + 3 * Math.sin(t * 9 + i), i < 2 ? C.o1 : C.y1, .35); blit(thor(o), x, y); };
const NEW = {
loki: t => { const kill = .5, a = t - kill; space(t); tree(t, a > .12); bricks(202, C.st0, C.st1, C.st2); if (a < 0) glow(58, 172, 30, C.g3, .6); blit(loki({ bob: FL(t * 4) % 2, face: t > .25 ? 1 : 0 }), 34, 143, { dis: seg(a, .05, .8), solid: a > 0 && a < .1 ? C.w : 0 });
  blit(doom(t > .3 ? 1 : 0, t > .3, FL(t * 6) % 2), 84, 99 + R(40 * (1 - eo(seg(t, 0, .25))))); bricks(202, C.st0, C.st1, C.st2); boom(58, 178, a, 22, 16, [C.w, C.g5, C.g4, C.g3, C.g1]); if (a > .1) { heart(60 + 14 * eo(seg(a, .1, .9)), 160 - 26 * eo(seg(a, .1, .9)), .9); } if (a > 0 && a < .2) shk = [3 - 6 * (FL(t * 30) % 2), 0]; const d = slam(t, kill + .05); if (d !== null) big('LOKI K.O.', 90, 36 + d, 2, RED); },
two: t => { space(t); const n = 14; let left = n; for (let i = 0; i < n; i++) { const pt = i < 2 ? 1e9 : .15 + (i - 2) * .075, [x, y] = cx_(74 + (i % 2) * 8, n, i, t + 2), u = eo(seg(t, 1.05, 1.5)); if (t < pt) planet(i < 2 ? i : i + 1, i < 2 ? x + ([50, 130][i] - x) * u : x, i < 2 ? y + (128 - y) * u : y, i < 2 ? 8 + 18 * u : 8 + i % 3 * 2); else { left--; boom(x, y, t - pt, 13, 9); } }
  rect(0, 29, W, 17, C.k); text('WORLDS LEFT', 10, 34, C.b4); text(String(left).padStart(2), 150, 34, left < 3 && FL(t * 8) % 2 ? C.y1 : C.r2); if (t > 1.05) { const d = slam(t, 1.1); if (d !== null) big('2', 90, 52 + d, 5, RED); } },
odin: (t, d_) => { const up = .75, hits = [1.45, 1.85, 2.25, 2.65].filter(h => h < d_ - .1), fl = hits.some(h => t >= h && t < h + .08); castle(t, fl); const n = hits.filter(h => t > h).length; hud(eo(seg(t, 0, .3)), 1 - .21 * n, t); const hurt = hits.some(h => t >= h && t < h + .13); blit(doom(n % 2 ? 0 : 1, 0, FL(t * 8) % 2), 88 + n, 97, { solid: hurt && FL(t * 30) % 2 ? C.w : 0 });
  if (t > .15 && t < 1.35) { const w = 22 * (t < up ? seg(t, .15, up) : 1 - seg(t, 1.05, 1.35)); rect(38 - w, 0, w * 2, 201, C.o1); rect(38 - w * .7, 0, w * 1.4, 201, C.y1); rect(38 - w * .35, 0, w * .7, 201, C.w); } const j = n && t < hits[hits.length - 1] + .3 ? Math.abs(Math.sin((t - hits[0]) * 7.85)) : 0; t > .5 ? thorAt(t, 14 + n * 4, 141 - R(j * 26), { hR: j > .4 || (t > .4 && t < 1.3) ? [38, 20] : [38, 38], hL: [9, 38] }) : blit(thor({ hR: [38, 38] }), 14, 141);
  for (const h of hits) if (t >= h && t < h + .22) { const e = bolt(135, 0, 112, FL(t * 15), C.y2); boom(e, 114, t - h, 18, 12, [C.w, C.y2, C.y1, C.o1]); } if (t < 1.4) { const d = slam(t, .7); if (d !== null) { big('ODIN', 90, 56 + d, 3, GOLD); big('FORCE!', 90, 82 + d, 3, GOLD); } } if (fl) shk = [2, 1]; },
mask: (t, d_) => { const rip = .8, a = t - rip; if (a < 0) { castle(t, 0); hud(1, .16, t); const u = eo(seg(t, .15, rip)); blit(doom(0, 0, FL(t * 12) % 2), 88, 97); thorAt(t, 14 + 48 * u, 141 - 44 * Math.sin(u * 1.75), { hR: [43, 24], hL: [9, 34] }); return; }
  BARE = a > .02; const rv = a - Math.max(.55, T.face - T.rips - rip); grad(0, H, [C.k, C.g0, C.p0, C.k]); if (rv > 0) for (let i = 0; i < 16; i++) { const an = i * .3927 + t * .3; poly([[90, 130], [90 + Math.cos(an) * 260, 130 + Math.sin(an) * 260], [90 + Math.cos(an + .18) * 260, 130 + Math.sin(an + .18) * 260]], (x, y) => bay(x, y) < .55 ? C.g1 : C.k2); } glow(90, 132, 90, C.g1, .8);
  poly([[90, 54], [124, 68], [148, 104], [148, 150], [176, 216], [4, 216], [32, 150], [32, 104], [56, 68]], (x, y) => x > 128 ? C.g1 : x < 48 || y < 72 ? C.g3 : C.g2); ell(90, 128, 45, 54, C.g0); if (rv > 0) tonyFace(90, 126, 3, t % 1.6 > 1.2 ? 2 : 0); else { ell(90, 129, 39, 48, C.k); rect(66, 117, 16, 8, FL(t * 10) % 2 ? C.g4 : C.g5); rect(98, 117, 16, 8, FL(t * 10) % 2 ? C.g4 : C.g5); }
  poly([[40, 216], [66, 186], [114, 186], [140, 216]], C.m2); rect(66, 186, 48, 3, C.m3); if (rv < .8) { const q = Math.max(0, a), mx = 90 + 70 * q * 1.1, my = 122 - 150 * q + 190 * q * q, s = 3; ell(mx, my, 13 * s, 16 * s, (x) => x > mx + 18 ? C.m1 : x < mx - 20 ? C.m4 : C.m3); rect(mx - 27, my - 12, 21, 12, C.k); rect(mx + 6, my - 12, 21, 12, C.k); rect(mx - 3, my - 4, 6, 20, C.m2); rect(mx - 21, my + 22, 42, 14, C.k); for (let x = -18; x < 21; x += 9) rect(mx + x, my + 22, 3, 14, C.m2); }
  if (a < .07) white = .7; if (rv > 0 && rv < .07) white = .8; if (rv > 0 && rv < .3) shk = [2 - 4 * (FL(t * 30) % 2), 0]; if (rv > .05) { const d = slam(rv, .06); big("TONY'S", 90, 25 + d, 2, GOLD); big('FACE?!', 90, 43 + d, 2, RED); } },
ask: t => { BARE = true; castle(t, 0); hud(1, .16, t); blit(doom(0, 0, FL(t * 4) % 2), 88, 97); blit(thor({ face: 1, hR: [40, 38], bob: FL(t * 3) % 2 }), 18, 141); if (t > .05) bubble(['TONY?', ...(t > T.isthat - T.tonyq ? ['IS THAT', 'YOU?'] : [])], 12, t > T.isthat - T.tonyq ? 84 : 106, 42); },
freeze: t => { BARE = true; castle(t, 0); hud(1, .16, t); blit(doom(t > .45 ? 1 : 0, t > .45, 0), 86, 97); blit(thor({ face: 1, noAxe: true, hR: [40, 38] }), 14, 141, { map: t > .1 ? { [C.sk]: C.b4, [C.sk2]: C.b3, [C.r1]: C.b2, [C.r0]: C.b1, [C.y1]: C.b4, [C.o1]: C.b3 } : null }); if (t > .15) ctext('. . .', 38, 126, C.w); if (t > .45) { const r = 14 * seg(t, .45, 1); glow(88, 147, r + 8, C.g3, 1); ell(88, 147, r * .5, r * .5, C.g5); } },
son: t => { space(t, 1); bricks(202, C.st0, C.st1, C.st2); const g = T.sonword - T.son, u = eo(seg(t, g + .1, g + .95)); glow(130, 86, 44, C.o1, .5); blit(doom(2, t > g, FL(t * 5) % 2), 80, 99); heart(130, 82 - 3 * Math.sin(t * 5), 1.1 + .3 * u); blit(steve({ face: 1, bob: 1, hR: [44, 30], hL: [6, 30] }), -4 + R(Math.sin(t * 25)), 143); for (let x = 2; x < 48; x += 9) rect(x, 126, 3, 76, C.m1); rect(0, 126, 50, 4, C.m2); rect(0, 198, 50, 4, C.m2);
  blit(james, 54, 165 - R(6 * u), { dis: seg(t, g + .15, g + .95) }); if (t > g) for (let i = 0; i < 26; i++) { const p = clamp(seg(t, g + .1, g + 1) * 1.6 - i * .024), x = 68 + hash(i, 1) * 10, y = 170 + hash(i, 2) * 26; if (p > 0 && p < 1) rect(x + (130 - x) * ei(p) + Math.sin(p * 6 + i) * 5, y + (84 - y) * p, 2, 2, i % 2 ? C.b4 : C.w); } const d = slam(t, g); if (d !== null) big('SACRIFICE', 90, 32 + d, 2, RED); },
crash: (t, d_) => { space(t); const h = Math.max(.7, d_ - .75), u = ei(seg(t, 0, h)), a = t - h; if (a < 0) { for (let i = 0; i < 14; i++) line(0, 40 + i * 12, 20 + hash(i, FL(t * 20)) * 30, 40 + i * 12, 1, C.b1), line(180, 45 + i * 12, 160 - hash(i, FL(t * 20) + 3) * 30, 45 + i * 12, 1, C.r1); planet(0, 34 + 30 * u, 122, 30); planet(1, 146 - 30 * u, 122, 30); glow(90, 122, 6 + 30 * u, C.w, u); ctext('LAST 2 WORLDS', 90, 36, FL(t * 6) % 2 ? C.r2 : C.w); shk = [R(2 * u) * (FL(t * 30) % 2 ? 1 : -1), 0]; } else { boom(90, 122, a, 70, 60); boom(60, 110, a - .1, 30, 16); boom(124, 134, a - .16, 30, 16); if (a < .1) white = .95; if (a < .5) shk = [4 - 8 * (FL(t * 30) % 2), 3 - 6 * (FL(t * 15) % 2)]; } },
memory: (t, d_) => { grad(0, H, [C.k, C.g0, C.k2, C.g0, C.k]); bricks(202, C.st0, C.st1, C.st2); const u = seg(t, .15, d_ - .55), dn = u >= 1; for (let i = 0; i < 4; i++) { const x = -3 + i * 45; blit(four(i, { bob: FL(t * 4 + i) % 2, face: dn ? 0 : 1 }), x, 143); if (u > i * .2) { const y = 160 + FL(t * 4 + i) % 2; glow(x + 24, y, 16, C.g3, .4); if (dn) { rect(x + 18, y, 5, 3, C.g5); rect(x + 27, y, 5, 3, C.g5); } } if (!dn) for (let k = 0; k < 5; k++) { const p = (t * 1.1 + k / 5 + i * .13) % 1; rect(x + 12 + hash(i, k) * 24, 140 - p * 34, 4, 3, k % 2 ? C.b3 : C.w); } }
  box(16, 54, 148, 44); ctext(dn ? 'NEW MEMORIES' : 'ERASING', 90, 62, dn ? C.g4 : C.w); if (dn) ctext('SAVED!', 90, 76, C.g4); else { ctext('MEMORIES', 90, 72, C.r2); bar(24, 84, 132, u, C.g3, C.g5); } },
};
const SHOTS = cues.shots.map(([t0, k, keys]) => ({ t0, k, keys }));
const CUT = SHOTS.map(s => s.t0);
const remap = (t, K) => { let i = 0; while (i + 2 < K.length && t >= K[i + 1][0]) i++; const [a, b] = [K[i], K[i + 1]]; return b[1] === a[1] ? a[1] : a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]); };

function draw(t) { G = FB; shk = [0, 0]; white = 0; BARE = false; let i = 0; while (i + 1 < SHOTS.length && t >= CUT[i + 1]) i++; const S = SHOTS[i], end = CUT[i + 1] ?? DUR;
  if (typeof S.k === 'number') { BARE = S.k === 5; old(S.k)(remap(t, S.keys)); if (S.k === 8 && t < T.memories) { const d = slam(t, T.bw); if (d !== null) big('BATTLEWORLD', 90, 31 + d, 2, GRN); } if (S.k === 8 && t > T.rules) { const d = slam(t, T.god); if (d !== null) big('GOD EMPEROR', 90, 31 + d, 2, GOLD); } } else NEW[S.k](t - S.t0, end - S.t0);
  const c = CUT[i]; if (i && t - c < .13) { const u = (t - c) / .13; for (let y = 0; y < 214; y += 1) for (let x = 0; x < W; x++) if (((x >> 3) * 8 / W) * .6 + bay(x >> 3, y >> 3) * .4 > u) px(x, y, C.k); }   // mosaic wipe
  dialog(t); }
// ---------------------------------------------------------------- CRT
const cv = document.getElementById('c'), gl = cv.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false, alpha: false });
const fs = `#version 300 es
precision highp float; uniform sampler2D T; uniform vec2 S; uniform float Wh; out vec4 o; const vec2 N=vec2(180.,320.);
void main(){ vec2 uv=gl_FragCoord.xy/vec2(1080.,1920.); uv.y=1.-uv.y; vec2 c=uv*2.-1.; vec2 u=c*(1.+.012*dot(c,c))/(1.012)*.5+.5; u=clamp(u+S/N,0.,1.);
 vec2 t=u*N, f=floor(t), s=t-f-.5; float r=.5-.5/6.; vec2 q=(s-clamp(s,-r,r))*6.+.5; vec3 k=texture(T,(f+q)/N).rgb;
 float l=dot(k,vec3(.3,.59,.11)); float bw=mix(.32,.47,l); float sc=mix(.74,1.,smoothstep(bw+.13,bw-.05,abs(fract(t.y)-.5)));
 vec3 g=vec3(0.); for(int i=0;i<6;i++){ float a=float(i)*1.0472; vec2 d=vec2(cos(a),sin(a)); g+=texture(T,u+d/N*1.7).rgb+texture(T,u+d/N*3.6).rgb*.6; } g/=9.6;
 k=k*sc*1.08+max(g-.3,0.)*.5; k*=1.-.2*pow(length(c)/1.4142,3.); o=vec4(mix(k,vec3(1.),Wh),1.); }`;
const sh = (y, s) => { const q = gl.createShader(y); gl.shaderSource(q, s); gl.compileShader(q); if (!gl.getShaderParameter(q, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(q)); return q; };
const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, '#version 300 es\nin vec2 p;void main(){gl_Position=vec4(p,0.,1.);}')); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(pr); gl.useProgram(pr);
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const lo = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(lo); gl.vertexAttribPointer(lo, 2, gl.FLOAT, false, 0, 0);
gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
const RGBA = new Uint8Array(W * H * 4), uS = gl.getUniformLocation(pr, 'S'), uW = gl.getUniformLocation(pr, 'Wh');
window.DEMO = { width: 1080, height: 1920, fps: FPS, duration: DUR };
window.renderAt = async t => { draw(R(t * FPS) / FPS + 1e-6); for (let i = 0; i < W * H; i++) { const p = PAL[FB.d[i]]; RGBA[i * 4] = p[0]; RGBA[i * 4 + 1] = p[1]; RGBA[i * 4 + 2] = p[2]; RGBA[i * 4 + 3] = 255; }
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, RGBA); gl.uniform2f(uS, shk[0], shk[1]); gl.uniform1f(uW, white); gl.viewport(0, 0, 1080, 1920); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish(); };
