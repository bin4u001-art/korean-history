// 걸어 보기에서 들어가는 내부(로비, 조선관 통로, 탑 1층, 고대관)와 현판, 그리고 벽 충돌·바닥 높이·장소 이름을 맡습니다.
// 로비의 가구 배치와 색은 추정입니다. 넓게 보이도록 내부에는 기둥을 세우지 않았습니다(사용자 요청).
// 황룡사 터에서 확인된 탑 1층의 안기둥 자리와 가운데 심주도 생략했고, 벽 바깥 기둥이 안으로 드러나지 않게 안벽을 조금 들여 세웠습니다.
import * as T from './vendor/three-lite.js';
import { photoText } from './cite.js';
import { Mason, C, tint, jitter, polar, turn, bay, doorway, wingPlan, wingSize, Y0 } from './building3d.js';

export const OPEN = { museum: true, lobby: { out: 1, in: 0 }, joseon: { out: 0, in: 0 }, ancient: { out: 0, in: 0 } }; // 문을 열어 둔 곳
const F = Y0 + 2.4, TF = Y0 + 9; // 고리 건물 바닥, 탑 바닥
const TW = 42, TBEAM = 31.6;     // 탑 1층 반너비, 창방 높이
const K = Object.fromEntries(Object.entries({
  plaster: 0xf4eee0, brick: 0xaaa69b, brick2: 0x9b978d, floorWood: 0x9a7455, panel: 0x7f9a8c, panelDark: 0x5c7a6d, flower: 0xc98f6a,
  red: 0xb2503f, blue: 0x3f6a80, grass: 0x93a478, earth: 0xb9a98a, glow: 0xfff0c4, ink: 0x6f7d7a, inkLight: 0xaab4ae, cushion: 0x6d8a86,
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

// 안쪽에서 본 벽 한 칸. A, B는 바깥벽의 기둥 자리, a, b는 안으로 들인 자리. 문간이면 두 벽 사이를 문틀로 막음
const INSET = 2.6; // 바깥 기둥이 가려지는 깊이
const inward = (p, sgn) => { const l = Math.hypot(p[0], p[2]), k = 1 - sgn * INSET / l; return [p[0] * k, 0, p[2] * k]; };
function innerBay(M, A, B, a, b, y0, y1, tone, kind) {
  bay(M, b, a, y0, y1, tone, kind);
  if (kind !== 'gap') return;
  const at = (P, Q, side) => { const l = Math.hypot(Q[0] - P[0], Q[2] - P[2]), { m } = doorway(l, y0, y1), t = side ? 1 - m / l : m / l; return [P[0] + (Q[0] - P[0]) * t, P[2] + (Q[2] - P[2]) * t]; };
  const top = doorway(1, y0, y1).b, q = [0, 1].map(k => [at(A, B, k), at(a, b, k)]);
  for (const [o, i] of q) M.quad([o[0], y0, o[1]], [i[0], y0, i[1]], [i[0], top, i[1]], [o[0], top, o[1]], C.wood);
  const [[o0, i0], [o1, i1]] = q; M.quad([o0[0], top, o0[1]], [o1[0], top, o1[1]], [i1[0], top, i1[1]], [i0[0], top, i0[1]], C.woodDark);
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
    for (let k = 0; k < plan.rows; k++) innerBay(M, at(i), at(i + 1), inward(at(i), sgn), inward(at(i + 1), sgn), y(k), y(k + 1), K.plaster, k ? 'window' : off <= OPEN.lobby[sgn > 0 ? 'out' : 'in'] ? 'gap' : 'window');
  }
  // 옆벽: 흰 벽에 인방
  for (const [a, d] of [[s, .25], [e, -.25]]) {
    M.quad(polar(ri, F, a + d), polar(ro, F, a + d), polar(ro, ceil, a + d), polar(ri, ceil, a + d), K.plaster, tint(K.plaster, .8));
    for (const h of [F + 1, y(1) - 1, ceil - 3]) M.beam(polar(ri, h, a + d * 1.4), polar(ro, h, a + d * 1.4), 1.4, 2, C.wood);
  }
  // 옆벽에서 옆벽까지 건너지르는 들보
  for (const z of [208, 239, 270]) { const x = z * Math.tan((e - s) / 2 * Math.PI / 180) - .6; M.beam([-x, ceil - 4, z], [x, ceil - 4, z], 2.4, 4, C.wood); }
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
  }
  for (const P of [W, E]) walls.push({ a: [P(0)[0], P(0)[2]], b: [P(1)[0], P(1)[2]], pad: 1.4, lo: F, hi: 80 });
  for (let i = 0; i < 6; i++) {
    const a = i / 6, b = (i + 1) / 6, up = p => [p[0], ceil, p[2]], c = (P, Q) => [(P[0] + Q[0]) / 2, ceil, (P[2] + Q[2]) / 2];
    coffer(M, up(W(a)), up(W(b)), c(W(b), E(b)), c(W(a), E(a))); coffer(M, c(W(a), E(a)), c(W(b), E(b)), up(E(b)), up(E(a)));
    const lo = p => [p[0], ceil - .9, p[2]]; M.beam(lo(W(a)), lo(E(a)), 1.6, 2, C.wood);
  }
  for (const [s, z] of [[inn, ri], [out, ro]]) { // 안쪽에서 본 문 윗벽
    const i = (s.n - 1) / 2; innerBay(M, s.at(i), s.at(i + 1), inward(s.at(i), s.sgn), inward(s.at(i + 1), s.sgn), F, y1, K.plaster, 'gap');
    step(M, z + s.sgn * 4.4, 20, 3.6);
  }
  const lamps = [[0, 32, ri + 15], [0, 32, ro - 15]];
  warm(M, lamps, .72, 24);
  for (const l of lamps) lantern(M, l, ceil, 1.6);
  return { mesh: M.mesh(), ceil: ceil - 2.2 };
}

function towerHall(walls, items) {
  const M = new Mason(), W = TW - INSET, d = TW * 2 / 7, e = W * 2 / 7, ceil = 35.2;
  for (let i = 0; i < 14; i++) for (let j = 0; j < 14; j++) {
    const x = -TW + i * 6, z = -TW + j * 6;
    M.quad([x, TF + .06, z], [x, TF + .06, z + 6], [x + 6, TF + .06, z + 6], [x + 6, TF + .06, z], jitter((i + j) % 2 ? K.brick : K.brick2, .05));
    coffer(M, [x, ceil, z], [x + 6, ceil, z], [x + 6, ceil, z + 6], [x, ceil, z + 6]);
  }
  for (let i = 1; i < 14; i++) { const x = -TW + i * 6, k = i % 2 ? .8 : 1.6; M.beam([x, ceil - k / 2, -TW], [x + .01, ceil - k / 2, TW], k, k, C.wood); M.beam([-TW, ceil - k / 2, x], [TW, ceil - k / 2, x + .01], k, k, C.wood); }
  for (let s = 0; s < 4; s++) {
    for (let k = 0; k < 7; k++) {
      const A = turn([-TW + d * k, 0, TW], s), B = turn([-TW + d * (k + 1), 0, TW], s);
      const P = turn([-W + e * k, 0, W], s), Q = turn([-W + e * (k + 1), 0, W], s);
      innerBay(M, A, B, P, Q, TF, TBEAM, K.plaster, k === 3 ? 'gap' : 'window');
      M.quad([P[0], TBEAM, P[2]], [Q[0], TBEAM, Q[2]], [Q[0], ceil, Q[2]], [P[0], ceil, P[2]], K.panel, K.panelDark);
    }
  }
  const shows = exhibits(M, items, walls);
  const lamps = [];
  for (const q of [10, 24]) for (const x of [-q, q]) for (const z of [-q, q]) lamps.push([x, 30.4, z]); // 문 위 현판을 가리지 않는 자리
  warm(M, lamps, .74, 16);
  for (const l of lamps) lantern(M, l, ceil, .8);
  return { mesh: M.mesh(), ceil: ceil - 2, shows };
}

// ── 유물 전시대: 벽마다 한 시대. 들어와서 왼쪽부터 시계 방향으로 고대, 고려, 조선, 근현대 ──
const SIDE = { ancient: 3, goryeo: 2, joseon: 1, modern: 0 }; // turn()의 면 번호: 0 남, 1 동, 2 북, 3 서
const HALLS = { ancient: '고대 전시실', goryeo: '고려 전시실', joseon: '조선 전시실', modern: '근현대 전시실' };
const BOARD = { ancient: 0x8a5a2b, goryeo: 0x3f7f74, joseon: 0x3d5a8a, modern: 0x9a3b3b }; // css/artifact.css의 시대 색
const SX = [-29.5, -20, -10.5, 10.5, 20, 29.5], SZ = 35.5, PW = 7.4, PH = 6.6; // 놓는 자리, 벽 앞 위치, 사진 칸 크기
// 사진을 거는 전시대 하나. c는 바닥에서 본 가운데 자리, n은 보는 사람 쪽 방향
function showcase(M, walls, c, n, y0, tone) {
  const t = [n[1], -n[0]], P = (a, y, d) => [c[0] + t[0] * a + n[0] * d, y0 + y, c[1] + t[1] * a + n[1] * d], V = (a, h, d) => [t[0] * a + n[0] * d, h, t[1] * a + n[1] * d];
  const box = (a, y, d, w, h, k, col) => M.block(P(a, y, d), V(w, 0, 0), [0, h, 0], V(0, 0, k), col);
  box(0, .35, 0, 4, .35, 1.7, C.woodDark); box(0, 1.35, 0, 3.8, .65, 1.4, K.plaster); box(0, 2.1, 0, 4, .12, 1.6, C.wood); box(0, 6, -.3, 4, 3.8, .3, tone);
  for (const [a, y, w, h] of [[0, 3.8, 4.1, .16], [-4, 0, .16, 3.8], [4, 0, .16, 3.8]]) box(a, 6 + y, -.2, w, h, .5, C.woodDark);
  const p = P(0, 5.9, .06), l = P(0, 1.35, 1.46), e = [-4, 4].map(a => P(a, 0, 0));
  walls.push({ a: [e[0][0], e[0][2]], b: [e[1][0], e[1][2]], pad: 1.8, lo: y0, hi: y0 + 10 });
  return { x: p[0], y: p[1], z: p[2], n, label: l };
}
function exhibits(M, items, walls) {
  const shows = [];
  for (const era in SIDE) {
    const s = SIDE[era], tone = new T.Color(BOARD[era]), v = (x, y, z) => turn([x, y, z], s);
    // 안을 보고 섰을 때 왼쪽부터 오래된 순서
    items.filter(i => i.era === era).sort((a, b) => (a.year ?? 0) - (b.year ?? 0)).slice(0, SX.length).forEach((item, i) => {
      const x = SX[SX.length - 1 - i];
      const c = v(x, 0, SZ), n = v(0, 0, -1);
      shows.push({ item, hall: 'museum', zone: 'museum', ...showcase(M, walls, [c[0], c[2]], [n[0], n[2]], TF, tone) });
    });
  }
  return shows;
}

// 벽에 거는 네모 면을 모아 메시 하나로 만듦. q = { c: 가운데, n: 보는 방향, w, h, uv: [왼쪽, 아래, 오른쪽, 위] }. 면 하나가 삼각형 두 개라 누른 면의 번호로 전시품을 찾음
function faces(list, material) {
  const P = [], N = [], U = [], geo = new T.BufferGeometry();
  for (const { c, n: [nx, nz], w, h, uv } of list) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
    P.push(c[0] + nz * w / 2 * a, c[1] + h / 2 * b, c[2] - nx * w / 2 * a); N.push(nx, 0, nz); U.push(uv[a < 0 ? 0 : 2], uv[b < 0 ? 1 : 3]);
  }
  for (const [name, v, k] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2]]) geo.setAttribute(name, new T.BufferAttribute(new Float32Array(v), k));
  return new T.Mesh(geo, material);
}
const picture = cv => { const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
const FONT = '"Pretendard Variable",Pretendard,"Noto Sans KR",sans-serif';

// 사진 칸과 글 판의 오른쪽 아래에 적는 출처. 길면 폭에 맞춰 줄임
const CITE = 24;
function cite(g, text, x, y, w, size, color) {
  const font = n => { g.font = `500 ${n}px ` + FONT; return g.measureText(text).width; };
  const long = font(size); if (long > w) font(Math.max(14, size * w / long)); // 글자를 눌러 찌그러뜨리지 않고 작게
  g.fillStyle = color; g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText(text, x, y, w);
}

// 유물 사진: 한 장의 큰 그림에 모아 한 번에 그림. 전시실에 가까이 갔을 때 load()로 받음
function photos(shows) {
  const cols = 5, rows = Math.max(1, Math.ceil(shows.length / cols)), cw = 408, ch = 364, cv = document.createElement('canvas');
  cv.width = cols * cw; cv.height = rows * ch;
  const g = cv.getContext('2d'), tex = picture(cv);
  const cell = i => [i % cols * cw, Math.floor(i / cols) * ch];
  const paint = (i, text) => { const [x, y] = cell(i); g.fillStyle = '#' + BOARD[shows[i].item.era].toString(16).padStart(6, '0'); g.fillRect(x, y, cw, ch); if (!text) return; g.font = '600 30px ' + FONT; g.fillStyle = '#ffffffc0'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x + cw / 2, y + ch / 2); };
  const mesh = faces(shows.map((s, i) => {
    const [x, y] = cell(i);
    paint(i, s.item.img ? '사진을 불러오는 중' : '사진 준비 중');
    return { c: [s.x, s.y, s.z], n: s.n, w: PW, h: PH, uv: [(x + 1) / cv.width, 1 - (y + ch - 1) / cv.height, (x + cw - 1) / cv.width, 1 - (y + 1) / cv.height] };
  }), new T.MeshBasicMaterial({ map: tex }));
  const state = shows.map(s => s.item.img ? 'wait' : 'done'); let timer = 0;
  // 받는 대로 보여 주고, 실패한 사진은 다음에 들어올 때 다시 받음
  function load(done) {
    const show = () => { timer ||= setTimeout(() => { timer = 0; tex.needsUpdate = true; done(); }, 200); };
    shows.forEach(async ({ item }, i) => {
      if (state[i] !== 'wait') return; state[i] = 'busy';
      const [x, y] = cell(i), im = new Image(); im.src = item.img.src;
      try { await im.decode(); } catch { state[i] = 'wait'; paint(i, '사진을 불러오지 못했습니다'); show(); return; }
      const w = im.naturalWidth || 900, h = im.naturalHeight || 600, k = Math.min((cw - 28) / w, (ch - 28 - CITE) / h), dw = w * k, dh = h * k, dx = x + (cw - dw) / 2, dy = y + (ch - CITE - dh) / 2;
      state[i] = 'done'; paint(i);
      g.fillStyle = '#fff'; g.fillRect(dx - 5, dy - 5, dw + 10, dh + 10); g.drawImage(im, dx, dy, dw, dh); cite(g, photoText(item.img), x + cw - 12, y + ch - 18, cw - 24, 19, '#ffffffe6'); show();
    });
  }
  return { mesh, load };
}

