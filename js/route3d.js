// 걸어 보기의 길 찾기: 벽 자료로 바닥을 잘게 나눈 칸 지도를 만들고, 누른 곳까지 벽을 돌아가는 길을 찾습니다.
const S = 1.5, X = 249, Z0 = 249, W = X * 2 + 1, H = Z0 + 374 + 1; // 칸 크기, x는 -X~X칸, z는 -Z0~374칸(정문 앞 길까지)

export function router(walls, floorAt, radius, start) {
  const open = new Uint8Array(W * H).fill(1), at = (i, j) => j * W + i;
  const cell = (x, z) => [Math.round(x / S) + X, Math.round(z / S) + Z0], spot = k => [(k % W - X) * S, (Math.floor(k / W) - Z0) * S];
  for (const w of walls) {
    if (w.lintel) continue;
    const m = w.pad + radius + .15, [ax, az] = w.a, [bx, bz] = w.b, dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz;
    const [i0, j0] = cell(Math.min(ax, bx) - m, Math.min(az, bz) - m), [i1, j1] = cell(Math.max(ax, bx) + m, Math.max(az, bz) + m);
    for (let j = Math.max(0, j0); j <= Math.min(H - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(W - 1, i1); i++) {
      const k = at(i, j); if (!open[k]) continue;
      const [x, z] = spot(k), t = l ? Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / l)) : 0;
      if (Math.hypot(x - ax - dx * t, z - az - dz * t) >= m) continue;
      if (!w.edge) { const y = floorAt(x, z); if (w.hi < y + 1 || w.lo > y + 6) continue; }
      open[k] = 0;
    }
  }
  // 정문 앞은 길 폭만큼만, 그리고 걸어서 닿을 수 있는 칸만 남김
  for (let k = 0; k < W * H; k++) { const [x, z] = spot(k); if (z > 371 && (Math.abs(x) > 64 || z > 558)) open[k] = 0; }
  const near = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  const steps = (k, fn) => {
    const i = k % W, j = (k - i) / W;
    for (const [a, b] of near) {
      const p = i + a, q = j + b; if (p < 0 || q < 0 || p >= W || q >= H || !open[at(p, q)]) continue;
      if (a && b && !(open[at(p, j)] && open[at(i, q)])) continue; // 모서리를 가로지르지 않음
      fn(at(p, q), a && b ? 1.414 : 1);
    }
  };
  const seen = new Uint8Array(W * H), stack = [at(...cell(...start))]; seen[stack[0]] = 1;
  while (stack.length) steps(stack.pop(), n => { if (!seen[n]) { seen[n] = 1; stack.push(n); } });
  open.set(seen);

  // 가장 가까운 걸을 수 있는 칸
  function nearest(x, z, reach) {
    const [i, j] = cell(x, z), r = Math.ceil(reach / S); let best = -1, low = Infinity;
    for (let b = Math.max(0, j - r); b <= Math.min(H - 1, j + r); b++) for (let a = Math.max(0, i - r); a <= Math.min(W - 1, i + r); a++) {
      if (!open[at(a, b)]) continue; const d = Math.hypot(a - i, b - j); if (d <= r && d < low) { low = d; best = at(a, b); }
    }
    return best;
  }
  const clear = (a, b) => { // 두 점 사이가 곧장 트였는지
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (S * .4));
    for (let i = 0; i <= n; i++) if (!open[at(...cell(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n))]) return false;
    return true;
  };

  // (x, z)에서 (tx, tz)까지 꺾이는 점들. 갈 수 없으면 null
  return function find(x, z, tx, tz) {
    const from = nearest(x, z, 8), to = nearest(tx, tz, 14); if (from < 0 || to < 0) return null;
    const goal = spot(to), h = k => { const [a, b] = spot(k); return Math.hypot(a - goal[0], b - goal[1]) / S; };
    const cost = new Float32Array(W * H).fill(Infinity), prev = new Int32Array(W * H).fill(-1), heap = [[h(from), from]]; cost[from] = 0;
    const push = v => { let i = heap.push(v) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= v[0]) break; heap[i] = heap[p]; i = p; } heap[i] = v; };
    const pop = () => {
      const top = heap[0], v = heap.pop(); if (!heap.length) return top;
      let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= v[0]) break; heap[i] = heap[c]; i = c; }
      heap[i] = v; return top;
    };
    while (heap.length) {
      const [f, k] = pop(); if (k === to) break;
      if (f > cost[k] + h(k) + 1e-3) continue; // 더 짧은 길이 이미 나온 칸
      steps(k, (n, d) => { const c = cost[k] + d; if (c < cost[n] - 1e-4) { cost[n] = c; prev[n] = k; push([c + h(n), n]); } });
    }
    const raw = []; for (let k = to; k >= 0; k = prev[k]) raw.push(spot(k));
    raw.reverse();
    const out = []; let i = 0; // 곧장 갈 수 있는 곳은 한 번에
    while (i < raw.length - 1) { let j = raw.length - 1; while (j > i + 1 && !clear(raw[i], raw[j])) j = j - i > 40 ? j - 8 : j - 1; out.push(raw[j]); i = j; }
    return out.length ? out : [goal];
  };
}
