// 연구소 건물 모형: 시대관 고리, 바깥 고리, 가운데 9층 목탑을 코드로 짓습니다.
// 1단위는 약 0.264m입니다(탑 1층 한 변 약 22m, 전체 높이 약 80m).
// 탑은 황룡사 9층 목탑을 모티브로 삼았습니다. 9개 층, 정사각형 평면, 1층 한 변 7칸은 기록을 따랐고
// 지붕 곡선, 층별 비율, 공포, 상륜부는 추정입니다.
// 방 하나를 점 색을 입힌 메시 하나로 합쳐 휴대폰에서도 가볍게 그립니다.
import * as T from './vendor/three-lite.js';

export const Y0 = 10; // 기단 윗면 높이
const rad = Math.PI / 180;

export const C = Object.fromEntries(Object.entries({
  tile: 0x656b69, rib: 0x828886, ridge: 0x525856, lime: 0xd8d3c7, tileEnd: 0x8b928d,
  wood: 0x7d5844, woodDark: 0x5b4336, bracket: 0x6d8478, soffit: 0x8a7463,
  paper: 0xf3ecdb, stone: 0xc9c3b6, stoneDark: 0xa9a294, stoneLight: 0xdad5c9, pave: 0xd8d1c2,
  bronze: 0xa98d55,
}).map(([k, v]) => [k, new T.Color(v)]));
export const tint = (c, k) => new T.Color(c.r * k, c.g * k, c.b * k);

let seed = 11;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export const jitter = (c, d) => tint(c, 1 - d + rnd() * d * 2);

const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const UP = [0, 1, 0];

// 삼각형을 모아 메시 하나로 만드는 틀
export class Mason {
  constructor() { this.p = []; this.n = []; this.c = []; }
  tri(a, b, c, k, kb = k, kc = k) {
    const n = unit(cross(add(b, a, -1), add(c, a, -1)));
    this.p.push(...a, ...b, ...c);
    for (const x of [k, kb, kc]) { this.n.push(n[0], n[1], n[2]); this.c.push(x.r, x.g, x.b); }
  }
  // a, b는 아래쪽(색 k), c, d는 위쪽(색 k2)
  quad(a, b, c, d, k, k2 = k) { this.tri(a, b, c, k, k, k2); this.tri(a, c, d, k, k2, k2); }
  // 중심 o에서 세 방향 반길이 벡터로 만드는 상자
  block(o, x, y, z, k) {
    const v = (i, j, l) => add(add(add(o, x, i), y, j), z, l);
    this.quad(v(-1, -1, 1), v(1, -1, 1), v(1, 1, 1), v(-1, 1, 1), k);
    this.quad(v(1, -1, -1), v(-1, -1, -1), v(-1, 1, -1), v(1, 1, -1), k);
    this.quad(v(1, -1, 1), v(1, -1, -1), v(1, 1, -1), v(1, 1, 1), k);
    this.quad(v(-1, -1, -1), v(-1, -1, 1), v(-1, 1, 1), v(-1, 1, -1), k);
    this.quad(v(-1, 1, 1), v(1, 1, 1), v(1, 1, -1), v(-1, 1, -1), k);
    this.quad(v(-1, -1, -1), v(1, -1, -1), v(1, -1, 1), v(-1, -1, 1), k);
  }
  box(x, y, z, w, h, d, k) { this.block([x, y + h / 2, z], [w / 2, 0, 0], [0, h / 2, 0], [0, 0, d / 2], k); }
  // 두 점을 잇는 각재 (윗면이 위를 향함)
  beam(a, b, w, h, k) {
    const d = add(b, a, -1), side = unit(cross(d, UP)), up = unit(cross(side, d));
    this.block(lerp(a, b, .5), d.map(t => t / 2), up.map(t => t * h / 2), side.map(t => t * w / 2), k);
  }
  geo(g, k) {
    const s = g.index ? g.toNonIndexed() : g, p = s.attributes.position.array, n = s.attributes.normal.array;
    for (let i = 0; i < p.length; i += 3) { this.p.push(p[i], p[i + 1], p[i + 2]); this.n.push(n[i], n[i + 1], n[i + 2]); this.c.push(k.r, k.g, k.b); }
  }
  cyl(x, y, z, top, bottom, h, k, seg = 8) { this.geo(new T.CylinderGeometry(top, bottom, h, seg).translate(x, y + h / 2, z), k); }
  mesh() {
    const n = this.p.length / 3, N = new Int8Array(n * 4), K = new Uint8Array(n * 4), g = new T.BufferGeometry();
    for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) {
      N[i * 4 + j] = Math.round(this.n[i * 3 + j] * 127);
      K[i * 4 + j] = Math.round(Math.min(1, this.c[i * 3 + j]) * 255);
    }
    for (let i = 0; i < n; i++) K[i * 4 + 3] = 255;
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute('normal', new T.BufferAttribute(N, 4, true));
    g.setAttribute('color', new T.BufferAttribute(K, 4, true));
    const m = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }));
    m.castShadow = m.receiveShadow = true;
    return m;
  }
}