// ── 고대관: 나라마다 한 칸. 서쪽부터 고조선·부여, 고구려·발해, 백제(가운데), 가야, 신라 ──
// 칸막이벽마다 가운데를 틔워 이어서 걷게 했습니다. 유적은 비례만 맞춘 간략 모형입니다.
const BAYS = [['gj', '고조선·부여'], ['gg', '고구려·발해'], ['bj', '백제'], ['gy', '가야'], ['sl', '신라']], WAY = [113, 129]; // 칸막이벽을 틔운 자리(중심에서 잰 거리)
const BW = 15, BH = 10; // 글 판 크기
function ancientHall(plan, walls, data, items, plaques) {
  const M = new Mason(), { ri, ro, s, e, y } = plan, y1 = y(1), ceil = y1 - .6, [out, inn] = plan.sides, w = (e - s) / BAYS.length, top = F + 17, tone = new T.Color(BOARD.ancient);
  for (let r = ri, i = 0; r < ro - 1; r += 7.5, i++) { // 마루
    const n = 25, q = Math.min(ro, r + 7.5); // 줄마다 같은 수로 나눠 틈이 보이지 않게 함
    for (let j = 0; j < n; j++) { const a = s + (e - s) * j / n, b = s + (e - s) * (j + 1) / n; M.quad(polar(r, F + .06, a), polar(q, F + .06, a), polar(q, F + .06, b), polar(r, F + .06, b), jitter(K.floorWood, i % 2 ? .05 : .09)); }
  }
  const nr = 5, na = 25;
  for (let i = 0; i < nr; i++) for (let j = 0; j < na; j++) {
    const r1 = ri + (ro - ri) * i / nr, r2 = ri + (ro - ri) * (i + 1) / nr, a = s + (e - s) * j / na, b = s + (e - s) * (j + 1) / na;
    coffer(M, polar(r1, ceil, a), polar(r1, ceil, b), polar(r2, ceil, b), polar(r2, ceil, a));
    M.beam(polar(r1, ceil - .5, a), polar(r1, ceil - .5, b), 1.2, 1.4, C.wood); M.beam(polar(r1, ceil - .5, a), polar(r2, ceil - .5, a), 1.2, 1.4, C.wood);
  }
  for (let i = 0; i < out.n; i++) { const a = out.at(i), b = out.at(i + 1); innerBay(M, a, b, inward(a, 1), inward(b, 1), F, y1, K.plaster, i === (out.n - 1) / 2 ? 'gap' : 'window'); }
  // 안벽은 바깥에서 본 칸 수와 달리 칸막이벽에 맞춰 나눔. 가운데 문 자리만 같음
  const door = inn.at((inn.n - 1) / 2), door2 = inn.at((inn.n + 1) / 2), half = Math.abs(Math.atan2(door[0], -door[2])) * 180 / Math.PI, at = a => polar(ri, 0, a);
  BAYS.forEach((_, k) => {
    const a = s + w * k, cut = k === 2 ? [a, -half, half, a + w] : [0, 1, 2, 3].map(i => a + w * i / 3);
    for (let i = 0; i < 3; i++) if (k === 2 && i === 1) innerBay(M, door, door2, inward(door, -1), inward(door2, -1), F, y1, K.plaster, 'gap'); else {
      const P = inward(at(cut[i]), -1), Q = inward(at(cut[i + 1]), -1); innerBay(M, P, Q, P, Q, F, y1, K.plaster, k === 2 ? 'wall' : 'window');
      walls.push({ a: [P[0], P[2]], b: [Q[0], Q[2]], pad: .6, lo: F, hi: 80 }); // 시점이 이 벽 뒤로 빠지지 않게 함
    }
  });
  // 칸막이벽과 양 끝 벽
  const side = a => polar(1, 0, a + 90), slab = (r1, r2, a, lo, hi, k, d = .6) => { const p = polar((r1 + r2) / 2, (lo + hi) / 2, a), u = polar((r2 - r1) / 2, 0, a); M.block(p, u, [0, (hi - lo) / 2, 0], side(a).map(v => v * d), k); };
  for (let k = 0; k <= BAYS.length; k++) {
    const a = s + w * k, edge = k === 0 ? .35 : k === BAYS.length ? -.35 : 0, b = a + edge;
    for (const [r1, r2] of edge ? [[ri, ro]] : [[ri, WAY[0]], [WAY[1], ro]]) { slab(r1, r2, b, F, y1, K.plaster); slab(r1, r2, b, F, F + 1.6, C.wood, .85); }
    slab(ri, ro, b, y1 - 3, y1 - .8, C.wood, .95);
    const seg = (r1, r2, more) => { const p = polar(r1, 0, b), q = polar(r2, 0, b); walls.push({ a: [p[0], p[2]], b: [q[0], q[2]], pad: 1, lo: F, hi: 80, ...more }); };
    if (edge) { seg(ri, ro); continue; }
    slab(...WAY, b, top, y1, K.plaster); slab(WAY[0] - .5, WAY[1] + .5, b, top - .5, top + .7, C.woodDark, 1);
    for (const r of WAY) slab(r - .5, r + .5, b, F, top, C.woodDark, 1);
    seg(ri, WAY[0]); seg(WAY[1], ro); seg(...WAY, { lo: top - .5, lintel: true });
    for (const d of [-1, 1]) { const o = side(b), p = polar(121, top + 3, b); plaques.push({ text: BAYS[k - (d > 0 ? 1 : 0)][1] + ' 칸', p: [p[0] + o[0] * d * .8, p[1], p[2] + o[2] * d * .8], n: [o[0] * d, o[2] * d], h: 2.6 }); }
  }
  for (const z of [-(ro + 4.4), -(ri - 4.4)]) step(M, z, 20, 3.6);

  const photos = [], boards = [], models = [], lamps = [];
  BAYS.forEach(([id, name], k) => {
    const mid = s + w * (k + .5), o = polar(-1, 0, mid); plaques.push({ text: name, p: polar(ro - INSET - 1.7, F + 25.6, mid), n: [o[0], o[2]], h: 3 });
    for (const d of [-5.5, 5.5]) lamps.push(polar(122, 33, mid + d)); // 현판을 가리지 않는 자리
    const d = data.find(q => q.id === id); if (!d) return; // 자료를 받지 못하면 빈방으로 둠
    const a = s + w * k, b = a + w, zone = 'ancient-' + d.id, base = { hall: 'ancient', zone }, item = (more, o) => ({ era: 'ancient', hall: '고대관 · ' + d.name, ...o, ...more });
    // 벽 앞 자리: 왼쪽 벽(1)이나 오른쪽 벽(-1)에서 gap만큼 떨어진 곳
    const spot = (r, sgn, gap) => { const c = sgn > 0 ? a + (k ? 0 : .35) : b - (k < 4 ? 0 : .35), n = side(c).map(v => v * sgn), p = polar(r, 0, c); return { c: [p[0] + n[0] * gap, p[2] + n[2] * gap], n: [n[0], n[2]] }; };
    const relic = items.find(i => i.id === d.artifact), site = item({ short: d.site.name + ' 사진' }, d.site), hang = (it, r, sgn) => { const q = spot(r, sgn, 2.5); photos.push({ item: it, ...base, ...showcase(M, walls, q.c, q.n, F, tone) }); };
    if (relic) hang(relic, 104.5, 1);
    if (d.site.img) hang(site, 104.5, -1);
    for (const [src, sgn, more] of [[d.intro, 1, { name: d.name, title: d.name + '는 어떤 나라일까' }], [d.source, -1, { title: '사료 읽기' }]]) {
      const q = spot(139.3, sgn, 1.1), p = [q.c[0], F + 8, q.c[1]], t = [q.n[1], -q.n[0]];
      M.block([p[0] - q.n[0] * .2, p[1], p[2] - q.n[1] * .2], [t[0] * (BW / 2 + .5), 0, t[1] * (BW / 2 + .5)], [0, BH / 2 + .5, 0], [q.n[0] * .25, 0, q.n[1] * .25], C.woodDark);
      boards.push({ item: item({ text: true, ...more, ...(src.orig ? { inscr: { orig: src.orig, ko: src.ko, where: src.where, from: src.from } } : {}) }, src), ...base, x: p[0] + q.n[0] * .1, y: p[1], z: p[2] + q.n[1] * .1, n: q.n });
    }
    // 유적 모형: 바깥벽 쪽 낮은 단 위. 가운데 칸은 문길을 비켜 놓음
    const c = polar(139.5, F, k === 2 ? mid - 6.6 : mid), n = polar(-1, 0, k === 2 ? mid - 6.6 : mid), t = [n[2], 0, -n[0]], h = 1.7, S = 5.4;
    M.block([c[0], F + h / 2, c[2]], t.map(v => v * S), [0, h / 2, 0], n.map(v => v * S), C.stoneLight); M.block([c[0], F + .25, c[2]], t.map(v => v * (S + .5)), [0, .25, 0], n.map(v => v * (S + .5)), C.stoneDark);
    const m = new Mason(), tall = SITE[d.site.id](m); warm(m, [[0, 14, 5]], .82, 14);
    const mesh = m.mesh(); mesh.position.set(c[0], F + h, c[2]); mesh.rotation.y = Math.atan2(n[0], n[2]);
    models.push({ mesh, show: { item: { ...site, short: d.site.name }, ...base, x: c[0], y: F + 5, z: c[2], size: S } });
    plaques.push({ text: d.site.name + ' 모형', p: [c[0] + n[0] * (S + .06), F + 1.05, c[2] + n[2] * (S + .06)], n: [n[0], n[2]], h: 1 });
    walls.push({ a: [c[0], c[2]], b: [c[0], c[2]], pad: S + 1, lo: F, hi: F + h + tall, thin: true });
  });
  warm(M, lamps, .74, 26);
  for (const l of lamps) lantern(M, l, ceil, 1.6);
  return { mesh: M.mesh(), ceil: ceil - 2, photos, boards, models, bay: a => BAYS[Math.min(BAYS.length - 1, Math.max(0, Math.floor((a - s) / w)))] };
}

