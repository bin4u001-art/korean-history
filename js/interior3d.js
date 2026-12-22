// 걸어 보기에서 들어가는 내부(로비, 조선관 통로, 탑 1층)와 현판, 그리고 벽 충돌·바닥 높이·장소 이름을 맡습니다.
// 로비의 가구 배치와 색, 탑 안 기둥 간격은 추정입니다. 탑 1층의 안기둥과 가운데 심주는 황룡사 터의 사방 7칸 기둥 자리를 본떴습니다.
import * as T from './vendor/three-lite.js';
import { Mason, C, tint, jitter, polar, turn, bay, column, doorway, wingPlan, wingSize, Y0 } from './building3d.js';

export const OPEN = { museum: true, lobby: { out: 1, in: 0 }, joseon: { out: 0, in: 0 } }; // 문을 열어 둔 곳
const F = Y0 + 2.4, TF = Y0 + 9; // 고리 건물 바닥, 탑 바닥
const TW = 42, TBEAM = 31.6;     // 탑 1층 반너비, 창방 높이
const K = Object.fromEntries(Object.entries({
  plaster: 0xf4eee0, brick: 0xaaa69b, brick2: 0x9b978d, floorWood: 0x9a7455, panel: 0x7f9a8c, panelDark: 0x5c7a6d, flower: 0xc98f6a,
  red: 0xb2503f, blue: 0x3f6a80, glow: 0xfff0c4, ink: 0x6f7d7a, inkLight: 0xaab4ae, cushion: 0x6d8a86,
}).map(([k, v]) => [k, new T.Color(v)]));

// 등불 가까이는 밝고 따뜻하게, 먼 곳은 어둡게 꼭짓점 색에 미리 칠해 둠(실시간 조명보다 가벼움)
function warm(M, lamps, base = .7, reach = 26) {
  for (let i = 0; i < M.p.length / 3; i++) {
    let s = 0;
    for (const [x, y, z] of lamps) s += 1 / (1 + ((M.p[i * 3] - x) ** 2 + (M.p[i * 3 + 1] - y) ** 2 + (M.p[i * 3 + 2] - z) ** 2) / reach ** 2);
    s = Math.min(.62, s * .5);
    const c = M.c; // 색은 정점마다 r, g, b 차례
    c[i * 3] *= base + s * 1.08; c[i * 3 + 1] *= base + s * .95; c[i * 3 + 2] *= base + s * .76;
  }
}

// 청사초롱: 붉은 위와 푸른 아래, 천장에서 내려온 줄
function lantern(M, [x, y, z], ceil, s = 1) {
  M.cyl(x, y + 1.6 * s, z, .08, .08, ceil - y - 1.6 * s, C.woodDark, 4);
  M.cyl(x, y + 1.3 * s, z, .5 * s, .9 * s, .35 * s, C.woodDark, 8);
  M.cyl(x, y, z, .85 * s, 1 * s, 1.3 * s, K.red, 8);
  M.cyl(x, y - .45 * s, z, 1 * s, 1 * s, .45 * s, K.glow, 8);
  M.cyl(x, y - 1.4 * s, z, 1 * s, .85 * s, .95 * s, K.blue, 8);
  M.cyl(x, y - 1.7 * s, z, .85 * s, .5 * s, .3 * s, C.woodDark, 8);
}

// 우물천장 한 칸: 네 점 안에 청판과 꽃 자리
function coffer(M, a, b, c, d) {
  M.quad(a, b, c, d, K.panelDark);
  const o = [0, 1, 2].map(i => (a[i] + b[i] + c[i] + d[i]) / 4);
  const inset = (p, k, dy) => [o[0] + (p[0] - o[0]) * k, p[1] - dy, o[2] + (p[2] - o[2]) * k];
  M.quad(...[a, b, c, d].map(p => inset(p, .74, .1)), K.panel);
  const m = [[a, b], [b, c], [c, d], [d, a]].map(([p, q]) => inset([(p[0] + q[0]) / 2, p[1], (p[2] + q[2]) / 2], .5, .2));
  M.quad(...m, K.flower);
}