// 걸어 보기에서 열어 두는 문간의 치수: 기둥에서 문설주까지 m, 문지방과 문 윗선 높이 a·b
export const doorway = (len, y0, y1) => ({ m: Math.min(2.6, len * .12), a: y0, b: y0 + (y1 - y0) * .82 });

// 기둥 사이 한 칸: 벽, 하방·창방, 창호. kind가 'open'이면 문짝을 벽에 붙여 연 문간, 'wide'면 문짝을 앞으로 연 문간(문이 여럿 이어질 때), 'gap'이면 문짝 없이 뚫린 문간
export function bay(M, P, Q, y0, y1, tone, kind) {
  const len = Math.hypot(Q[0] - P[0], Q[2] - P[2]), t = unit([Q[0] - P[0], 0, Q[2] - P[2]]), out = cross(t, UP);
  const at = (x, y, o = 0) => { const p = add(add(P, t, x), out, o); return [p[0], y, p[2]]; };
  const rect = (x1, x2, a, b, o, k, k2) => M.quad(at(x1, a, o), at(x2, a, o), at(x2, b, o), at(x1, b, o), k, k2);
  const H = y1 - y0;
  if (kind === 'open' || kind === 'wide' || kind === 'gap') {
    const { m, b } = doorway(len, y0, y1);
    rect(0, m, y0, b, 0, tone, tint(tone, .8)); rect(len - m, len, y0, b, 0, tone, tint(tone, .8)); rect(0, len, b, y1, 0, tone, tint(tone, .72));
    M.beam(at(0, y1 - 1.2), at(len, y1 - 1.2), 2, 2.4, C.wood);
    M.beam(at(m, b + .4), at(len - m, b + .4), 1.6, 1.2, C.woodDark);
    for (const [x, d] of [[m, 1], [len - m, -1]]) {
      M.block(at(x, (y0 + b) / 2), t.map(v => v * .45), [0, (b - y0) / 2, 0], out.map(v => v * .8), C.woodDark);
      if (kind === 'gap') continue;
      const w = Math.min((len - m * 2) / 2, 8), z = at(x - d * .3, 0, .8), [f, b2] = kind === 'wide' ? [.97, .24] : [.3, .95], e = add(add(z, out, w * f), t, -d * w * b2);
      const leaf = (u, v, lo, hi, k, o) => { const side = kind === 'wide' ? t : out, P1 = add(lerp(z, e, u), side, o), P2 = add(lerp(z, e, v), side, o); M.quad([P1[0], lo, P1[2]], [P2[0], lo, P2[2]], [P2[0], hi, P2[2]], [P1[0], hi, P1[2]], k); };
      const lo = y0 + .4, hi = b - .3, foot = lo + (hi - lo) * .3;
      leaf(0, 1, lo, hi, C.woodDark, 0);
      for (const o of [.12, -.12]) {
        leaf(.08, .92, lo + .3, foot, C.wood, o); leaf(.08, .92, foot + .4, hi - .4, C.paper, o);
        for (const u of [.29, .5, .71]) leaf(u - .02, u + .02, foot + .4, hi - .4, C.woodDark, o * 1.8);
        for (const v of [.33, .66]) leaf(.08, .92, foot + (hi - foot) * v - .12, foot + (hi - foot) * v + .12, C.woodDark, o * 1.8);
      }
    }
    return;
  }
  rect(0, len, y0, y1, 0, tone, tint(tone, .72)); // 처마 밑은 조금 어둡게
  M.beam(at(0, y0 + .8), at(len, y0 + .8), 1.6, 1.6, C.wood);
  M.beam(at(0, y1 - 1.2), at(len, y1 - 1.2), 2, 2.4, C.wood);
  if (kind === 'wall') { rect(len / 2 - .4, len / 2 + .4, y0, y1, .3, C.wood); return; }
  const door = kind === 'door', m = Math.min(2.6, len * .17), a = door ? y0 + .6 : y0 + H * .24, b = y0 + H * .8;
  const x1 = m, x2 = len - m, w = x2 - x1;
  rect(x1 - .8, x2 + .8, a - .8, b + .8, .35, C.woodDark);
  rect(x1, x2, a, b, .5, C.paper, tint(C.paper, .86));
  const foot = door ? a + (b - a) * .3 : a;
  if (door) rect(x1, x2, a, foot, .6, C.wood);
  const nv = Math.max(3, Math.round(w / 2)), nh = Math.max(2, Math.round((b - foot) / 3.6));
  for (let i = 1; i < nv; i++) { const x = x1 + w * i / nv, s = i * 2 === nv ? .45 : .2; rect(x - s, x + s, foot, b, .7, C.woodDark); }
  for (let i = 1; i < nh; i++) { const y = foot + (b - foot) * i / nh; rect(x1, x2, y - .2, y + .2, .7, C.woodDark); }
  if (door) rect(x1 + w / 2 - .5, x1 + w / 2 + .5, a, b, .75, C.woodDark);
}

