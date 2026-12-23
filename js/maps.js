// 역사지도 사료실: 시대별 지도(data/history-maps.json)와 옛 지도(data/old-maps.json)를 보여 줍니다.
// 주소 뒤 #에는 시기 id(p5, joseon1 …), 옛 지도 id(old-daedong …), 방 이름(old)이 올 수 있습니다.
import { photoText, photoHtml, textHtml } from './cite.js';

const $ = id => document.getElementById(id);
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const svg = (tag, at = {}, text) => { const n = document.createElementNS(NS, tag); for (const k in at) n.setAttribute(k, at[k]); if (text != null) n.textContent = text; return n; };
const get = async u => { const r = await fetch(u, { cache: 'no-cache' }); if (!r.ok) throw new Error(u); return r.json(); };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ── 끌기·두 손가락·휠을 함께 다루는 도우미. move(dx,dy), zoom(배율,x,y), tap(대상)
function gestures(node, { move, zoom, canDrag = () => true }) {
  const at = new Map(); let moved = 0;
  const pos = e => { const r = node.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  node.addEventListener('pointerdown', e => {
    if (!at.size) moved = 0; // 터치로 끈 뒤에는 click이 오지 않으므로 여기서 되돌림
    if (e.target.closest('.ctl, .cite')) return;
    if (e.pointerType === 'mouse' && e.button) return;
    at.set(e.pointerId, pos(e));
  });
  node.addEventListener('pointermove', e => {
    if (!at.has(e.pointerId)) return;
    const p = pos(e), old = at.get(e.pointerId), other = [...at].find(([id]) => id !== e.pointerId)?.[1];
    moved += Math.hypot(p[0] - old[0], p[1] - old[1]);
    // 누른 채 조금 흔들린 것은 누르기로 봄. 끌기로 바뀐 뒤에야 포인터를 잡아 두어 표식 누르기를 막지 않음
    if (moved > 6 && !node.hasPointerCapture(e.pointerId)) node.setPointerCapture(e.pointerId);
    if (other) {
      const a = Math.hypot(old[0] - other[0], old[1] - other[1]), b = Math.hypot(p[0] - other[0], p[1] - other[1]);
      if (a > 0) zoom(b / a, (p[0] + other[0]) / 2, (p[1] + other[1]) / 2);
      move((p[0] - old[0]) / 2, (p[1] - old[1]) / 2);
    } else if (canDrag(e)) move(p[0] - old[0], p[1] - old[1]);
    at.set(e.pointerId, p);
  });
  for (const t of ['pointerup', 'pointercancel', 'pointerleave'])
    node.addEventListener(t, e => { if (t !== 'pointerleave' || !node.hasPointerCapture(e.pointerId)) at.delete(e.pointerId); });
  node.addEventListener('click', e => { if (moved > 6) { e.stopPropagation(); e.preventDefault(); } moved = 0; }, true);
  return pos;
}

// ── 시대별 지도 ──────────────────────────────────────────
const K = 1000 / 28; // 경도 1도의 지도 좌표 크기
const px = lon => (lon - 114) * K;
const merc = lat => Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)) * 180 / Math.PI;
const TOP = merc(52), py = lat => (TOP - merc(lat)) * K;
const toPath = (c, close) => { let s = ''; for (let i = 0; i < c.length; i += 2) s += (i ? 'L' : 'M') + px(c[i]).toFixed(1) + ' ' + py(c[i + 1]).toFixed(1); return s + (close ? 'Z' : ''); };
const TYPES = { cap: '도읍', town: '고을·거점', war: '싸움터', site: '비석·유적', fort: '성·군사 거점', port: '항구' };
const SHAPE = { // 색을 가리지 못해도 구별되도록 모양을 다르게 함
  cap: 'M0-9 2.6-3 9-2.8 4 1.4 5.8 8 0 4.2-5.8 8-4 1.4-9-2.8-2.6-3Z', town: 'M-4.5 0a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0-9 0Z',
  war: 'M-6.5-4.2-4.2-6.5 0-2.3 4.2-6.5 6.5-4.2 2.3 0 6.5 4.2 4.2 6.5 0 2.3-4.2 6.5-6.5 4.2-2.3 0Z', site: 'M-4 7V-4A4 4 0 0 1 4-4V7Z',
  fort: 'M-6 6V-6H-3V-3H-1.5V-6H1.5V-3H3V-6H6V6Z', port: 'M0-7 6.5 5H-6.5Z' };