// 안쪽에서 본 벽 한 칸
function innerBay(M, A, B, y0, y1, tone, kind) {
  const l = Math.hypot(B[0] - A[0], B[2] - A[2]), n = [-(A[2] - B[2]) / l * .4, 0, (A[0] - B[0]) / l * .4];
  bay(M, [B[0] + n[0], 0, B[2] + n[2]], [A[0] + n[0], 0, A[2] + n[2]], y0, y1, tone, kind);
}

const step = (M, z, w, d) => M.box(0, Y0, z, w, 1.2, d, C.stoneLight);

function lobby(plan, walls) {
  const M = new Mason(), { ri, ro, s, e, top, y, sides } = plan, ceil = top - 2;
  for (let r = ri, i = 0; r < ro - 1; r += 8, i++) { // 전돌 바닥
    const n = Math.round((e - s) * Math.PI / 180 * r / 8), q = Math.min(ro, r + 8);
    for (let j = 0; j < n; j++) {
      const a = s + (e - s) * j / n, b = s + (e - s) * (j + 1) / n;
      M.quad(polar(r, F + .06, a), polar(q, F + .06, a), polar(q, F + .06, b), polar(r, F + .06, b), jitter((i + j) % 2 ? K.brick : K.brick2, .05));
    }
  }
  const nr = 9, na = 9;
  for (let i = 0; i < nr; i++) for (let j = 0; j < na; j++) {
    const r1 = ri + (ro - ri) * i / nr, r2 = ri + (ro - ri) * (i + 1) / nr, a = s + (e - s) * j / na, b = s + (e - s) * (j + 1) / na;
    coffer(M, polar(r1, ceil, a), polar(r1, ceil, b), polar(r2, ceil, b), polar(r2, ceil, a));
    M.beam(polar(r1, ceil - .5, a), polar(r1, ceil - .5, b), 1.2, 1.4, C.wood);
    M.beam(polar(r1, ceil - .5, a), polar(r2, ceil - .5, a), 1.2, 1.4, C.wood);
  }
  for (const { sgn, n, at } of sides) for (let i = 0; i < n; i++) {
    const off = Math.abs(i - (n - 1) / 2);
    for (let k = 0; k < plan.rows; k++) innerBay(M, at(i), at(i + 1), y(k), y(k + 1), K.plaster, k ? 'window' : off <= OPEN.lobby[sgn > 0 ? 'out' : 'in'] ? 'gap' : 'window');
    if (i) { const p = at(i), l = Math.hypot(p[0], p[2]); column(M, [p[0] - sgn * p[0] / l * .8, 0, p[2] - sgn * p[2] / l * .8], F, ceil, 1.5); }
  }
  // 옆벽: 흰 벽에 기둥과 인방
  for (const [a, d] of [[s, .25], [e, -.25]]) {
    M.quad(polar(ri, F, a + d), polar(ro, F, a + d), polar(ro, ceil, a + d), polar(ri, ceil, a + d), K.plaster, tint(K.plaster, .8));
    for (let i = 0; i <= 5; i++) column(M, polar(ri + (ro - ri) * i / 5, 0, a + d * 1.6), F, ceil, 1.4);
    for (const h of [F + 1, y(1) - 1, ceil - 3]) M.beam(polar(ri, h, a + d * 1.4), polar(ro, h, a + d * 1.4), 1.4, 2, C.wood);
  }
  // 높은 안기둥과 들보
  for (const z of [208, 239, 270]) {
    for (const x of [-26, 26]) { column(M, [x, 0, z], F, ceil, 2.1); M.beam([x, ceil - 5, z - 31], [x, ceil - 5, z + 31 > ro ? ro - 1 : z + 31], 2, 3, C.wood); walls.push({ a: [x, z], b: [x, z], pad: 2.8, lo: F, hi: ceil }); }
    M.beam([-26, ceil - 4, z], [26, ceil - 4, z], 2.4, 4, C.wood);
    for (const x of [-26, 26]) M.block([x, ceil - 7.4, z], [4.6, 0, 0], [0, 1, 0], [0, 0, 1.4], C.bracket);
  }
  // 안내 데스크와 산수 병풍(왼쪽), 걸터앉는 평상(오른쪽)
  M.box(-46, F, 236, 5, 3.8, 24, C.wood); M.box(-46, F + 3.8, 236, 6.4, .5, 25.4, C.woodDark);
  for (let i = 0; i < 5; i++) M.box(-43.4, F + .6, 226.6 + i * 4.7, .3, 2.6, 3.8, C.paper);
  walls.push({ a: [-46, 226], b: [-46, 246], pad: 3.2, lo: F, hi: F + 4 });
  for (let i = 0; i < 8; i++) {
    const z0 = 218 + i * 4.6, z1 = z0 + 4.6, x0 = i % 2 ? -56.2 : -58, x1 = i % 2 ? -58 : -56.2, P = (u, h, o = 0) => [x0 + (x1 - x0) * u + o, F + h, z0 + (z1 - z0) * u];
    M.quad(P(0, .4), P(1, .4), P(1, 12), P(0, 12), C.woodDark);
    M.quad(P(.06, 1, .12), P(.94, 1, .12), P(.94, 11.6, .12), P(.06, 11.6, .12), C.paper);
    const h = [5.2, 7.6, 6.2, 8.8, 9.6, 7, 8.2, 5.6, 6.4];
    M.quad(P(.06, 3, .2), P(.94, 3, .2), P(.94, h[i + 1], .2), P(.06, h[i], .2), C.paper, K.inkLight);
    M.quad(P(.06, 1.4, .28), P(.94, 1.4, .28), P(.94, 3 + (i * 7 % 4) * .7, .28), P(.06, 3 + ((i * 7 + 3) % 4) * .7, .28), K.inkLight, K.ink);
  }
  walls.push({ a: [-57, 219], b: [-57, 254], pad: 1.6, lo: F, hi: F + 12 });
  for (const z of [222, 254]) {
    M.box(47, F, z, 11, 1.2, 20, C.woodDark); M.box(47, F + 1.2, z, 12, .6, 21, K.floorWood);
    for (const d of [-6, 0, 6]) M.box(47, F + 1.8, z + d, 4, .5, 4, K.cushion);
    walls.push({ a: [47, z - 5], b: [47, z + 5], pad: 6, lo: F, hi: F + 2 , solid: true });
  }
  for (const z of [181, 299]) step(M, z - (z < 200 ? 2.6 : -1), z < 200 ? 20 : 62, 4);
  const lamps = [];
  for (const z of [193, 223.5, 254.5, 283]) for (const x of [-13, 13]) lamps.push([x, 38, z]);
  for (const z of [223.5, 254.5]) for (const x of [-44, 44]) lamps.push([x, 34, z]);
  warm(M, lamps, .72, 30);
  for (const l of lamps) lantern(M, l, ceil, 2);
  return { mesh: M.mesh(), ceil: ceil - 2 };
}