export function column(M, p, y0, y1, r) {
  M.cyl(p[0], y0 - .4, p[2], r * 1.5, r * 1.7, 1.2, C.stoneLight);
  M.cyl(p[0], y0, p[2], r * .9, r, y1 - y0, C.wood);
}

// 기와 줄: 지붕면 위 점들을 따라가는 도톰한 수키와
function tileRib(M, pts, side, w, k) {
  const L = [], R = [], l = [], r = [];
  for (const p of pts) {
    L.push(add(p, side, -w)); R.push(add(p, side, w));
    l.push(add(add(p, side, -w * .5), UP, w)); r.push(add(add(p, side, w * .5), UP, w));
  }
  for (let i = 0; i < pts.length - 1; i++) {
    M.quad(L[i], l[i], l[i + 1], L[i + 1], k); M.quad(l[i], r[i], r[i + 1], l[i + 1], k); M.quad(r[i], R[i], R[i + 1], r[i + 1], k);
  }
  M.quad(L[0], R[0], r[0], l[0], C.tileEnd); // 막새
}

// 맞배 기와지붕. q(r, y, a)는 (안팎 위치, 높이, 길이 방향 위치)를 공간의 점으로 바꾸는 함수라
// 둥근 고리에도 곧은 건물에도 씁니다. per(r)는 길이 방향 1만큼의 실제 길이입니다.
export function gableRoof(M, { q, per, in: rIn, out: rOut, a1, a2, y, rise, lift = 3, step, gap = 5, wallIn, wallOut, tone, big = 1 }) {
  const c = (rIn + rOut) / 2, half = 2.5 * big, S = 6, top = y + rise;
  const N = Math.max(4, Math.ceil((a2 - a1) / step)), mid = (a1 + a2) / 2, len = (a2 - a1) / 2;
  const h = (s, a) => y + rise * Math.pow(s, 1.6) + lift * (1 - s) ** 2 * Math.abs((a - mid) / len) ** 5;
  for (const [edge, ridge, wall] of [[rOut, c + half, wallOut], [rIn, c - half, wallIn]]) {
    const at = (s, a, o = 0) => q(edge + (ridge - edge) * s, h(s, a) + o, a);
    for (let i = 0; i < N; i++) {
      const s = a1 + (a2 - a1) * i / N, e = a1 + (a2 - a1) * (i + 1) / N;
      for (let j = 0; j < S; j++) M.quad(at(j / S, s), at(j / S, e), at((j + 1) / S, e), at((j + 1) / S, s), C.tile);
      M.quad(at(0, s, -1.8), at(0, e, -1.8), at(0, e), at(0, s), C.woodDark);                        // 처마 끝
      M.quad(q(wall, y, s), q(wall, y, e), at(0, e, -1.8), at(0, s, -1.8), tint(C.soffit, .7), C.soffit); // 처마 밑
    }
    const nr = Math.round((a2 - a1) * per(Math.max(edge, c)) / gap);
    for (let i = 0; i < nr; i++) {
      const a = a1 + (a2 - a1) * (i + .5) / nr, side = unit(add(q(c, 0, a + .01), q(c, 0, a), -1)), pts = [];
      for (let j = 0; j <= S - 1; j++) pts.push(at(j / (S - 1), a));
      tileRib(M, pts, side, .95, jitter(C.rib, .07));
      M.beam(q(wall, y - .9, a), at(0, a, -2.6), 1.3, 1.3, C.wood); // 서까래
    }
    // 내림마루와 박공
    for (const [e, sgn] of [[a1, 1], [a2, -1]]) {
      const a = e + sgn * 1.6 / per(c), w = e + sgn * .3 / per(c);
      for (let j = 0; j < S; j++) {
        const s = .1 + .9 * j / S, n = .1 + .9 * (j + 1) / S;
        M.beam(at(s, a, 1.3), at(n, a, 1.3), 2.4 * big, 2.6, C.ridge);
        M.quad(at(j / S, w, -4), at((j + 1) / S, w, -4), at((j + 1) / S, w), at(j / S, w), C.woodDark);
      }
      if (tone) { // 지붕 옆면의 세모 벽
        const g = e + sgn * 2 / per(c);
        for (let j = 0; j < S; j++) {
          const p = at(j / S, g, -.5), n = at((j + 1) / S, g, -.5);
          M.quad([p[0], y - 1, p[2]], [n[0], y - 1, n[2]], n, p, tone, tint(tone, .8));
        }
      }
    }
  }
  // 용마루: 양 끝이 살짝 들리고, 아래에 회를 바른 흰 띠
  const ry = a => top + 2.2 * Math.abs((a - mid) / len) ** 4;
  for (let i = 0; i < N; i++) {
    const s = a1 + (a2 - a1) * i / N, e = a1 + (a2 - a1) * (i + 1) / N;
    M.beam(q(c, ry(s) + .4, s), q(c, ry(e) + .4, e), half * 2 + .4, 2.2, C.lime);
    M.beam(q(c, ry(s) + 3, s), q(c, ry(e) + 3, e), half * 1.5, 3.2, C.ridge);
  }
  // 용마루 끝 장식
  for (const [e, sgn] of [[a1, 1], [a2, -1]]) {
    const o = q(c, ry(e), e + sgn * 1.8 / per(c)), t = unit(add(q(c, 0, e + sgn * .1), q(c, 0, e), -1)), z = cross(t, UP).map(v => v * half * .6);
    M.block(add(o, UP, 4), t.map(v => v * 1.8), [0, 4, 0], z, C.ridge);
    M.block(add(add(o, UP, 8.4), t, .7), t.map(v => v * 1.5), [t[0] * .5, 1.4, t[2] * .5], z, C.ridge);
  }
}