// 유적의 간략 모형. 바닥 가운데가 (0, 0, 0), 앞쪽이 +z이고 폭은 10 안팎. 높이를 돌려줌
const SITE = {
  dolmen(M) { // 받침돌 둘에 덮개돌, 실제의 약 1/3
    M.box(0, 0, 0, 10.6, .3, 10.6, K.earth);
    for (const x of [-1.9, 1.9]) M.block([x, 1.5, 0], [.36, .08, 0], [-.12, 1.4, 0], [0, 0, 2.5], C.stoneDark);
    M.geo(new T.CylinderGeometry(4.1, 4.5, .95, 9).scale(1, 1, .77).rotateZ(.03).translate(0, 3.25, 0), C.stone);
    return 4;
  },
  janggun(M) { // 7층 계단 돌무지무덤과 둘레의 버팀돌, 실제의 약 1/12
    for (let i = 0; i < 7; i++) { const w = 9.6 - i * 1.02; for (let j = 0; j < 3; j++) M.box(0, i * .6 + j * .2, 0, w - j * .12, .2, w - j * .12, jitter(i % 2 ? C.stone : C.stoneDark, .06)); }
    for (let k = 0; k < 4; k++) for (const x of [-3, 0, 3]) M.block(turn([x, .55, 5.05], k), turn([.45, 0, 0], k), turn([0, .62, -.2], k), turn([0, .06, .2], k), C.stoneLight);
    M.geo(new T.SphereGeometry(1.5, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, .3, 1).translate(0, 4.2, 0), K.earth);
    return 4.8;
  },
  jeongnimsa(M) { // 좁은 기단, 높은 1층, 얇고 넓은 지붕돌, 실제의 약 1/3
    M.box(0, 0, 0, 5.2, .5, 5.2, C.stoneDark); M.box(0, .5, 0, 4.3, .75, 4.3, C.stone); M.box(0, 1.25, 0, 4.7, .3, 4.7, C.stoneLight);
    let y = 1.55;
    [[3.3, 2.15, 5.5], [2.75, .62, 4.8], [2.45, .58, 4.2], [2.1, .54, 3.6], [1.75, .5, 3]].forEach(([w, h, r]) => {
      M.box(0, y, 0, w, h, w, C.stone); for (const x of [-1, 1]) for (const z of [-1, 1]) M.box(x * (w / 2 - .16), y, z * (w / 2 - .16), .4, h, .4, C.stoneLight);
      y += h; M.geo(new T.CylinderGeometry(w * .71 + .35, w * .71, .42, 4).rotateY(Math.PI / 4).translate(0, y + .21, 0), C.stoneDark); y += .42;
      const p = (x, z, d) => [x * r / 2, y + d + (Math.abs(x) === 1 && Math.abs(z) === 1 ? .16 : 0), z * r / 2], q = (w - .5) / r;
      for (let s = 0; s < 4; s++) for (const [a, b] of [[-1, -.6], [-.6, .6], [.6, 1]]) {
        const f = (x, d) => turn(p(x, 1, d), s), g = x => turn([x * q * r / 2, y + .55, q * r / 2], s);
        M.quad(f(a, 0), f(b, 0), f(b, .2), f(a, .2), C.stoneLight); M.quad(f(a, .2), f(b, .2), g(b), g(a), C.stone); M.tri(f(b, 0), f(a, 0), [0, y, 0], C.stoneDark);
      }
      y += .55;
    });
    M.box(0, y - .1, 0, .9, .5, .9, C.stoneDark);
    return y + .5;
  },
  jisan(M) { // 산등성이를 따라 늘어선 봉분
    M.geo(new T.SphereGeometry(5.3, 26, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, .32, .62), K.grass);
    M.box(0, 0, 0, 10.6, .25, 10.6, tint(K.grass, .88));
    for (const [x, z, r] of [[-3.5, .2, .85], [-1.8, -.1, 1.15], [.3, .1, 1.45], [2.4, 0, 1.1], [3.9, .3, .75], [-2.6, 1.9, .6], [-.8, 2.3, .7], [1.4, 2.2, .65], [3, 1.8, .5], [-1.4, -2, .6], [1.2, -2.1, .7]]) {
      const h = Math.max(.1, 1.7 * Math.sqrt(Math.max(0, 1 - (x / 5.3) ** 2 - (z / 3.29) ** 2)) - .15);
      M.geo(new T.SphereGeometry(r, 16, 7, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, .85, 1).translate(x, h, z), jitter(tint(K.grass, 1.1), .05));
    }
    return 3;
  },
  cheomseongdae(M) { // 두 단 받침, 27단 몸통, 가운데 창, 우물 정자 돌, 실제의 약 1/3
    M.box(0, 0, 0, 6.8, .4, 6.8, C.stoneDark); M.box(0, .4, 0, 6.4, .4, 6.4, C.stone);
    const R = t => 1.75 + 1.35 * Math.pow(1 - t, 1.35), H = 10.1, n = 27;
    for (let i = 0; i < n; i++) M.cyl(0, .8 + H * i / n, 0, R((i + .85) / n), R(i / n), H / n, jitter(tint(C.stone, i % 2 ? .97 : .9), .02), 28);
    const y = .8 + H * 13.5 / n, r = R(.5); M.box(0, y - .7, r - .15, 1.7, 1.5, .5, C.stoneLight); M.box(0, y - .5, r + .04, 1.15, 1.15, .3, C.woodDark);
    for (let k = 0; k < 2; k++) for (const x of [-1, 1]) { M.block([k ? 0 : x, .8 + H + .2 + k * .4, k ? x : 0], [k ? 1.75 : .22, 0, 0], [0, .2, 0], [0, 0, k ? .22 : 1.75], C.stoneLight); }
    return 12;
  },
};