function passage(plan, walls) {
  const M = new Mason(), { ri, ro, y } = plan, y1 = y(1), ceil = y1 - .6, [out, inn] = plan.sides;
  const mid = s => [(s.n - 1) / 2, (s.n + 1) / 2].map(i => s.at(i));
  const [oa, ob] = mid(out), [ia, ib] = mid(inn), west = [ia, ib, oa, ob].filter(p => p[0] < 0), east = [ia, ib, oa, ob].filter(p => p[0] > 0);
  const line = side => { const [p, q] = side.sort((a, b) => a[2] - b[2]); return t => [p[0] + (q[0] - p[0]) * t, 0, p[2] + (q[2] - p[2]) * t]; };
  const W = line(west), E = line(east), n = 3;
  for (let i = 0; i < 10; i++) { // 마루 대신 돌을 깐 통로
    const a = i / 10, b = (i + 1) / 10, lift = p => [p[0], F + .06, p[2]];
    for (let j = 0; j < 3; j++) {
      const mix = (t, u) => { const w = W(t), e = E(t); return lift([w[0] + (e[0] - w[0]) * u, 0, w[2] + (e[2] - w[2]) * u]); };
      M.quad(mix(a, j / 3), mix(b, j / 3), mix(b, (j + 1) / 3), mix(a, (j + 1) / 3), jitter(j === 1 ? C.stoneLight : K.brick, .05));
    }
  }
  for (let i = 0; i < n; i++) {
    const kind = i === 1 ? 'door' : 'window', [a, b] = [i / n, (i + 1) / n];
    bay(M, W(b), W(a), F, y1, K.plaster, kind); bay(M, E(a), E(b), F, y1, K.plaster, kind);
    for (const P of [W, E]) if (i) column(M, P(a), F, y1, 1.3);
  }
  for (const P of [W, E]) walls.push({ a: [P(0)[0], P(0)[2]], b: [P(1)[0], P(1)[2]], pad: 1.4, lo: F, hi: 80 });
  for (let i = 0; i < 6; i++) {
    const a = i / 6, b = (i + 1) / 6, up = p => [p[0], ceil, p[2]], c = (P, Q) => [(P[0] + Q[0]) / 2, ceil, (P[2] + Q[2]) / 2];
    coffer(M, up(W(a)), up(W(b)), c(W(b), E(b)), c(W(a), E(a))); coffer(M, c(W(a), E(a)), c(W(b), E(b)), up(E(b)), up(E(a)));
    const lo = p => [p[0], ceil - .9, p[2]]; M.beam(lo(W(a)), lo(E(a)), 1.6, 2, C.wood);
  }
  for (const [s, z] of [[inn, ri], [out, ro]]) { // 안쪽에서 본 문 윗벽
    const i = (s.n - 1) / 2; innerBay(M, s.at(i), s.at(i + 1), F, y1, K.plaster, 'gap');
    step(M, z + s.sgn * 4.4, 20, 3.6);
  }
  const lamps = [[0, 32, ri + 15], [0, 32, ro - 15]];
  warm(M, lamps, .72, 24);
  for (const l of lamps) lantern(M, l, ceil, 1.6);
  return { mesh: M.mesh(), ceil: ceil - 2.2 };
}