const SIDE = { 강단: ['강단사학', 'gd'], 재야: ['재야사학', 'jy'] };
let periods = [], olds = [], cur, mode = '견주기', picked = null; // mode: 견주기 | 강단 | 재야. picked: 고른 장소나 길
const panes = [];

// 지도 한 장. 견주기에서는 두 장이 같은 자리를 함께 비춥니다.
function makePane(n) {
  const root = $('pane' + n), box = root.querySelector('.mapbox'), map = root.querySelector('svg');
  const P = { root, box, map, view: null, W: 0, H: 0, V: { k: 1, x: 0, y: 0 }, home: 1 };
  const layer = P.layer = { land: svg('g'), terr: svg('g', { 'clip-path': `url(#onland${n})` }), water: svg('g'), route: svg('g'), text: svg('g'), mark: svg('g') };
  const world = svg('g');

  P.base = base => {
    const d = base.land.map(c => toPath(c, true)).join('');
    const defs = svg('defs'), clip = svg('clipPath', { id: 'onland' + n });
    clip.append(svg('path', { d })); defs.append(clip);
    layer.land.append(svg('path', { d, class: 'land' }));
    for (const c of base.lakes) layer.water.append(svg('path', { d: toPath(c, true), class: 'lake' }));
    layer.water.append(svg('path', { d: base.rivers.map(r => toPath(r[1])).join(''), class: 'river' }));
    world.append(layer.land, layer.terr, layer.water, layer.route);
    map.append(defs, world, layer.text, layer.mark);
  };
  P.screen = (lon, lat) => [px(lon) * P.V.k + P.V.x, py(lat) * P.V.k + P.V.y];
  P.fit = () => {
    if (!cur || !P.W) return;
    const [a, b, c, d] = cur.view, x = px(a), y = py(d), w = px(c) - x, h = py(b) - y;
    P.home = Math.min(P.W / w, P.H / h);
    P.V = { k: P.home, x: (P.W - w * P.home) / 2 - x * P.home, y: (P.H - h * P.home) / 2 - y * P.home };
    P.place();
  };
  P.zoomAt = (f, x = P.W / 2, y = P.H / 2) => {
    const V = P.V, k = clamp(V.k * f, P.home * .7, P.home * 12), r = k / V.k;
    P.V = { k, x: x - (x - V.x) * r, y: y - (y - V.y) * r }; P.moved();
  };
  P.panBy = (dx, dy) => { P.V.x += dx; P.V.y += dy; P.moved(); };
  P.moved = () => { // 옮긴 자리를 다른 지도에도 그대로 맞춤
    P.clampV(); P.place();
    for (const Q of panes) if (Q !== P && Q.view && Q.W) {
      const k = P.V.k / P.home * Q.home, r = k / P.V.k;
      Q.V = { k, x: Q.W / 2 - (P.W / 2 - P.V.x) * r, y: Q.H / 2 - (P.H / 2 - P.V.y) * r }; Q.place();
    }
  };
  P.clampV = () => { // 지도가 화면 밖으로 완전히 사라지지 않게
    const V = P.V; V.x = clamp(V.x, P.W * .5 - 1000 * V.k, P.W * .5); V.y = clamp(V.y, P.H * .5 - py(30) * V.k, P.H * .5);
  };

  // 화면을 옮길 때마다 글자와 표식을 같은 크기로 다시 놓고, 겹치는 이름은 숨김(확대하면 나타남)
  let queued = false;
  P.place = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; layout(); }); } };
  function layout() {
    P.clampV(); const { V, W, H } = P;
    world.setAttribute('transform', `translate(${V.x} ${V.y}) scale(${V.k})`);
    box.classList.toggle('zoomed', V.k > P.home * 1.05);
    const over = r => t => r[0] < t[2] && r[2] > t[0] && r[1] < t[3] && r[3] > t[1];
    const taken = [], hits = r => taken.some(over(r));
    const marks = [...layer.mark.children];
    for (const g of marks) {
      const [x, y] = P.screen(+g.dataset.lon, +g.dataset.lat);
      g.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
      g._xy = [x, y]; taken.push([x - 6, y - 6, x + 6, y + 6]);
    }
    // 이름 자리는 고른 것, 이 견해에만 있는 것, 나라 이름, 도읍, 나머지 순서로 줌
    const first = g => g._q === picked || g._own, rank = g => (g._q === picked) * 2 + (g.dataset.type === 'cap');
    const name = g => {
      const [x, y] = g._xy, w = g._t._w, t = g._t;
      if (x < -20 || y < -20 || x > W + 20 || y > H + 20) { t.style.display = 'none'; return; }
      const spots = [[11, 5, 'start', x + 11, y - 9], [-11, 5, 'end', x - 11 - w, y - 9], [0, -12, 'middle', x - w / 2, y - 26], [0, 23, 'middle', x - w / 2, y + 9]]
        .map(s => { s.r = [s[3], s[4], s[3] + w, s[4] + 17]; return s; });
      const inside = spots.filter(s => s.r[0] > 2 && s.r[2] < W - 2);
      let ok = inside.find(s => !hits(s.r));
      if (!ok && first(g)) ok = inside.find(s => !taken.slice(marks.length).some(over(s.r))); // 표식을 가리더라도 이름은 보이게
      if (!ok && g._q === picked) ok = inside[0] || spots[0];
      t.style.display = ok ? '' : 'none';
      if (ok) { t.setAttribute('x', ok[0]); t.setAttribute('y', ok[1]); t.setAttribute('text-anchor', ok[2]); taken.push(ok.r); }
    };
    const order = [...marks].sort((a, b) => rank(b) - rank(a));
    order.filter(first).forEach(name);
    for (const t of layer.text.children) {
      const [x, y] = P.screen(+t.dataset.lon, +t.dataset.lat), w = t._w / 2 + 2;
      let at = null;
      for (const dy of [0, -18, 18, -36, 36, -54, 54]) { const r = [x - w, y + dy - 15, x + w, y + dy + 5]; if (!hits(r)) { at = dy; taken.push(r); break; } }
      if (at === null) { at = 0; taken.push([x - w, y - 15, x + w, y + 5]); } // 나라 이름은 겹쳐도 늘 보임
      t.setAttribute('x', x.toFixed(1)); t.setAttribute('y', (y + at).toFixed(1));
    }
    order.filter(g => !first(g)).forEach(name);
  }
  P.measure = () => { // 글자 너비는 한 번만 재 둠
    for (const t of layer.text.children) t._w = t.getComputedTextLength();
    for (const g of layer.mark.children) { g._t.style.display = ''; g._t._w = g._t.getComputedTextLength(); }
  };

  // v: 이 지도에 그릴 견해. 견해가 하나뿐인 시기에는 시기 자료 그대로
  P.draw = (p, v) => {
    P.view = v; root.hidden = !v; if (!v) return;
    const own = v === p ? { names: [], points: [], routes: [] } : v;
    for (const k of ['terr', 'route', 'text', 'mark']) layer[k].replaceChildren();
    const head = root.querySelector('.side-name'); head.hidden = v === p;
    if (v !== p) { head.className = 'side-name ' + SIDE[v.side][1]; head.replaceChildren(el('b', null, SIDE[v.side][0]), v.name); }
    map.setAttribute('aria-label', `${p.label} 지도` + (v === p ? '' : `, ${SIDE[v.side][0]} 견해`));
    for (const a of v.areas) {
      layer.terr.append(svg('path', { d: a.polys.map(c => toPath(c, true)).join(''), class: 'terr', fill: a.color, stroke: a.color }));
      const t = svg('text', { class: 'lab state' }, a.name); t.dataset.lon = a.label[0]; t.dataset.lat = a.label[1]; layer.text.append(t);
    }
    // 우산국이 신라에 속한 512년 뒤부터 독도를 함께 적음
    const dokdo = p.year > 512 ? [['독도', 131.87, 37.24]] : [];
    if (dokdo.length) layer.route.append(svg('circle', { cx: px(131.87), cy: py(37.24), r: .9, fill: 'currentColor' }));
    for (const [name, lon, lat] of [...p.names, ...own.names, ...dokdo]) {
      const t = svg('text', { class: 'lab folk' }, name); if (name === '독도') t.setAttribute('style', 'font-size:12px');
      t.dataset.lon = lon; t.dataset.lat = lat; layer.text.append(t);
    }
    for (const r of [...p.routes, ...own.routes]) { const l = svg('path', { d: toPath(r.line), class: 'route' }); l._q = r; layer.route.append(l); }
    for (const q of [...p.points, ...own.points]) {
      const g = svg('g', { class: `mk ico-${q.type}`, tabindex: 0, role: 'button', 'aria-label': `${TYPES[q.type]} ${q.name}` });
      g.dataset.lon = q.at[0]; g.dataset.lat = q.at[1]; g.dataset.type = q.type; g._q = q; g._own = own.points.includes(q);
      g._t = svg('text', { class: 'lab' + (q.type === 'cap' ? ' cap' : '') }, q.name);
      g.append(svg('circle', { r: 16, class: 'hit' }), svg('path', { d: SHAPE[q.type], class: 'sh' }), g._t);
      g.addEventListener('click', e => { // 붙어 있는 표식은 누른 자리에서 가장 가까운 것을 고름
        const r = map.getBoundingClientRect(), far = m => Math.hypot(m._xy[0] - e.clientX + r.left, m._xy[1] - e.clientY + r.top);
        pick([...layer.mark.children].reduce((a, b) => (far(b) < far(a) ? b : a), g)._q, P);
      });
      g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(q, P); } });
      layer.mark.append(g);
    }
    const by = root.querySelector('.by'); by.replaceChildren(); // 견해를 그린 바탕 글
    if (v !== p) { by.append(' · 견해의 바탕: '); v.refs.forEach((r, i) => by.append(i ? ', ' : '', link(r.title, r.url))); }
    drawKey(root.querySelector('.key'), [...p.points, ...own.points], v.areas);
    P.measure();
  };

  const pos = gestures(map, { move: P.panBy, zoom: P.zoomAt, canDrag: e => e.pointerType === 'mouse' || box.classList.contains('zoomed') });
  // 휠은 Ctrl을 누르거나 이미 확대했을 때만 지도에 쓰고, 아니면 페이지를 내림
  map.addEventListener('wheel', e => { if (!e.ctrlKey && !box.classList.contains('zoomed')) return; e.preventDefault(); P.zoomAt(Math.exp(-e.deltaY * .0016), ...pos(e)); }, { passive: false });
  const [zin, zout, zfit] = root.querySelectorAll('.ctl button');
  zin.onclick = () => P.zoomAt(1.6); zout.onclick = () => P.zoomAt(1 / 1.6); zfit.onclick = () => panes.forEach(Q => Q.fit());
  P.watch = () => new ResizeObserver(() => { const w = map.clientWidth, h = map.clientHeight; if (!w || (w === P.W && h === P.H)) return; P.W = w; P.H = h; P.measure(); P.fit(); }).observe(box);
  panes.push(P);
}