// 글 판: 나라 소개와 사료를 그림 한 장에 모아 그림
function boardMesh(shows) {
  const cw = 750, ch = 500, cols = 4, cv = document.createElement('canvas'); cv.width = cols * cw; cv.height = Math.ceil(shows.length / cols) * ch;
  const g = cv.getContext('2d');
  const wrap = (text, x, y, w, lh, max, by = ' ') => { // 낱말마다(한문은 글자마다) 줄을 바꾸고, 다음 줄의 y를 돌려줌
    let line = '', n = 0; const words = by ? text.split(by) : [...text];
    for (let i = 0; i <= words.length; i++) {
      const next = i < words.length ? line + (line && by) + words[i] : null;
      if (next !== null && (g.measureText(next).width <= w || !line)) { line = next; continue; }
      if (++n === max && next !== null) { g.fillText(line.replace(/.$/, '…'), x, y); return y + lh; }
      g.fillText(line, x, y); y += lh; line = words[i] ?? '';
    }
    return y;
  };
  return faces(shows.map(({ x, y, z, n, item: it }, i) => {
    const X = i % cols * cw, Y = Math.floor(i / cols) * ch, L = X + 36, W = cw - 72;
    g.fillStyle = '#f7f1e3'; g.fillRect(X, Y, cw, ch); g.fillStyle = '#8a5a2b'; g.fillRect(X, Y, cw, 78);
    g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillStyle = '#fff'; g.font = '700 38px ' + FONT; g.fillText(it.inscr ? it.title : it.name, L, Y + 41);
    g.textAlign = 'right'; g.font = '500 24px ' + FONT; g.fillText(it.when, X + cw - 36, Y + 42); g.textAlign = 'left'; g.fillStyle = '#2a2723';
    if (it.inscr) {
      g.font = '700 30px ' + FONT; let q = wrap(it.name, L, Y + 112, W, 38, 1);
      g.fillStyle = '#7a3b1d'; g.font = '500 38px "Noto Serif CJK KR","Noto Serif KR",Batang,serif'; q = wrap(it.inscr.orig, L, q + 14, W, 52, 3, '');
      g.fillStyle = '#2a2723'; g.font = '500 31px ' + FONT; wrap(it.inscr.ko, L, q + 10, W, 43, 4);
    } else {
      g.font = '500 31px ' + FONT; let q = wrap(it.board, L, Y + 114, W, 43, 3) + 4;
      for (const [when, what] of it.years) { g.font = '700 28px ' + FONT; g.fillStyle = '#8a5a2b'; g.fillText(when, L, q + 8); g.font = '500 28px ' + FONT; g.fillStyle = '#2a2723'; g.fillText(what, L + 214, q + 8, W - 214); q += 46; }
    }
    cite(g, it.inscr ? '출처: ' + it.inscr.where : /encykorea/.test(it.src) ? '출처: 한국민족문화대백과사전' : '출처 확인 필요', X + cw - 24, Y + ch - 18, cw - 48, 20, '#6b6152');
    return { c: [x, y, z], n, w: BW, h: BH, uv: [X / cv.width, 1 - (Y + ch) / cv.height, (X + cw) / cv.width, 1 - Y / cv.height] };
  }), new T.MeshBasicMaterial({ map: picture(cv) }));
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
  const cols = 3, cw = 512, ch = 96, rows = Math.ceil(list.length / cols), cv = document.createElement('canvas');
  cv.width = cols * cw; cv.height = rows * ch;
  const g = cv.getContext('2d'), quads = list.map((s, i) => {
    const x = i % cols * cw, y = Math.floor(i / cols) * ch;
    g.font = '700 58px ' + FONT;
    const w = Math.min(cw - 8, Math.max(150, g.measureText(s.text).width + 64));
    g.fillStyle = '#5b4336'; g.fillRect(x, y, w, ch - 4); g.fillStyle = '#23302d'; g.fillRect(x + 7, y + 7, w - 14, ch - 18);
    g.fillStyle = '#f3ecdb'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s.text, x + w / 2, y + ch / 2, w - 40);
    return { c: s.p, n: s.n, w: s.h * w / (ch - 4), h: s.h, uv: [x / cv.width, 1 - (y + ch - 4) / cv.height, (x + w) / cv.width, 1 - y / cv.height] };
  });
  return faces(quads, new T.MeshLambertMaterial({ map: picture(cv), emissive: 0x2a2a28 }));
}

