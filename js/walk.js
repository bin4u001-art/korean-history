// 선비 걸어 보기(walk.html): 캐릭터 조작, 따라가는 시점, 마우스 휠, 벽 충돌, 작은 지도, 유물 설명, 속도 조절을 맡습니다.
import * as T from './vendor/three-lite.js';
import { build } from './building3d.js';
import { garden } from './garden3d.js';
import { interior, OPEN } from './interior3d.js';
import { seonbi } from './seonbi3d.js';
import { router } from './route3d.js';
import { detail, esc, ERA } from './artifact-view.js';

// 방 배치는 index.html의 R·GEO와 같아야 합니다. [id, 이름, 고리, 시작 각, 끝 각, 구역]
const ROOMS = [
  ['museum', '중정 전시관', 'c', 0, 360, 'sup'],
  ['ancient', '고대관', 'i', -60, 60, 'era'], ['goryeo', '고려관', 'i', 60, 140, 'era'], ['joseon', '조선관', 'i', 140, 220, 'era'], ['modern', '근현대관', 'i', 220, 300, 'era'],
  ['council', '운영위원회 회의실', 'o', 0, 25, 'ops'], ['ethics', '연구윤리위원실', 'o', 25, 50, 'ops'],
  ['archaeo', '고고학·금석문 연구실', 'o', 50, 71.67, 'lab'], ['texts', '사료·문헌 비판 연구실', 'o', 71.67, 93.33, 'lab'], ['foreign', '대외관계사 연구실', 'o', 93.33, 115, 'lab'],
  ['hall', '강당', 'o', 115, 140, 'sup'], ['lounge', '후원·회원 라운지', 'o', 140, 165, 'sup'], ['lobby', '정문·로비', 'o', 165, 195, 'sup'],
  ['admin', '행정실', 'o', 195, 223.75, 'sup'], ['digital', '디지털실', 'o', 223.75, 252.5, 'sup'], ['press', '출판실', 'o', 252.5, 281.25, 'sup'], ['archive', '도서관·사료관', 'o', 281.25, 310, 'sup'],
  ['advisory', '학술자문위원실', 'o', 310, 335, 'ops'], ['director', '소장실', 'o', 335, 360, 'ops'],
].map(([id, name, ring, a1, a2, zone]) => ({ id, name, ring, a1, a2, zone }));
const TONE = { ops: 0xe3d8c4, era: 0xccd9d3, lab: 0xc3d2cd, sup: 0xeee9df };
const SPOTS = { gate: [0, 432], lobby: [0, 272], cloister: [0, 169], tower: [0, 19], ancient: [0, -117] };
const ZOOM = [.4, 2.6]; // 휠로 당기고 미는 시점 거리의 배율
const SPEED = 24, RADIUS = 1.4, HEAD = 5.9; // 빠른 걸음(초당 약 6m), 몸 반지름, 눈높이
const $ = id => document.getElementById(id), stage = $('stage');