function showPeriod(p, keepHash) {
  cur = p; picked = null; $('pick').hidden = true;
  for (const b of $('times').children) {
    const on = b.dataset.id === p.id; b.setAttribute('aria-pressed', on);
    if (on) { const s = $('times'); s.scrollLeft = b.offsetLeft - s.offsetLeft - (s.clientWidth - b.offsetWidth) / 2; }
  }
  const both = !!p.views, cmp = both && mode === '견주기', shownViews = !both ? [p] : cmp ? p.views : p.views.filter(v => v.side === mode);
  $('modes').hidden = !both; $('single').hidden = both; $('ask').textContent = p.debate;
  for (const b of $('modes').children) b.setAttribute('aria-pressed', b.dataset.mode === mode);
  $('duo').classList.toggle('cmp', cmp);
  panes.forEach((P, i) => {
    P.draw(p, shownViews[i]);
    P.root.querySelector('.slot').replaceChildren(...(cmp ? [viewCard(shownViews[i])] : []));
  });
  drawInfo(p, shownViews, cmp); panes.forEach(P => P.fit());
  if (!keepHash) history.replaceState(null, '', '#' + p.id);
}
function setMode(m) { mode = m; const h = location.hash; showPeriod(cur, true); if (!h) history.replaceState(null, '', '#' + cur.id); }