function towerHall(walls) {
  const M = new Mason(), d = TW * 2 / 7, ceil = 35.2;
  for (let i = 0; i < 14; i++) for (let j = 0; j < 14; j++) {
    const x = -TW + i * 6, z = -TW + j * 6;
    M.quad([x, TF + .06, z], [x, TF + .06, z + 6], [x + 6, TF + .06, z + 6], [x + 6, TF + .06, z], jitter((i + j) % 2 ? K.brick : K.brick2, .05));
    coffer(M, [x, ceil, z], [x + 6, ceil, z], [x + 6, ceil, z + 6], [x, ceil, z + 6]);
  }
  for (let i = 1; i < 14; i++) { const x = -TW + i * 6, k = i % 2 ? .8 : 1.6; M.beam([x, ceil - k / 2, -TW], [x + .01, ceil - k / 2, TW], k, k, C.wood); M.beam([-TW, ceil - k / 2, x], [TW, ceil - k / 2, x + .01], k, k, C.wood); }
  for (let s = 0; s < 4; s++) {
    for (let k = 0; k < 7; k++) {
      const A = turn([-TW + d * k, 0, TW], s), B = turn([-TW + d * (k + 1), 0, TW], s);
      innerBay(M, A, B, TF, TBEAM, K.plaster, k === 3 ? 'gap' : 'window');
      const i = turn([0, 0, -.5], s);
      M.quad([A[0] + i[0], TBEAM, A[2] + i[2]], [B[0] + i[0], TBEAM, B[2] + i[2]], [B[0] + i[0], ceil, B[2] + i[2]], [A[0] + i[0], ceil, A[2] + i[2]], K.panel, K.panelDark);
    }
  }
  const at = [-30, -18, -6, 6, 18, 30];
  for (const x of at) for (const z of at) {
    column(M, [x, 0, z], TF, ceil - 1.6, 1.05);
    M.block([x, ceil - 2.6, z], [2.4, 0, 0], [0, .5, 0], [0, 0, .7], C.bracket); M.block([x, ceil - 2.6, z], [.7, 0, 0], [0, .5, 0], [0, 0, 2.4], C.bracket);
    walls.push({ a: [x, z], b: [x, z], pad: 1.4, lo: TF, hi: ceil, thin: true });
  }
  // 심초석과 심주
  M.box(0, TF, 0, 8.4, .9, 8.4, C.stoneDark); M.box(0, TF + .9, 0, 7.4, .6, 7.4, C.stoneLight);
  M.cyl(0, TF + 1.5, 0, 2, 2.2, ceil - TF - 1.5, C.wood, 16);
  for (const h of [3, 13]) M.cyl(0, TF + h, 0, 2.35, 2.35, .7, C.bronze, 16);
  walls.push({ a: [-2.4, 0], b: [2.4, 0], pad: 4, lo: TF, hi: ceil });
  const lamps = [];
  for (const x of [-24, 0, 24]) for (const z of [-24, 0, 24]) if (x || z) lamps.push([x, 30.4, z]);
  warm(M, lamps, .74, 16);
  for (const l of lamps) lantern(M, l, ceil, .8);
  return { mesh: M.mesh(), ceil: ceil - 2 };
}