export const polar = (r, y, a) => [r * Math.sin(a * rad), y, -r * Math.cos(a * rad)];

// 고리 건물 한 채의 뼈대 치수. sides는 바깥벽과 안벽이고, at(i)는 i번째 기둥 자리입니다.
export function wingPlan({ r1, r2, a1, a2, h }) {
  const g = .6, ri = r1 + 5, ro = r2 - 5, y0 = Y0 + 2.4, t = Y0 + h, wt = t + 4, s = a1 + g, e = a2 - g, rows = h >= 48 ? 2 : 1, top = t - 3;
  const sides = [[ro, 1], [ri, -1]].map(([w, sgn]) => {
    let n = Math.max(3, Math.round((e - s) * rad * w / 21)); if (n % 2 === 0) n++;
    const ang = i => sgn < 0 ? s + (e - s) * i / n : e - (e - s) * i / n; // 바깥을 보고 왼쪽에서 오른쪽으로
    return { w, sgn, n, ang, at: i => polar(w, 0, ang(i)) };
  });
  return { ri, ro, y0, wt, s, e, rows, top, y: k => y0 + (top - y0) * k / rows, sides };
}

// 고리 건물 한 채. open은 걸어 보기에서 활짝 여는 문입니다: { out: 바깥벽 가운데에서 좌우 몇 칸, in: 안벽 }
function wing({ r1, r2, a1, a2, h, rise, tone, front, open }) {
  const M = new Mason(), { ri, ro, y0, wt, s, e, rows, top, y, sides } = wingPlan({ r1, r2, a1, a2, h });
  const n0 = Math.max(6, Math.ceil((e - s) / 3));
  for (let i = 0; i < n0; i++) { // 낮은 기단
    const a = s + (e - s) * i / n0, b = s + (e - s) * (i + 1) / n0;
    for (const [w, d] of [[ro, 2.6], [ri, -2.6]]) {
      M.quad(polar(w + d, Y0, a), polar(w + d, Y0, b), polar(w + d, y0, b), polar(w + d, y0, a), jitter(C.stoneDark, .06));
      M.quad(polar(w + d, y0, a), polar(w + d, y0, b), polar(w, y0, b), polar(w, y0, a), C.stoneLight);
    }
  }
  for (const { sgn, n, ang, at: P } of sides) {
    const opened = open ? open[sgn > 0 ? 'out' : 'in'] : -1;
    for (let i = 0; i < n; i++) {
      const A = P(i), B = P(i + 1), off = Math.abs(i - (n - 1) / 2), mid = off === 0;
      for (let k = 0; k < rows; k++) bay(M, A, B, y(k), y(k + 1), tone, k === 0 && off <= opened ? (opened ? 'wide' : 'open') : k === 0 && (mid || (front && sgn > 0 && off <= 1)) ? 'door' : 'window');
      M.quad([A[0], top, A[2]], [B[0], top, B[2]], [B[0], wt, B[2]], [A[0], wt, A[2]], C.bracket, tint(C.bracket, .7));
    }
    for (let i = 0; i <= n; i++) {
      const p = P(i), a = ang(i), o = polar(sgn, 0, a), z = polar(1, 0, a + 90);
      column(M, p, y0, top, 1.5);
      M.block([p[0] + o[0] * 1.4, top + 1, p[2] + o[2] * 1.4], z.map(v => v * 2), [0, 1, 0], o.map(v => v * 1.8), C.bracket);
      M.block([p[0] + o[0] * 2.4, top + 3, p[2] + o[2] * 2.4], z.map(v => v * 3.2), [0, 1, 0], o.map(v => v * 3), C.wood);
    }
  }
  for (const a of [s, e]) { // 옆벽
    M.quad(polar(ri, Y0, a), polar(ro, Y0, a), polar(ro, wt, a), polar(ri, wt, a), tone, tint(tone, .8));
    const d = a === s ? -.12 : .12;
    for (const yy of [y0 + 1, top - 1]) M.beam(polar(ri, yy, a + d), polar(ro, yy, a + d), 1, 2, C.wood);
  }
  gableRoof(M, { q: polar, per: r => r * rad, in: r1 - 3, out: r2 + 5, a1: a1 + .2, a2: a2 - .2, y: wt, rise: rise - 4, step: 2.5, wallIn: ri, wallOut: ro, tone });
  return M.mesh();
}