function drawKey(key, points, areas) {
  key.replaceChildren();
  for (const t in TYPES) if (points.some(q => q.type === t)) {
    const s = el('span', `ico-${t}`), i = svg('svg', { viewBox: '-10 -10 20 20', 'aria-hidden': 'true' }); i.append(svg('path', { d: SHAPE[t], class: 'sh' })); s.append(i, TYPES[t]); key.append(s);
  }
  if (areas.length) { const s = el('span'); s.append(el('i'), '세력 범위(개략)'); key.append(s); }
}

const link = (t, u) => { const a = el('a', null, t); a.href = u; a.target = '_blank'; a.rel = 'noopener'; return a; };
// 한쪽 견해를 적은 칸. 두 쪽이 같은 차례, 같은 수의 근거와 출처로 놓임
function viewCard(v) {
  const c = el('section', 'side-card ' + SIDE[v.side][1]), other = v.side === '강단' ? '재야사학' : '강단사학';
  const h = el('h3'); h.append(el('span', 'chip', SIDE[v.side][0]), v.name); c.append(h, el('p', 'mut', '주장한 이: ' + v.who), el('p', null, v.claim), el('h4', null, '내세우는 근거'));
  const ol = el('ol'); v.grounds.forEach(g => ol.append(el('li', null, g))); c.append(ol, el('h4', null, `${other} 쪽의 비판`));
  const cr = el('p', null, v.critique); if (v.cref) cr.append(' ', link('비판의 출처', v.cref.url)); c.append(cr, el('h4', null, '출처'));
  const ul = el('ul', 'refs'); for (const r of v.refs) { const li = el('li'); li.append(link(r.title, r.url), el('span', 'mut', r.how === '초록' ? ' 초록만 확인' : ' 읽고 확인')); ul.append(li); } c.append(ul);
  return c;
}