// 회랑의 석등
function stoneLamps(walls) {
  const M = new Mason();
  for (let i = 0; i < 8; i++) {
    const [x, , z] = polar(168, 0, 22.5 + i * 45);
    M.cyl(x, Y0, z, 2, 2.4, 1, C.stoneDark, 8); M.cyl(x, Y0 + 1, z, .7, .8, 4.4, C.stone, 8); M.cyl(x, Y0 + 5.4, z, 1.9, 1.2, .8, C.stoneDark, 8);
    M.cyl(x, Y0 + 6.2, z, 1.2, 1.2, 2, K.glow, 8);
    for (let k = 0; k < 4; k++) { const t = k * Math.PI / 2 + .39; M.box(x + Math.cos(t) * 1.15, Y0 + 6.2, z + Math.sin(t) * 1.15, .5, 2, .5, C.stone); }
    M.cyl(x, Y0 + 8.2, z, .6, 2.5, 1.3, C.stoneDark, 8); M.cyl(x, Y0 + 9.5, z, .1, .5, .9, C.stone, 6);
    walls.push({ a: [x, z], b: [x, z], pad: 2.4, lo: Y0, hi: Y0 + 10, thin: true });
  }
  return M.mesh();
}

// 현판: 글자를 그림 한 장에 모아 한 번에 그림. s = { text, p: 가운데, n: 보는 방향 [x, z], h: 높이, board }
function signs(list) {
  const cols = 2, cw = 512, ch = 96, rows = Math.ceil(list.length / cols), cv = document.createElement('canvas');
  cv.width = cols * cw; cv.height = rows * ch;
  const g = cv.getContext('2d'), P = [], N = [], U = [];
  list.forEach((s, i) => {
    const x = i % cols * cw, y = Math.floor(i / cols) * ch;
    g.font = '700 58px "Pretendard Variable",Pretendard,"Noto Sans KR",sans-serif';
    const w = Math.min(cw - 8, Math.max(150, g.measureText(s.text).width + 64));
    g.fillStyle = '#5b4336'; g.fillRect(x, y, w, ch - 4); g.fillStyle = '#23302d'; g.fillRect(x + 7, y + 7, w - 14, ch - 18);
    g.fillStyle = '#f3ecdb'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s.text, x + w / 2, y + ch / 2, w - 40);
    const hw = s.h * w / (ch - 4) / 2, hh = s.h / 2, [nx, nz] = s.n, r = [nz, -nx]; // 보는 사람의 오른쪽
    const v = (a, b) => [s.p[0] + r[0] * hw * a, s.p[1] + hh * b, s.p[2] + r[1] * hw * a];
    const u0 = x / cv.width, u1 = (x + w) / cv.width, v1 = 1 - y / cv.height, v0 = 1 - (y + ch - 4) / cv.height;
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { P.push(...v(a, b)); N.push(nx, 0, nz); U.push(a < 0 ? u0 : u1, b < 0 ? v0 : v1); }
  });
  const geo = new T.BufferGeometry(), tex = new T.CanvasTexture(cv);
  tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
  geo.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3)); geo.setAttribute('normal', new T.BufferAttribute(new Float32Array(N), 3)); geo.setAttribute('uv', new T.BufferAttribute(new Float32Array(U), 2));
  return new T.Mesh(geo, new T.MeshLambertMaterial({ map: tex, emissive: 0x2a2a28 }));
}