async function start() {
  const read = file => fetch(file, { signal: AbortSignal.timeout?.(6000) }).then(r => r.json()).catch(e => { console.warn(file + ' 자료를 불러오지 못했습니다', e); return []; });
  const [ITEMS, NATIONS] = await Promise.all([read('data/artifacts.json'), read('data/ancient.json')]);
  await Promise.race([document.fonts.load('700 58px "Pretendard Variable"', ROOMS.map(r => r.name).join('') + '한국사연구소전시관가는길나가는문고대고려조선근현대전시실사진을불러오는중준비지못했습니다칸모형사료읽기' + JSON.stringify(NATIONS) + ITEMS.map(i => i.short || i.name).join('')).catch(() => {}), new Promise(r => setTimeout(r, 2500))]); // 현판 글꼴
  await new Promise(r => setTimeout(r, 30)); // "짓는 중" 글이 먼저 보이게

  const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  const cv = renderer.domElement; stage.prepend(cv);

  const SKY = 0xdfe3df, scene = new T.Scene(); scene.background = new T.Color(SKY); scene.fog = new T.Fog(SKY, 700, 2300);
  const hemi = new T.HemisphereLight(0xffffff, 0xa8a193, 2); scene.add(hemi);
  const sun = new T.DirectionalLight(0xfff6e8, 2.1); sun.position.set(-500, 700, 450); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = .9;
  Object.assign(sun.shadow.camera, { left: -440, right: 440, top: 440, bottom: -440, near: 100, far: 1900 }); scene.add(sun);
  const cam = new T.PerspectiveCamera(62, 1, .5, 4000);

  const land = garden(), model = build(ROOMS, TONE, OPEN), inside = interior(ROOMS, ITEMS, NATIONS), hero = seonbi();
  scene.add(land, model.group, inside.group, hero.root);
  const tower = model.meshes.museum, outer = ROOMS.filter(r => r.ring === 'o' && !['lobby', 'council', 'director'].includes(r.id)).map(r => model.meshes[r.id]);

  // ── 상태 ──
  const pos = new T.Vector3(), cur = { yaw: 0, pitch: .16, face: 0, speed: 0, phase: 0, dist: 21, eye: false, y: 0, side: 0, want: 21, zoom: 1, roll: 0 }; // zoom: 휠로 고른 거리 배율, roll: 선비 눈으로 볼 때 휠로 더 걸어갈 거리
  let place = null, dirty = true, trip = null; // trip: 눌러서 걷는 중인 길
  const stop = () => { trip = null; cur.roll = 0; mark.visible = false; };
  const stick = { x: 0, y: 0 }, keys = new Set();

  function jump(name) {
    const [x, z] = SPOTS[name] || SPOTS.gate;
    pos.set(x, inside.floorAt(x, z), z); cur.y = pos.y; Object.assign(cur, { yaw: 0, pitch: .16, face: 0, speed: 0, side: 0, zoom: 1, roll: 0 }); stop(); dirty = true;
  }

  // ── 벽 충돌: 벽마다 가장 가까운 점에서 밀어냄 ──
  const closest = (w, x, z) => {
    const dx = w.b[0] - w.a[0], dz = w.b[1] - w.a[1], l = dx * dx + dz * dz;
    const t = l ? Math.min(1, Math.max(0, ((x - w.a[0]) * dx + (z - w.a[1]) * dz) / l)) : 0;
    return [w.a[0] + dx * t, w.a[1] + dz * t];
  };
  function collide(p, y) {
    for (let k = 0; k < 3; k++) for (const w of inside.walls) {
      if (w.lintel || (!w.edge && (w.hi < y + 1 || w.lo > y + 6))) continue;
      const [nx, nz] = closest(w, p.x, p.z), dx = p.x - nx, dz = p.z - nz, d = Math.hypot(dx, dz), min = w.pad + RADIUS;
      if (d < min && d > 1e-6) { p.x += dx / d * (min - d); p.z += dz / d * (min - d); }
    }
    if (p.z > 371) { p.x = Math.min(66, Math.max(-66, p.x)); p.z = Math.min(560, p.z); }
  }

  // ── 시점: 벽과 천장, 바닥에 막히면 가까이 당김 ──
  const head = new T.Vector3(), dir = new T.Vector3();
  // (x, z)에서 (rx, rz)만큼 가는 길이 벽 w와 만나는 비율. 안 만나면 -1
  function meet(w, x, z, rx, rz) {
    const sx = w.b[0] - w.a[0], sz = w.b[1] - w.a[1], den = rx * sz - rz * sx; if (Math.abs(den) < 1e-9) return -1;
    const qx = w.a[0] - x, qz = w.a[1] - z, u = (qx * sz - qz * sx) / den, v = (qx * rz - qz * rx) / den;
    return u < 0 || u > 1 || v < 0 || v > 1 ? -1 : u;
  }
  function reach(want) {
    let t = want;
    const ex = head.x - dir.x * want, ez = head.z - dir.z * want;
    for (const w of inside.walls) {
      const sx = w.b[0] - w.a[0], sz = w.b[1] - w.a[1];
      if (w.thin && !sx && !sz && w.lo < head.y && w.hi > head.y) { // 기둥이 선비를 가리면 기둥 앞으로 당김
        const px = w.a[0] - head.x, pz = w.a[1] - head.z, h = Math.hypot(dir.x, dir.z), s = -(px * dir.x + pz * dir.z) / h, off = Math.abs(px * dir.z - pz * dir.x) / h;
        if (off < w.pad && s > 3 && (s - 2) / h < t) t = (s - 2) / h;
        continue;
      }
      if (w.edge || w.thin || (!sx && !sz)) continue;
      const u = meet(w, head.x, head.z, ex - head.x, ez - head.z); if (u < 0) continue;
      const y = head.y - dir.y * want * u; if (y < w.lo || y > w.hi) continue;
      t = Math.min(t, want * u - 1.3);
    }
    if (place.ceil && dir.y < 0) t = Math.min(t, (place.ceil - head.y) / -dir.y);
    for (let i = 0; i < 12 && t > 1; i++) { // 바닥 아래로 내려가지 않게
      const y = head.y - dir.y * t; if (y > inside.floorAt(head.x - dir.x * t, head.z - dir.z * t) + .9) break; t *= .85;
    }
    return Math.max(.6, t);
  }
  function look(dt) {
    const cp = Math.cos(cur.pitch); dir.set(Math.sin(cur.yaw) * cp, -Math.sin(cur.pitch), -Math.cos(cur.yaw) * cp);
    head.set(pos.x, cur.y + HEAD, pos.z);
    const viewing = near && !cur.eye && facing(near) > .35; // 유물 앞에서는 선비가 가리지 않게 옆으로 비켜서 유물을 바라봄
    const goal = cur.eye ? 0 : (viewing ? 10 : place.ceil ? 17 : cam.aspect < 1 ? 27 : 23) * Math.min(cur.zoom, place.ceil ? 1.6 : ZOOM[1]);
    cur.want = cur.eye ? 0 : cur.want + (goal - cur.want) * Math.min(1, dt * 4); if (Math.abs(goal - cur.want) > .02) dirty = true; else cur.want = goal;
    const want = cur.want; let d = want ? reach(want) : 0;
    d = d < cur.dist ? d : cur.dist + (d - cur.dist) * Math.min(1, dt * 5); // 당길 때는 바로, 물러날 때는 천천히
    if (Math.abs(d - cur.dist) > .01) dirty = true;
    cur.dist = d;
    hero.root.visible = d > 3.4;
    cam.position.copy(head).addScaledVector(dir, -d); if (!cur.eye) cam.position.y += Math.min(1.6, d * .08);
    if (!cur.eye) for (const w of inside.walls) if (w.thin) { // 기둥 속으로 들어가지 않게
      const dx = cam.position.x - w.a[0], dz = cam.position.z - w.a[1], q = Math.hypot(dx, dz), m = w.pad + .7;
      if (q < m && q > 1e-6 && w.lo < cam.position.y && w.hi > cam.position.y) { cam.position.x += dx / q * (m - q); cam.position.z += dz / q * (m - q); }
    }
    const want2 = viewing ? cam.aspect < 1 ? 5.4 : 7 : 0;
    if (Math.abs(want2 - cur.side) > .01) { cur.side += (want2 - cur.side) * Math.min(1, dt * 4); dirty = true; } else cur.side = want2;
    let side = cur.side; // 옆으로 비키다 벽을 뚫고 나가지 않게
    if (side) {
      const { x, y, z } = cam.position, ux = Math.cos(cur.yaw), uz = Math.sin(cur.yaw), far = side + 1;
      for (const w of inside.walls) {
        if (w.edge || w.lo > y || w.hi < y) continue;
        if (w.thin && w.a[0] === w.b[0] && w.a[1] === w.b[1]) { // 석등이나 유적 모형 속으로 들어가지 않게
          const px = w.a[0] - x, pz = w.a[1] - z, along = px * ux + pz * uz, off = Math.abs(px * uz - pz * ux), m = w.pad + .7;
          if (off < m && along > 0) side = Math.max(0, Math.min(side, along - Math.sqrt(m * m - off * off)));
        } else if (!w.thin) { const u = meet(w, x, z, ux * far, uz * far); if (u >= 0) side = Math.max(0, Math.min(side, far * u - 1)); }
      }
    }
    cam.position.x += Math.cos(cur.yaw) * side; cam.position.z += Math.sin(cur.yaw) * side;
    const turn = side ? Math.atan2(side, d + (near ? Math.hypot(near.x - pos.x, near.z - pos.z) : 11)) : 0, ct = Math.cos(turn), st = Math.sin(turn);
    cam.lookAt(cam.position.x + dir.x * ct + dir.z * st, cam.position.y + dir.y, cam.position.z + dir.z * ct - dir.x * st);
  }

  // ── 유물: 다가가면 짧은 설명, 누르면 상세 창(3D가 있으면 3D도) ──
  const card = $('card'), dlg = $('dlg'); let near = null;
  const facing = s => { const x = s.x - pos.x, z = s.z - pos.z, l = Math.hypot(x, z) || 1; return (Math.sin(cur.yaw) * x - Math.cos(cur.yaw) * z) / l; };
  function approach() {
    const s = inside.nearShow(pos.x, pos.z, cur.yaw, place.zone); if (s === near) return;
    near = s; dirty = true; card.hidden = !s; if (!s) return;
    const it = s.item;
    card.innerHTML = `<div><p class="w">${esc(it.hall || ERA[it.era][1])} · ${esc(it.when)}</p><h2>${esc(it.name)}</h2><p class="d">${esc(it.desc)}</p></div><button type="button">${it.model3d ? (it.model3d.same ? '설명과 3D 보기' : '설명과 비교 3D 보기') : '자세히 보기'}</button>`;
    card.style.setProperty('--ec', `var(--e-${it.era})`);
  }
  function openShow(it) {
    stop(); keys.clear(); joyReset(); lookId = null;
    $('dbody').innerHTML = detail(it, it.hall ? (it.src ? `<a href="${esc(it.src)}" target="_blank" rel="noopener">한국민족문화대백과에서 더 읽기</a>` : '') + '<a href="library.html">도서관·사료관 가기</a>' : `<a href="museum.html#a-${encodeURIComponent(it.id)}">유물 전시관에서 보기</a>`);
    dlg.showModal(); dlg.querySelector('.dlg').scrollTop = 0;
  }
  card.addEventListener('click', e => { if (near && e.target.closest('button')) openShow(near.item); });
  dlg.addEventListener('click', e => { if (e.target === dlg || e.target.closest('[data-close]')) dlg.close(); });
  dlg.addEventListener('close', () => { $('dbody').innerHTML = ''; dirty = true; }); // 3D 뷰어를 비워 기기 부담을 덞
  const ray = new T.Raycaster(), v2 = new T.Vector2();

  // ── 눌러서 걷기: 바닥을 누르면 그곳까지 길을 찾아 걸어감(마우스와 손가락 모두) ──
  const rg = document.createElement('canvas'); rg.width = rg.height = 128;
  { const g = rg.getContext('2d'); g.strokeStyle = '#fff'; g.lineWidth = 20; g.beginPath(); g.arc(64, 64, 48, 0, 7); g.stroke(); g.strokeStyle = '#c8432b'; g.lineWidth = 11; g.stroke(); g.fillStyle = '#c8432b'; g.beginPath(); g.arc(64, 64, 14, 0, 7); g.fill(); }
  const mark = new T.Mesh(new T.CircleGeometry(1.7, 28), new T.MeshBasicMaterial({ map: new T.CanvasTexture(rg), transparent: true, depthWrite: false }));
  mark.rotation.x = -Math.PI / 2; mark.visible = false; scene.add(mark);
  let find = null;
  function walkTo(x, z) {
    find ||= router(inside.walls, inside.floorAt, RADIUS, SPOTS.gate); // 처음 누를 때 한 번만 만듦
    const path = find(pos.x, pos.z, x, z); if (!path) return;
    const [ex, ez] = path[path.length - 1];
    trip = { path, i: 0, turn: true, stuck: 0 }; mark.position.set(ex, inside.floorAt(ex, ez) + .2, ez); mark.visible = true; dirty = true;
  }
  function tap(e) { // 유물 사진을 누르면 설명, 그 밖의 곳을 누르면 그리로 걸어감
    const b = cv.getBoundingClientRect(); v2.set((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2);
    ray.setFromCamera(v2, cam); const hit = ray.intersectObjects([inside.group, model.group, land], true).find(h => h.object.visible); if (!hit) return;
    const list = inside.hits.get(hit.object), show = list && (list[1] ? list[Math.floor(hit.faceIndex / 2)] : list[0]);
    if (show && show.hall === place.id) return openShow(show.item);
    const { point: p } = hit, dx = p.x - cam.position.x, dz = p.z - cam.position.z, l = Math.hypot(dx, dz) || 1, back = p.y > inside.floorAt(p.x, p.z) + 1.5 ? 3 : 0; // 벽을 눌렀으면 벽 앞까지
    if (p.y < inside.floorAt(p.x, p.z) + 14) walkTo(p.x - dx / l * back, p.z - dz / l * back);
  }

  // ── 안내 글과 작은 지도 ──
  const HINT = {
    outside: '가운데 문으로 들어가 보세요', yard: '계단을 올라 로비로 들어가세요', terrace: '가운데 열린 문이 로비입니다',
    lobby: '맞은편 문으로 나가면 회랑입니다', cloister: '조선관이나 고대관을 지나면 탑입니다', joseon: '통로 끝에 중정과 탑이 있습니다',
    court: '탑이나 그 북쪽의 고대관으로 들어가 보세요', museum: '유물에 다가가면 설명이 나타납니다', ancient: '다가가면 설명이 나타납니다',
  };
  const arcPath = (r1, r2, a1, a2) => {
    const p = (r, a) => { const t = a * Math.PI / 180; return `${(r * Math.sin(t)).toFixed(1)} ${(-r * Math.cos(t)).toFixed(1)}`; }, big = a2 - a1 > 180 ? 1 : 0;
    return `M${p(r2, a1)}A${r2} ${r2} 0 ${big} 1 ${p(r2, a2)}L${p(r1, a2)}A${r1} ${r1} 0 ${big} 0 ${p(r1, a1)}Z`;
  };
  $('map').innerHTML = `<circle r="371" fill="#d9d4c7" stroke="#828886" stroke-width="8"/><path d="M-30 371h60" stroke="#d9d4c7" stroke-width="12"/>` +
    ROOMS.map(r => r.ring === 'c' ? '<rect class="rm" data-r="museum" x="-46" y="-46" width="92" height="92"/>' : `<path class="rm" data-r="${r.id}" d="${r.ring === 'i' ? arcPath(93, 153, r.a1 + .8, r.a2 - .8) : arcPath(183, 290, r.a1 + .5, r.a2 - .5)}"/>`).join('') +
    '<path d="M0 93V153" stroke="#fffdf6" stroke-width="16"/><g id="me"><path d="M0 -46L30 30L0 14L-30 30Z" fill="#c8432b" stroke="#fff" stroke-width="7"/></g>';
  const me = $('me');
  let shown = '';
  function tell() {
    const p = inside.placeAt(pos.x, pos.z), door = inside.nearDoor(pos.x, pos.z);
    if (!place || p.id !== place.id) {
      const deep = ['museum', 'court', 'joseon'].includes(p.id); // 안쪽에서는 보이지 않는 것을 그리지 않아 가볍게
      for (const m of outer) m.visible = !deep;
      tower.geometry.setDrawRange(0, p.id === 'museum' ? tower.userData.ground : Infinity);
      if (deep || p.id === 'ancient') inside.pics.load(() => { dirty = true; });
      document.querySelectorAll('.rm').forEach(e => e.classList.toggle('on', e.dataset.r === p.id));
    }
    place = p;
    approach();
    const text = p.name + '|' + (door ? `${door.name} 문은 아직 닫혀 있습니다` : HINT[p.id]);
    if (text !== shown) { shown = text; [$('place').textContent, $('hint').textContent] = text.split('|'); }
    me.setAttribute('transform', `translate(${pos.x.toFixed(1)} ${Math.min(420, pos.z).toFixed(1)}) rotate(${(cur.yaw * 180 / Math.PI).toFixed(1)})`);
  }

  // ── 조작: 조이스틱, 화면 끌기, 키보드 ──
  const joy = $('joy'), knob = $('knob'); let joyId = null, lookId = null, last = [0, 0], press = null;
  const joyMove = e => {
    const b = joy.getBoundingClientRect(), R = b.width / 2; let x = (e.clientX - b.left - R) / (R * .72), y = (e.clientY - b.top - R) / (R * .72);
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    knob.style.transform = `translate(${x * R * .55}px,${y * R * .55}px)`;
    const dead = l < .14; stick.x = dead ? 0 : x; stick.y = dead ? 0 : y; dirty = true;
  };
  const joyReset = () => { joyId = null; stick.x = stick.y = 0; knob.style.transform = ''; };
  const joyEnd = e => { if (e.pointerId === joyId) joyReset(); };
  joy.addEventListener('pointerdown', e => { if (joyId !== null) return; joyId = e.pointerId; joy.setPointerCapture(joyId); joyMove(e); e.preventDefault(); });
  joy.addEventListener('pointermove', e => { if (e.pointerId === joyId) joyMove(e); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) joy.addEventListener(n, joyEnd);
  cv.addEventListener('pointerdown', e => { menu(false); if (lookId !== null) return; lookId = e.pointerId; last = [e.clientX, e.clientY]; press = e.button ? null : [e.clientX, e.clientY, performance.now()]; if (e.button && trip) trip.turn = false; cv.setPointerCapture(lookId); });
  cv.addEventListener('click', e => { if (press && Math.hypot(e.clientX - press[0], e.clientY - press[1]) < 8 && performance.now() - press[2] < 600) tap(e); press = null; }); // click에서 열어야 방금 뜬 창이 같은 누름을 받지 않음
  cv.addEventListener('pointermove', e => {
    if (e.pointerId !== lookId) return;
    const k = 3.4 / Math.min(innerWidth, innerHeight); // 짧은 쪽을 다 밀면 약 200도
    cur.yaw -= (e.clientX - last[0]) * k; cur.pitch = Math.min(1.25, Math.max(-1.1, cur.pitch - (e.clientY - last[1]) * k * .7));
    if (trip && press && Math.hypot(e.clientX - press[0], e.clientY - press[1]) > 8) trip.turn = false; // 직접 둘러보면 시선을 돌려놓지 않음
    last = [e.clientX, e.clientY]; dirty = true;
  });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.addEventListener(n, e => { if (e.pointerId === lookId) lookId = null; });
  // 마우스 휠: 굴리면 가까이·멀리, 끝까지 당기면 선비 눈으로 보며 앞으로 걸어감. 휠이나 오른쪽 단추를 누른 채 끌면 둘러봄
  const wheel = { t: 0, hold: false };
  cv.addEventListener('wheel', e => {
    e.preventDefault();
    const now = performance.now(), quiet = now - wheel.t > 250; wheel.t = now;
    if (wheel.hold && !quiet) return; // 시점이 바뀐 뒤에는 휠을 멈췄다 다시 굴려야 이어짐
    wheel.hold = false; menu(false);
    const d = Math.min(120, Math.max(-120, e.deltaY * [1, 33, 400][e.deltaMode])); if (!d) return;
    if (cur.eye) {
      if (d < 0) { if (!trip) cur.roll = Math.min(18, cur.roll - d * .06); } else { setEye(false); cur.zoom = ZOOM[0]; wheel.hold = true; }
    } else {
      cur.zoom *= Math.exp(d * .0014);
      if (cur.zoom < ZOOM[0]) { setEye(true); wheel.hold = true; } else cur.zoom = Math.min(cur.zoom, place.ceil ? 1.6 : ZOOM[1]);
    }
    dirty = true;
  }, { passive: false });
  cv.addEventListener('mousedown', e => { if (e.button === 1) e.preventDefault(); }); // 브라우저의 자동 스크롤을 막음
  cv.addEventListener('contextmenu', e => e.preventDefault());
  const MOVE = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyQ', 'KeyE'];
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || dlg.open) return;
    if (e.code === 'Escape') menu(false);
    if (e.code === 'KeyF' && near && !e.repeat) openShow(near.item);
    if (e.code === 'KeyV' && !e.repeat) setEye(!cur.eye);
    if (MOVE.includes(e.code)) { keys.add(e.code); e.preventDefault(); }
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());

  // ── 단추 ──
  const eyeBtn = $('eye'), goBtn = $('go'), spots = $('spots');
  function setEye(v) { cur.eye = v; eyeBtn.textContent = v ? '선비 보기' : '선비 눈으로'; cur.roll = 0; if (!v) { cur.dist = 4; cur.zoom = Math.max(1, cur.zoom); } dirty = true; }
  function menu(v) { spots.hidden = !v; goBtn.setAttribute('aria-expanded', String(v)); }
  eyeBtn.addEventListener('click', () => setEye(!cur.eye));
  goBtn.addEventListener('click', () => menu(spots.hidden));
  spots.addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (b) { jump(b.dataset.s); menu(false); } });

  // ── 화질: 느린 기기에서는 해상도를 낮춰 부드럽게 ──
  const STEPS = [1.75, 1.4, 1.1, .85].map(v => Math.min(v, devicePixelRatio || 1)).filter((v, i, a) => !i || v < a[i - 1]);
  let level = 0, sum = 0, count = 0;
  function size() {
    const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
    renderer.setPixelRatio(STEPS[level]); renderer.setSize(w, h);
    cam.aspect = w / h; cam.fov = w < h ? 72 : 58; cam.updateProjectionMatrix(); dirty = true;
  }
  function pace(ms) {
    if (ms > 250) return;
    sum += ms; if (++count < 45) return;
    const avg = sum / count; sum = count = 0;
    if (avg > 30 && level < STEPS.length - 1) { level++; size(); }
  }

  // ── 매 장면 ──
  function update(dt) {
    let x = stick.x, y = stick.y, turnBy = stick.x * .9; // 조이스틱을 옆으로 밀면 시선도 천천히 따라 돎
    const on = (...c) => c.some(k => keys.has(k)) ? 1 : 0;
    if (keys.size) { x += on('KeyD') - on('KeyA'); y += on('KeyS', 'ArrowDown') - on('KeyW', 'ArrowUp'); turnBy += (on('ArrowRight', 'KeyE') - on('ArrowLeft', 'KeyQ')) * 2; }
    if (x || y || trip) cur.roll = 0;
    if (cur.roll > 0) { y = -1; cur.roll -= SPEED * dt; } // 휠로 앞으로 걷기
    if (trip && (x || y)) stop();
    let a = cur.yaw + Math.atan2(x, -y);
    if (trip) {
      const lastOne = trip.i === trip.path.length - 1, [tx, tz] = trip.path[trip.i], q = Math.hypot(tx - pos.x, tz - pos.z);
      if (q < (lastOne ? .5 : 1)) { if (lastOne) stop(); else trip.i++; }
      if (trip) {
        const [nx, nz] = trip.path[trip.i], r = Math.hypot(nx - pos.x, nz - pos.z); a = Math.atan2(nx - pos.x, -(nz - pos.z));
        x = 0; y = -(trip.i === trip.path.length - 1 ? Math.min(1, Math.max(.2, r / 5)) : 1); // 도착할 때는 천천히
        if (trip.turn) { const d = Math.atan2(Math.sin(a - cur.yaw), Math.cos(a - cur.yaw)); cur.yaw += d * Math.min(1, dt * 1.6); }
        dirty = true;
      }
    }
    const l = Math.hypot(x, y), push = Math.min(1, l);
    if (turnBy) { cur.yaw += turnBy * dt; dirty = true; }
    cur.speed += (push * SPEED - cur.speed) * Math.min(1, dt * 9); if (cur.speed < .05) cur.speed = 0;
    if (l > .01) {
      const d = Math.atan2(Math.sin(a - cur.face), Math.cos(a - cur.face)); cur.face += d * Math.min(1, dt * 11);
      const ox = pos.x, oz = pos.z, n = Math.ceil(cur.speed * dt / 1);
      for (let i = 0; i < n; i++) { pos.x += Math.sin(a) * cur.speed * dt / n; pos.z -= Math.cos(a) * cur.speed * dt / n; collide(pos, pos.y); }
      const gone = Math.hypot(pos.x - ox, pos.z - oz); cur.phase += gone * .62;
      if (trip && (trip.stuck = gone < cur.speed * dt * .15 ? trip.stuck + dt : 0) > .7) stop(); // 막혀서 못 가면 멈춤
      document.body.classList.add('moved');
    }
    pos.y = inside.floorAt(pos.x, pos.z);
    const dy = pos.y - cur.y; if (Math.abs(dy) > .004) { cur.y += dy * Math.min(1, dt * 14); dirty = true; } else cur.y = pos.y;
    if (cur.speed) dirty = true;
    tell();
    hero.root.position.set(pos.x, cur.y, pos.z); hero.root.rotation.y = Math.PI - cur.face; hero.pose(cur.phase, cur.speed / SPEED);
    const light = place.ceil ? 3 : 2, dl = light - hemi.intensity; // 안으로 들어가면 눈이 어둠에 익듯 밝게
    if (Math.abs(dl) > .01) { hemi.intensity += dl * Math.min(1, dt * 3); dirty = true; }
    look(dt);
  }
  function draw() { renderer.render(scene, cam); dirty = false; }
  let prev = 0, busy = false;
  function frame(t) {
    requestAnimationFrame(frame);
    const ms = t - prev; prev = t;
    if (dlg.open) { busy = false; return; } // 설명을 읽는 동안에는 쉼
    update(Math.min(.05, Math.max(0, ms / 1000)));
    if (dirty) { if (busy) pace(ms); busy = true; draw(); } else busy = false; // 가만히 있으면 그리지 않아 배터리를 아낌
  }

  jump(location.hash.slice(1));
  renderer.shadowMap.needsUpdate = true;
  new ResizeObserver(size).observe(stage); size(); update(1); draw();
  document.body.classList.add('ready');
  if (!window.__walkStill) requestAnimationFrame(t => { prev = t; frame(t); });
  window.WALK = { pos, cur, cam, stick, renderer, update, draw, jump, setEye, walkTo, trip: () => trip, inside, state: () => ({ place: place.id, level }) };
}

start().catch(e => {
  console.warn('걸어 보기를 열지 못했습니다', e);
  $('load').innerHTML = '<p>이 기기에서는 3D 걸어 보기를 열 수 없습니다.<br><a href="index.html">평면도로 둘러보기</a></p>';
});