function drawInfo(p, views, cmp) {
  const box = $('info'), both = !!p.views; box.replaceChildren();
  const main = el('div'), more = el('div'); box.append(main, more);
  main.append(el('span', 'when', p.when), el('h2', null, p.label), el('p', null, p.lead));
  if (both && !cmp) main.append(viewCard(views[0]));
  const list = (title, key, on) => {
    const items = [...p[key].map(q => [q]), ...(both ? views.flatMap(v => v[key].map(q => [q, v.side])) : [])]; if (!items.length) return;
    more.append(el('h3', null, title)); const d = el('div', 'places'); d.id = key;
    for (const [q, side] of items) { const b = el('button', null, q.name); b.type = 'button'; b._q = q; if (side && cmp) b.prepend(el('span', 'chip ' + SIDE[side][1], side)); b.setAttribute('aria-pressed', false); b.addEventListener('click', () => on(q)); d.append(b); }
    more.append(d);
  };
  list('지도 속 장소', 'points', pick); list('길', 'routes', pickRoute);
  main.append(el('p', 'srcs', '바탕이 된 사료: ' + p.sources.join(', ')));
  const rel = olds.filter(o => o.periods.includes(p.id));
  if (rel.length) {
    more.append(el('h3', null, '이 시대의 옛 지도')); const d = el('div', 'places');
    for (const o of rel) { const b = el('button', null, o.name); b.type = 'button'; b.addEventListener('click', () => openOld(o)); d.append(b); }
    more.append(d);
  }
}

function mark(q) {
  for (const id of ['points', 'routes']) for (const b of $(id)?.children || []) b.setAttribute('aria-pressed', b._q === q);
  for (const P of panes) for (const n of [...P.layer.mark.children, ...P.layer.route.querySelectorAll('path')]) n.classList.toggle('on', n._q === q);
}
// 장소 설명은 누른 지도 위에 띄워 지도와 함께 보이게 함. low: 표식이 위쪽에 있으면 아래에 띄움
function tell(P, low, title, sub, note) {
  const o = $('pick'); if (o.parentNode !== P.box) P.box.append(o);
  o.classList.toggle('low', low); $('pick-t').replaceChildren(el('h3', null, title), ...(sub ? [el('span', 'mut', sub)] : []), el('p', null, note)); o.hidden = false;
}
function untell() { picked = null; mark(null); $('pick').hidden = true; panes.forEach(P => P.view && P.place()); }
const paneOf = q => panes.find(P => P.view && [...P.layer.mark.children, ...P.layer.route.children].some(n => n._q === q));
function show(P) { if (P.box.getBoundingClientRect().bottom < 200 || P.box.getBoundingClientRect().top > innerHeight - 200) P.box.scrollIntoView({ block: 'start' }); }
function pick(q, P) { // P: 누른 지도. 목록에서 고르면 비어 있음
  const list = !P; P ||= paneOf(q); picked = q; mark(q);
  let [x, y] = P.screen(...q.at);
  if (list) { // 지도 밖이면 그 자리로 옮김
    if (x < 40 || y < 40 || x > P.W - 70 || y > P.H - 40) { P.panBy(P.W / 2 - x, P.H / 2 - y); [x, y] = P.screen(...q.at); }
    show(P);
  }
  tell(P, y < P.H / 2, q.name, `${TYPES[q.type]} · 지금의 ${q.now}`, q.note);
  panes.forEach(P => P.view && P.place());
}
function pickRoute(r) { const P = paneOf(r); picked = r; mark(r); show(P); tell(P, false, r.name, '', r.note); panes.forEach(P => P.view && P.place()); }