export function interior(rooms, items = [], nations = []) {
  const walls = [], plaques = [], group = new T.Group(), plans = {}, doors = [];
  const seg = (a, b, pad, lo, hi, more) => walls.push({ a: [a[0], a[a.length - 1]], b: [b[0], b[b.length - 1]], pad, lo, hi, ...more });
  const arc = (r, a1, a2, n, ...rest) => { for (let i = 0; i < n; i++) seg(polar(r, 0, a1 + (a2 - a1) * i / n), polar(r, 0, a1 + (a2 - a1) * (i + 1) / n), ...rest); };
  // 문간: 양쪽 문설주와 문 윗벽만 막음
  const gate = (A, B, y0, y1, pad, hi, leaf) => { // leaf: 앞으로 열린 문짝이 있음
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
          if (room.id === 'lobby' || room.id === 'ancient' || (open && i === mid)) { // 안으로 들인 벽: 시점이 벽 뒤로 빠지지 않게 함
            const P = inward(at(i), sgn), Q = inward(at(i + 1), sgn);
            if (Math.abs(i - mid) <= open[sgn > 0 ? 'out' : 'in']) gate(P, Q, F, plan.y(1), .6, hi); else seg(P, Q, .6, 0, hi);
          }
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
      const W = TW - INSET, P = turn([-W + W * 2 / 7 * k, 0, W], s), Q = turn([-W + W * 2 / 7 * (k + 1), 0, W], s);
      if (k === 3) { gate(A, B, TF, TBEAM, .4, 60); gate(P, Q, TF, TBEAM, .4, 60); } else { seg(A, B, 1.2, 0, 60); seg(P, Q, .9, 0, 60); }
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

  const halls = { lobby: lobby(plans.lobby, walls), joseon: passage(plans.joseon, walls), museum: towerHall(walls, items), ancient: ancientHall(plans.ancient, walls, nations, items, plaques) }, old = halls.ancient;
  const framed = [...halls.museum.shows, ...old.photos], shows = [...framed, ...old.boards, ...old.models.map(m => m.show)];
  for (const era in SIDE) { const s = SIDE[era], n = turn([0, 0, -1], s); plaques.push({ text: HALLS[era], p: turn([0, TF + 14.2, TW - INSET - 1.6], s), n: [n[0], n[2]], h: 2.3 }); }
  for (const s of framed) plaques.push({ text: s.item.short || s.item.name, p: s.label, n: s.n, h: 1.1 });
  const pics = photos(framed), boards = boardMesh(old.boards), hits = new Map([[pics.mesh, framed], [boards, old.boards], ...old.models.map(m => [m.mesh, [m.show]])]);
  const inY = F + (plans.lobby.y(1) - F) * .91;
  plaques.push({ text: '회랑·전시관 가는 길', p: [0, inY, plans.lobby.ri + INSET + 1.8], n: [0, 1], h: 4.6 }, { text: '나가는 문', p: [0, inY, plans.lobby.ro - INSET - 1.8], n: [0, -1], h: 4.6 });
  group.add(halls.lobby.mesh, halls.joseon.mesh, halls.museum.mesh, old.mesh, stoneLamps(walls), signs(plaques), ...hits.keys());

  // ── 바닥 높이 ──
  const ramp = (v, a, b, ya, yb) => ya + (yb - ya) * Math.min(1, Math.max(0, (v - a) / (b - a)));
  const north = (x, z) => Math.atan2(x, -z) * 180 / Math.PI; // 북쪽에서 잰 각(-180~180)
  const inWing = (id, r, x, z) => { const p = plans[id]; if (id === 'ancient') return z < 0 && r > p.ri - 9 && r < p.ro + 9 && Math.abs(north(x, z)) < (r > p.ri && r < p.ro ? 60 : 6) ? p : null; return z > 0 && r > p.ri - 9 && r < p.ro + 9 && Math.abs(Math.atan2(x, z)) < (id === 'lobby' ? 14.4 : 6) * Math.PI / 180 ? p : null; };
  function floorAt(x, z) {
    const r = Math.hypot(x, z), ax = Math.abs(x), az = Math.abs(z), m = Math.max(ax, az), o = Math.min(ax, az);
    if (m <= 52) return TF;
    if (m < 68 && o < 9) return ramp(m, 53, 67, TF, Y0);
    if (z > 309 && z < 340 && ax < 30) return ramp(z, 311, 330, Y0, 1.4);
    if (r < 311) {
      const p = inWing('lobby', r, x, z) || inWing('joseon', r, x, z) || inWing('ancient', r, x, z); if (!p) return Y0;
      return r < p.ri ? ramp(r, p.ri - 7, p.ri - 2.6, Y0, F) : ramp(r, p.ro + 2.6, p.ro + 7, F, Y0);
    }
    if (ax < 46 && Math.abs(z - 371) < 17) return ramp(Math.abs(z - 371), 12, 16, 2, 1.6);
    return ax < 17 && z > 380 ? 1.75 : ax < 20 && z > 330 ? 1.4 : r < 371 ? .5 : 0;
  }

  // ── 지금 있는 곳 ──
  function placeAt(x, z) {
    const r = Math.hypot(x, z), a = (Math.atan2(x, -z) * 180 / Math.PI + 360) % 360;
    const has = p => { const s = (p.a1 + 360) % 360, e = (p.a2 + 360) % 360 || 360; return s < e ? a >= s && a < e : a >= s || a < e; };
    if (Math.max(Math.abs(x), Math.abs(z)) < TW) return { id: 'museum', zone: 'museum', name: '중정 전시관 1층', ceil: halls.museum.ceil };
    if (r < plans.joseon.ri) return { id: 'court', name: '중정' };
    const room = ring => rooms.find(q => q.ring === ring && has(q)), jo = plans.joseon, lo = plans.lobby;
    const deg = north(x, z); if (r < jo.ro && Math.abs(deg) < 60) { const [id, name] = old.bay(deg); return { id: 'ancient', zone: 'ancient-' + id, name: `고대관 · ${name}`, ceil: old.ceil }; }
    if (r < jo.ro) return { id: 'joseon', name: '조선관 통로', ceil: halls.joseon.ceil };
    if (r <= lo.ri) return { id: 'cloister', name: `회랑 · ${room(r < 168 ? 'i' : 'o').name} 앞` };
    if (r < lo.ro && Math.abs(Math.atan2(x, z)) < .26) return { id: 'lobby', name: '정문·로비', ceil: halls.lobby.ceil };
    if (r < 311) return { id: 'terrace', name: '연구소 기단 위' };
    return z > 371 ? { id: 'outside', name: '정문 앞' } : { id: 'yard', name: '앞마당' };
  }
  const nearDoor = (x, z) => doors.find(q => Math.hypot(q.x - x, q.z - z) < 13);
  // 같은 칸에서 바로 앞에 선 전시품. 여럿이면 바라보는 쪽(yaw)을 고름
  function nearShow(x, z, yaw, zone) {
    let best = null, low = Infinity;
    if (zone) for (const s of shows) if (s.zone === zone) {
      const dx = s.x - x, dz = s.z - z, l = Math.hypot(dx, dz), q = Math.max(0, l - (s.size || 0)); if (q > 11.5) continue;
      const score = q * (1.7 - (Math.sin(yaw) * dx - Math.cos(yaw) * dz) / (l || 1)); if (score < low) { low = score; best = s; }
    }
    return best;
  }
  return { group, walls, floorAt, placeAt, nearDoor, nearShow, halls, shows, pics, hits };
}