// 정사각형 평면의 네 면을 돌려 가며 만듦
export const turn = (p, s) => s === 0 ? p : s === 1 ? [p[2], p[1], -p[0]] : s === 2 ? [-p[0], p[1], -p[2]] : [-p[2], p[1], p[0]];

function towerRoof(M, y, w, e, top, rise, lift) {
  const S = 6, h = (x, z) => { const s = (e - z) / (e - top); return y + 1.4 + rise * Math.pow(Math.max(0, s), 1.35) + lift * (1 - s) ** 2 * Math.abs(x / z) ** 3.2; };
  const under = (x, z) => y + 2.4 - 2.9 * (z - w) / (e - w) + lift * ((z - w) / (e - w)) ** 2 * Math.abs(x / z) ** 3.2;
  const U = 14;
  for (let s = 0; s < 4; s++) {
    const at = (u, j) => { const z = e + (top - e) * j / S; return turn([z * u, h(z * u, z), z], s); };
    const un = (u, z) => turn([z * u, under(z * u, z), z], s);
    for (let i = 0; i < U; i++) {
      const a = -1 + 2 * i / U, b = -1 + 2 * (i + 1) / U;
      for (let j = 0; j < S; j++) M.quad(at(a, j), at(b, j), at(b, j + 1), at(a, j + 1), C.tile);
      M.quad(un(a, e), un(b, e), at(b, 0), at(a, 0), C.woodDark);
      M.quad(un(a, w), un(b, w), un(b, e), un(a, e), tint(C.soffit, .65), C.soffit);
    }
    const side = turn([1, 0, 0], s), n = Math.round(e * 2 / 3.3);
    for (let i = 0; i < n; i++) {
      const x = -e + 2 * e * (i + .5) / n, z1 = Math.max(top, Math.abs(x)), pts = [];
      for (let j = 0; j <= 4; j++) { const z = e + (z1 - e) * j / 4; pts.push(turn([x, h(x, z), z], s)); }
      if (e - z1 > 1) tileRib(M, pts, side, .7, jitter(C.rib, .06));
      const z0 = Math.max(w, Math.abs(x));
      if (e - z0 > 2) M.beam(turn([x, under(x, z0) - .5, z0], s), turn([x, under(x, e) - .4, e - .4], s), 1, 1, C.wood);
    }
    for (let j = 0; j < S; j++) M.beam(add(at(1, j), UP, .9), add(at(1, j + 1), UP, .9), 2.2, 2.4, C.ridge); // 추녀마루
    const c = at(1, 0);
    M.block(add(c, UP, 2.4), turn([1.3, .6, 1.3], s), [0, 1.8, 0], turn([.9, 0, -.9], s), C.ridge);
    M.cyl(c[0] * .985, c[1] - 6, c[2] * .985, .5, 1.1, 2.4, C.bronze, 6); // 풍탁
    M.beam(add(c, UP, -3.6), [c[0] * .985 + .01, c[1] - 1, c[2] * .985], .3, .3, C.bronze);
  }
}