// ── 옛 지도 보관함 ────────────────────────────────────────
let kind = '전체', shown = [], now = null, opener = null, D = { k: 1, x: 0, y: 0, min: 1 };
function drawOlds() {
  const kinds = ['전체', ...new Set(olds.map(o => o.kind))], f = $('kinds'); f.replaceChildren();
  for (const k of kinds) { const b = el('button', null, `${k} ${k === '전체' ? olds.length : olds.filter(o => o.kind === k).length}`); b.type = 'button'; b.setAttribute('aria-pressed', k === kind); b.addEventListener('click', () => { kind = k; drawOlds(); [...f.children].find(x => x.getAttribute('aria-pressed') === 'true').focus(); }); f.append(b); }
  shown = olds.filter(o => kind === '전체' || o.kind === kind);
  $('grid').replaceChildren(...shown.map(o => {
    const b = el('button', 'old'); b.type = 'button'; const ph = el('span', 'ph'), im = el('img');
    im.src = o.img.src.replace('.jpg', '-s.jpg'); im.alt = ''; im.loading = 'lazy'; ph.append(im);
    b.append(ph, el('span', 'cite', photoText(o.img)), el('b', null, o.name), el('span', null, o.maker.startsWith('알려지지') ? `${o.when} · 만든 이 모름` : `${o.when} · ${o.maker}`)); b.addEventListener('click', () => { opener = b; openOld(o); }); return b;
  }));
}
const dlg = $('dlg'), stage = $('stage'), dimg = $('d-img');
const paint = () => {
  const w = now.img.w * D.k, h = now.img.h * D.k, R = stage.getBoundingClientRect();
  D.x = w < R.width ? (R.width - w) / 2 : clamp(D.x, R.width - w, 0); D.y = h < R.height ? (R.height - h) / 2 : clamp(D.y, R.height - h, 0);
  dimg.style.transform = `translate(${D.x}px,${D.y}px) scale(${D.k})`;
};
function dfit() { const R = stage.getBoundingClientRect(); D.min = Math.min(R.width / now.img.w, R.height / now.img.h); D.k = D.min; D.x = D.y = 0; paint(); }
function dzoom(f, x, y) { const R = stage.getBoundingClientRect(); x ??= R.width / 2; y ??= R.height / 2; const k = clamp(D.k * f, D.min, Math.max(D.min * 1.5, 3)), r = k / D.k; D.x = x - (x - D.x) * r; D.y = y - (y - D.y) * r; D.k = k; paint(); }