export function interior(rooms) {
  const walls = [], plaques = [], group = new T.Group(), plans = {}, doors = [];
  const seg = (a, b, pad, lo, hi, more) => walls.push({ a: [a[0], a[a.length - 1]], b: [b[0], b[b.length - 1]], pad, lo, hi, ...more });
  const arc = (r, a1, a2, n, ...rest) => { for (let i = 0; i < n; i++) seg(polar(r, 0, a1 + (a2 - a1) * i / n), polar(r, 0, a1 + (a2 - a1) * (i + 1) / n), ...rest); };
  // 문간: 양쪽 문설주와 문 윗벽만 막음
  const gate = (A, B, y0, y1, pad, hi, leaf) => {
    const len = Math.hypot(B[0] - A[0], B[2] - A[2]), { m, b } = doorway(len, y0, y1), at = x => [A[0] + (B[0] - A[0]) * x / len, 0, A[2] + (B[2] - A[2]) * x / len];
    seg(A, at(m), pad, 0, hi); seg(at(len - m), B, pad, 0, hi); seg(A, B, 0, b, hi, { lintel: true });
    if (leaf) for (const x of [m, len - m]) { const p = at(x), q = Math.hypot(p[0], p[2]); seg(p, [p[0] * (1 + 7.6 / q), 0, p[2] * (1 + 7.6 / q)], .4, 0, b, { thin: true }); } // 앞으로 열린 문짝
  };

  // 고리 건물의 벽과 현판
  for (const ring of ['i', 'o']) {
    const list = rooms.filter(r => r.ring === ring).sort((a, b) => a.a1 - b.a1);
    list.forEach((room, k) => {
      const size = wingSize(room), plan = plans[room.id] = wingPlan(size), hi = plan.wt + size.rise * .6, open = OPEN[room.id];
      for (const { sgn, n, at } of plan.sides) {
        const mid = (n - 1) / 2;
        for (let i = 0; i < n; i++) {
          if (open && Math.abs(i - mid) <= open[sgn > 0 ? 'out' : 'in']) gate(at(i), at(i + 1), F, plan.y(1), .9, hi, open[sgn > 0 ? 'out' : 'in'] > 0);
          else seg(at(i), at(i + 1), 2.6, 0, hi);
        }
        const A = at(mid), B = at(mid + 1), o = polar(sgn, 0, (plan.s + plan.e) / 2), yy = F + (plan.y(1) - F) * .91;
        const c = [(A[0] + B[0]) / 2 + o[0] * 1.7, yy, (A[2] + B[2]) / 2 + o[2] * 1.7];
        plaques.push({ text: room.name, p: c, n: [o[0], o[2]], h: 5 });
        if (!open) doors.push({ name: room.name, x: c[0], z: c[2] });
      }
      for (const a of [plan.s, plan.e]) seg(polar(plan.ri, 0, a), polar(plan.ro, 0, a), 1.2, 0, hi);
      const next = list[(k + 1) % list.length], np = wingPlan(wingSize(next)); // 이웃한 두 채 사이의 좁은 틈
      for (const w of ['ri', 'ro']) seg(polar(plan[w], 0, plan.e), polar(np[w], 0, np.s), 1, 0, 40);
    });
  }

  // 탑: 벽, 기단 가장자리, 계단 난간
  const d = TW * 2 / 7;
  for (let s = 0; s < 4; s++) {
    for (let k = 0; k < 7; k++) {
      const A = turn([-TW + d * k, 0, TW], s), B = turn([-TW + d * (k + 1), 0, TW], s);
      if (k === 3) gate(A, B, TF, TBEAM, .6, 60); else seg(A, B, 1.2, 0, 60);
    }
    for (const m of [-1, 1]) {
      seg(turn([m * 9.3, 0, 54.5], s), turn([m * 54.5, 0, 54.5], s), 2.4, 0, TF, { edge: true });
      seg(turn([m * 9.3, 0, 52], s), turn([m * 9.3, 0, 68], s), .8, 0, Y0 + 6, { edge: true });
    }
    const n = turn([0, 0, 1], s);
    plaques.push({ text: '중정 전시관', p: turn([0, TF + 12, TW + 1.4], s), n: [n[0], n[2]], h: 2.6 });
  }
  // 큰 기단 가장자리와 남쪽 계단, 돌담, 정문
  const gap = Math.asin(30 / 310) * 180 / Math.PI, wgap = Math.asin(48 / 371) * 180 / Math.PI;
  arc(310, 180 + gap, 540 - gap, 96, 1.2, 0, Y0, { edge: true });
  for (const x of [-30, 30]) seg([x, 308], [x, 332], 2, 0, 8, { edge: true });
  arc(371, 180 + wgap, 540 - wgap, 120, 6, 0, 20);
  for (const x of [-1, 1]) { seg([x * 14, 371], [x * 48, 371], 2, 0, 40); for (const z of [364, 378]) for (const c of [14, 38]) seg([x * c, z], [x * c, z], 2.6, 0, 38, { thin: true }); }
  seg([-14, 371], [14, 371], 0, 30, 60, { lintel: true });
  plaques.push({ text: '한국사 연구소', p: [0, 33.6, 380], n: [0, 1], h: 6 });

  const halls = { lobby: lobby(plans.lobby, walls), joseon: passage(plans.joseon, walls), museum: towerHall(walls) };
  const inY = F + (plans.lobby.y(1) - F) * .91;
  plaques.push({ text: '회랑·전시관 가는 길', p: [0, inY, plans.lobby.ri + 2], n: [0, 1], h: 4.6 }, { text: '나가는 문', p: [0, inY, plans.lobby.ro - 3.4], n: [0, -1], h: 4.6 });
  group.add(halls.lobby.mesh, halls.joseon.mesh, halls.museum.mesh, stoneLamps(walls), signs(plaques));

  // ── 바닥 높이 ──
  const ramp = (v, a, b, ya, yb) => ya + (yb - ya) * Math.min(1, Math.max(0, (v - a) / (b - a)));
  const inWing = (id, r, x, z) => { const p = plans[id]; return z > 0 && r > p.ri - 9 && r < p.ro + 9 && Math.abs(Math.atan2(x, z)) < (id === 'lobby' ? 14.4 : 6) * Math.PI / 180 ? p : null; };
  function floorAt(x, z) {
    const r = Math.hypot(x, z), ax = Math.abs(x), az = Math.abs(z), m = Math.max(ax, az), o = Math.min(ax, az);
    if (m <= 52) return TF;
    if (m < 68 && o < 9) return ramp(m, 53, 67, TF, Y0);
    if (z > 309 && z < 340 && ax < 30) return ramp(z, 311, 330, Y0, 1.4);
    if (r < 311) {
      const p = inWing('lobby', r, x, z) || inWing('joseon', r, x, z); if (!p) return Y0;
      return r < p.ri ? ramp(r, p.ri - 7, p.ri - 2.6, Y0, F) : ramp(r, p.ro + 2.6, p.ro + 7, F, Y0);
    }
    if (ax < 46 && Math.abs(z - 371) < 17) return ramp(Math.abs(z - 371), 12, 16, 2, 1.6);
    return ax < 17 && z > 380 ? 1.75 : ax < 20 && z > 330 ? 1.4 : r < 371 ? .5 : 0;
  }

  // ── 지금 있는 곳 ──
  function placeAt(x, z) {
    const r = Math.hypot(x, z), a = (Math.atan2(x, -z) * 180 / Math.PI + 360) % 360;
    const has = p => { const s = (p.a1 + 360) % 360, e = (p.a2 + 360) % 360 || 360; return s < e ? a >= s && a < e : a >= s || a < e; };
    if (Math.max(Math.abs(x), Math.abs(z)) < TW) return { id: 'museum', name: '중정 전시관 1층', ceil: halls.museum.ceil };
    if (r < plans.joseon.ri) return { id: 'court', name: '중정' };
    const room = ring => rooms.find(q => q.ring === ring && has(q)), jo = plans.joseon, lo = plans.lobby;
    if (r < jo.ro) return { id: 'joseon', name: '조선관 통로', ceil: halls.joseon.ceil };
    if (r <= lo.ri) return { id: 'cloister', name: `회랑 · ${room(r < 168 ? 'i' : 'o').name} 앞` };
    if (r < lo.ro && Math.abs(Math.atan2(x, z)) < .26) return { id: 'lobby', name: '정문·로비', ceil: halls.lobby.ceil };
    if (r < 311) return { id: 'terrace', name: '연구소 기단 위' };
    return z > 371 ? { id: 'outside', name: '정문 앞' } : { id: 'yard', name: '앞마당' };
  }
  const nearDoor = (x, z) => doors.find(q => Math.hypot(q.x - x, q.z - z) < 13);
  return { group, walls, floorAt, placeAt, nearDoor, halls };
}