function tower(tone, open) {
  const M = new Mason();
  // 2단 석조 기단과 네 방향 계단
  for (const [half, y, h] of [[57, Y0, 5], [52, Y0 + 5, 4]]) {
    M.box(0, y, 0, half * 2 - 2, h - 1, half * 2 - 2, C.stoneDark);
    M.box(0, y + h - 1.2, 0, half * 2, 1.2, half * 2, C.stoneLight);
    for (let s = 0; s < 4; s++) for (let i = 0; i <= 10; i++) {
      const p = turn([-half + 2 + (half * 2 - 4) * i / 10, y + (h - 1) / 2, half - .8], s);
      M.block(p, [.9, 0, 0], [0, (h - 1) / 2, 0], [0, 0, .9], C.stone);
    }
  }
  for (let s = 0; s < 4; s++) {
    for (let i = 0; i < 6; i++) {
      const hh = 9 - i * 1.5, z = 52 + i * 2.6;
      M.block(turn([0, Y0 + hh / 2, z], s), turn([8, 0, 0], s), [0, hh / 2, 0], turn([0, 0, 1.4], s), i % 2 ? C.stone : C.stoneLight);
    }
    for (const x of [-9, 9]) M.beam(turn([x, Y0 + 8.6, 52], s), turn([x, Y0 + .6, 68], s), 1.8, 1.8, C.stoneDark);
  }
  let y = Y0 + 9, ground = 0;
  for (let i = 0; i < 9; i++) {
    const w = 42 - i * 2.75, nw = i < 8 ? w - 2.75 : 2, h = 17 - i * .75, r = i < 8 ? 10 - i * .3 : 17;
    if (i) { // 난간을 두른 툇마루
      M.box(0, y, 0, w * 2 + 6, 1.4, w * 2 + 6, C.wood);
      const b = w + 2.5;
      for (let s = 0; s < 4; s++) {
        for (const yy of [2.6, 4.4]) M.beam(turn([-b, y + yy, b], s), turn([b, y + yy, b], s), .6, .6, C.woodDark);
        for (let k = 0; k < 14; k++) M.beam(turn([-b + b * 2 * k / 14, y + 1.4, b], s), turn([-b + b * 2 * k / 14 + .01, y + 5, b], s), .6, .6, C.woodDark);
      }
      y += 1.4;
    }
    const y1 = y + h + (i ? .6 : 0), beam = y1 - 4.4, d = w * 2 / 7;
    for (let s = 0; s < 4; s++) {
      for (let k = 0; k < 7; k++) {
        const off = Math.abs(k - 3), A = turn([-w + d * k, 0, w], s), B = turn([-w + d * (k + 1), 0, w], s);
        bay(M, A, B, y, beam, tone, open && !i && off === 0 ? 'open' : off === 0 ? 'door' : i && off === 3 ? 'wall' : 'window');
        M.quad([A[0], beam, A[2]], [B[0], beam, B[2]], [B[0], y1 + 2.4, B[2]], [A[0], y1 + 2.4, A[2]], C.bracket, tint(C.bracket, .65));
        column(M, A, y, beam, 1.25 - i * .04);
      }
      for (let k = 0; k <= 7; k++) { // 공포
        const x = -w + d * k, dir = v => turn(v, s);
        M.block(dir([x, beam + .9, w + 1.2]), dir([1.4, 0, 0]), [0, .8, 0], dir([0, 0, 1.6]), C.wood);
        M.block(dir([x, beam + 2.5, w + 2]), dir([2.4, 0, 0]), [0, .7, 0], dir([0, 0, 2.6]), C.bracket);
        M.block(dir([x, beam + 4, w + 3]), dir([3.2, 0, 0]), [0, .7, 0], dir([0, 0, 3.8]), C.wood);
      }
    }
    y = y1;
    towerRoof(M, y, w, w + 14 - i * .55, i < 8 ? nw + 3 : 3, r, 5 - i * .2);
    y += r + 1;
    if (!i) ground = M.p.length / 3;
  }
  // 상륜부: 노반, 복발, 앙화, 보륜 아홉, 보개, 보주
  const b = C.bronze, ball = (r, yy) => M.geo(new T.SphereGeometry(r, 16, 10).translate(0, yy, 0), b);
  M.box(0, y - 1, 0, 11, 4, 11, C.stoneDark); M.box(0, y + 2.6, 0, 13, 1.2, 13, b);
  M.geo(new T.SphereGeometry(4.6, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, y + 3.8, 0), b);
  M.cyl(0, y + 7.6, 0, 5, 2.2, 2.2, b, 16);
  M.cyl(0, y, 0, .8, 1.2, 55, b);
  for (let i = 0; i < 9; i++) { const r = 5.2 - i * .38; M.cyl(0, y + 11.4 + i * 3.4, 0, r, r, .9, b, 20); M.cyl(0, y + 12.3 + i * 3.4, 0, r * .45, r * .45, .7, b, 12); }
  M.cyl(0, y + 42.4, 0, .8, 4.2, 2.4, b, 16);
  for (let i = 0; i < 4; i++) { const t = i * Math.PI / 4; M.block([0, y + 47.4, 0], [Math.cos(t) * 2.6, 0, Math.sin(t) * 2.6], [0, 1.6, 0], [-Math.sin(t) * .2, 0, Math.cos(t) * .2], b); }
  ball(1.7, y + 51.4); ball(2.2, y + 55.4);
  M.geo(new T.ConeGeometry(1.1, 3, 12).translate(0, y + 58.4, 0), b);
  const m = M.mesh(); m.userData.ground = ground; // 기단과 1층까지의 꼭짓점 수(탑 안에서는 여기까지만 그림)
  return m;
}