function openOld(o, from = 0) { // from: 앞뒤로 넘겨 온 방향(-1, 1). 누르던 버튼에 초점을 그대로 둠
  if (!shown.includes(o)) { kind = '전체'; drawOlds(); }
  now = o; dimg.src = o.img.src; dimg.width = o.img.w; dimg.height = o.img.h; dimg.alt = o.img.alt; $('d-cite').innerHTML = photoHtml(o.img);
  const s = $('side'); s.replaceChildren(); s.scrollTop = 0;
  const nav = el('div', 'nav'), step = d => openOld(shown[(shown.indexOf(o) + d + shown.length) % shown.length], d);
  for (const [t, f, c] of [['이전 지도', () => step(-1)], ['다음 지도', () => step(1)], ['닫기', () => dlg.close(), 'x']]) { const b = el('button', c, t); b.type = 'button'; b.addEventListener('click', f); nav.append(b); }
  const h = el('h2', null, o.name); h.id = 'd-name';
  s.append(nav, el('span', 'mut', o.hanja), h, el('p', null, o.desc)); const by = el('span', 'cite'); by.innerHTML = textHtml(o.ref); s.append(by);
  const dl = el('dl'); for (const [k, v] of [['만든 때', o.date], ['만든 이', o.maker], ['크기', o.size], ['소장', o.holder], ['지정', o.grade]]) if (v) { const r = el('div'); r.append(el('dt', null, k), el('dd', null, v)); dl.append(r); }
  s.append(dl, el('h3', null, '눈여겨볼 곳')); const ul = el('ul'); o.look.forEach(x => ul.append(el('li', null, x))); s.append(ul);
  if (o.caution) { const v = el('div', 'view'); v.append(el('h3', null, '읽을 때 주의'), el('p', null, o.caution)); s.append(v); }
  const ps = periods.filter(p => o.periods.includes(p.id));
  if (ps.length) { s.append(el('h3', null, '같은 시대의 시대별 지도')); const d = el('div', 'places'); for (const p of ps) { const b = el('button', null, p.label); b.type = 'button'; b.addEventListener('click', () => { opener = null; dlg.close(); room('era'); showPeriod(p); $('tab-era').focus({ preventScroll: true }); scrollTo(0, 0); }); d.append(b); } s.append(d); }
  const c = el('p', 'cr', `사진: ${o.img.by} · ${o.img.lic} · 크기를 줄임. `), a = el('a', null, '원본 사진 보기'); a.href = o.img.page; a.target = '_blank'; a.rel = 'noopener'; c.append(a);
  s.append(c);
  if (!dlg.open) dlg.showModal();
  nav.children[from ? (from < 0 ? 0 : 1) : 2].focus({ preventScroll: true });
  dfit(); history.replaceState(null, '', '#old-' + o.id);
}
dlg.addEventListener('close', () => { history.replaceState(null, '', $('old').hidden ? '#' + cur.id : '#old'); opener?.focus({ preventScroll: true }); opener = null; });

// ── 방 바꾸기와 시작 ──────────────────────────────────────
function room(id) {
  for (const r of ['era', 'old']) { const on = r === id; $(r).hidden = !on; $('tab-' + r).setAttribute('aria-selected', on); $('tab-' + r).tabIndex = on ? 0 : -1; }
}
function goHash() {
  const h = decodeURIComponent(location.hash.slice(1)), o = olds.find(x => 'old-' + x.id === h), p = periods.find(x => x.id === h);
  if (dlg.open && !o) dlg.close();
  if (o) { room('old'); openOld(o); } else if (h === 'old') room('old');
  else { room('era'); showPeriod(p || cur || periods.find(x => x.id === 'p5'), !p); }
}

for (const r of ['era', 'old']) {
  $('tab-' + r).addEventListener('click', () => { room(r); if (r === 'era') history.replaceState(null, '', '#' + cur.id); else history.replaceState(null, '', '#old'); });
  $('tab-' + r).addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const t = $('tab-' + (r === 'era' ? 'old' : 'era')); t.click(); t.focus(); } });
}
makePane(0); makePane(1); $('pick-x').onclick = untell;
for (const b of $('modes').children) b.addEventListener('click', () => setMode(b.dataset.mode));
const dpos = gestures(stage, { move: (x, y) => { D.x += x; D.y += y; paint(); }, zoom: dzoom });
stage.addEventListener('wheel', e => { e.preventDefault(); dzoom(Math.exp(-e.deltaY * .0016), ...dpos(e)); }, { passive: false });
$('din').onclick = () => dzoom(1.6); $('dout').onclick = () => dzoom(1 / 1.6); $('dfit').onclick = dfit;

Promise.all([get('data/history-maps.json'), get('data/korea-base.json'), get('data/old-maps.json')]).then(async ([h, base, o]) => {
  periods = h.periods; olds = o.maps; cur = periods.find(p => p.id === 'p5');
  $('n-era').textContent = `고조선부터 대한제국까지 ${periods.length}개 시기`; $('n-old').textContent = `옛사람이 그린 지도 ${olds.length}점`;
  panes.forEach(P => P.base(base));
  for (const p of periods) { const b = el('button'); b.type = 'button'; b.dataset.id = p.id; b.append(el('span', null, p.when), p.label); b.addEventListener('click', () => showPeriod(p)); $('times').append(b); }
  drawOlds(); showPeriod(cur, true); goHash();
  panes.forEach(P => P.watch());
  new ResizeObserver(() => { if (dlg.open) dfit(); }).observe(stage);
  addEventListener('hashchange', goHash);
  document.fonts?.ready.then(() => { for (const P of panes) if (P.view && P.W) { P.measure(); P.place(); } });
}).catch(() => { const s = $('st') || $('info'); s.textContent = '지도를 불러오지 못했습니다. 인터넷 연결을 확인하고 다시 열어 주세요.'; });