// 둥근 큰 기단: 돌을 두 단으로 쌓고 남쪽에 계단
function plinth() {
  const M = new Mason(), n = 120;
  for (let i = 0; i < n; i++) {
    const a = 360 * i / n, b = 360 * (i + 1) / n;
    for (let k = 0; k < 2; k++) {
      const o = k * 1.5, r = 311 - k * 1.5, y = k * 4.3;
      M.quad(polar(r, y, a + o), polar(r, y, b + o), polar(r - .8, y + 4.2, b + o), polar(r - .8, y + 4.2, a + o), jitter(C.stone, .09));
      M.quad(polar(r - .8, y + 4.2, a + o), polar(r - .8, y + 4.2, b + o), polar(r - 3, y + 4.3, b + o), polar(r - 3, y + 4.3, a + o), C.stoneDark);
    }
    M.quad(polar(311, 8.6, a), polar(311, 8.6, b), polar(311, Y0, b), polar(311, Y0, a), C.stoneLight);
    const rings = [[0, 88, C.pave], [88, 158, C.stone], [158, 178, C.pave], [178, 300, C.stone], [300, 311, C.stoneLight]];
    for (const [r1, r2, c] of rings) M.quad(polar(r1, Y0, a), polar(r2, Y0, a), polar(r2, Y0, b), polar(r1, Y0, b), jitter(c, .02));
  }
  for (let i = 0; i < 6; i++) { const h = Y0 - i * 1.65; M.box(0, 0, 311 + i * 3.4, 56, h, 3.6, i % 2 ? C.stone : C.stoneLight); }
  for (const x of [-30, 30]) M.beam([x, Y0 - .4, 309], [x, .8, 332], 4, 3, C.stoneDark);
  return M.mesh();
}

// 기와를 얹은 돌담 (남쪽 정문 자리만 비움)
export function stoneWall(r, gateHalf) {
  const M = new Mason(), n = 260, open = Math.asin(gateHalf / r) / rad, a0 = 180 + open, span = 360 - open * 2;
  for (let k = 0; k < 4; k++) for (let i = 0; i < n; i++) {
    const o = k % 2 ? .5 : 0, a = a0 + span * Math.min(n, i + o) / n, b = a0 + span * Math.min(n, i + 1 + o) / n - .12, y = k * 3.6;
    for (const w of [r + 4 - k * .2, r - 4 + k * .2]) M.quad(polar(w, y, a), polar(w, y, b), polar(w, y + 3.3, b), polar(w, y + 3.3, a), jitter(C.stone, .16));
  }
  for (let i = 0; i < 120; i++) { // 돌 사이 줄눈으로 보이는 속벽
    const a = a0 + span * i / 120, b = a0 + span * (i + 1) / 120;
    for (const w of [r + 2.9, r - 2.9]) M.quad(polar(w, 0, a), polar(w, 0, b), polar(w, 15, b), polar(w, 15, a), C.stoneDark);
  }
  for (const a of [a0, a0 + span]) M.quad(polar(r - 4, 0, a), polar(r + 4, 0, a), polar(r + 4, 15, a), polar(r - 4, 15, a), C.stone);
  gableRoof(M, { q: polar, per: x => x * rad, in: r - 6.5, out: r + 6.5, a1: a0, a2: a0 + span, y: 15, rise: 4, lift: 0, step: 3, gap: 6, wallIn: r - 3, wallOut: r + 3, big: .5 });
  return M.mesh();
}

// 정문: 세 칸 솟을대문
export function mainGate(z) {
  const M = new Mason(), q = (r, y, a) => [a, y, z + r];
  M.box(0, 0, z, 92, 2, 26, C.stoneLight);
  for (const x of [-38, -14, 14, 38]) for (const d of [-7, 7]) column(M, [x, 0, z + d], 2, 38, 1.9);
  for (const d of [-7, 7]) for (const y of [30, 37]) M.beam([-40, y, z + d], [40, y, z + d], 2.2, 2.4, y > 30 ? C.wood : C.bracket);
  for (const x of [-26, 26]) for (const s of [-1, 1]) bay(M, s > 0 ? [x - 12, 0, z + .4] : [x + 12, 0, z - .4], s > 0 ? [x + 12, 0, z + .4] : [x - 12, 0, z - .4], 2, 30, C.stoneLight, 'door');
  gableRoof(M, { q, per: () => 1, in: -17, out: 17, a1: -48, a2: 48, y: 41, rise: 17, lift: 4, step: 8, gap: 4.6, wallIn: -7, wallOut: 7, tone: C.stoneLight, big: .8 });
  return M.mesh();
}

// 건물 전체. rooms는 [{ id, ring: 'c'|'i'|'o', a1, a2, zone }], tones는 구역별 벽 색입니다.
// open은 문을 열어 둘 방입니다(걸어 보기에서만 씀). 예: { museum: true, lobby: { out: 1, in: 0 } }
const SIZE = { ops: [56, 34], era: [64, 28], lab: [42, 30], sup: [34, 28], lobby: [58, 38] };
export function wingSize({ id, ring, a1, a2, zone }) {
  const [h, rise] = SIZE[id] || SIZE[zone], [r1, r2] = ring === 'i' ? [88, 158] : [178, id === 'lobby' ? 300 : 288];
  return { r1, r2, a1, a2, h, rise };
}
export function build(rooms, tones, open = {}) {
  const group = new T.Group(), meshes = {}, height = {};
  const base = plinth(); group.add(base);
  for (const room of rooms) {
    const { id, ring, zone } = room, tone = new T.Color(tones[zone]);
    if (ring === 'c') { meshes[id] = tower(tone, open[id]); height[id] = 303; } else {
      const size = wingSize(room);
      meshes[id] = wing({ ...size, tone, front: id === 'lobby', open: open[id] }); height[id] = Y0 + size.h + size.rise;
    }
    group.add(meshes[id]);
  }
  return { group, base, meshes, height };
}
