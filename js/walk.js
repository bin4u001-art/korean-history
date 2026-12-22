// 선비 걸어 보기(walk.html): 캐릭터 조작, 따라가는 시점, 벽 충돌, 작은 지도, 속도 조절을 맡습니다.
import * as T from './vendor/three-lite.js';
import { build } from './building3d.js';
import { garden } from './garden3d.js';
import { interior, OPEN } from './interior3d.js';
import { seonbi } from './seonbi3d.js';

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
const SPOTS = { gate: [0, 432], lobby: [0, 286], cloister: [0, 169], tower: [0, 24] };
const SPEED = 24, RADIUS = 1.4, HEAD = 5.9; // 빠른 걸음(초당 약 6m), 몸 반지름, 눈높이
const $ = id => document.getElementById(id), stage = $('stage');

async function start() {
  await Promise.race([document.fonts.load('700 58px "Pretendard Variable"', ROOMS.map(r => r.name).join('') + '한국사연구소전시관가는길나가는문').catch(() => {}), new Promise(r => setTimeout(r, 2500))]); // 현판 글꼴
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

  const land = garden(), model = build(ROOMS, TONE, OPEN), inside = interior(ROOMS), hero = seonbi();
  scene.add(land, model.group, inside.group, hero.root);
  const tower = model.meshes.museum, outer = ROOMS.filter(r => r.ring === 'o' && r.id !== 'lobby').map(r => model.meshes[r.id]);

  // ── 상태 ──
  const pos = new T.Vector3(), cur = { yaw: 0, pitch: .16, face: 0, speed: 0, phase: 0, dist: 21, eye: false, y: 0 };
  let place = null, dirty = true;
  const stick = { x: 0, y: 0 }, keys = new Set();

  function jump(name) {
    const [x, z] = SPOTS[name] || SPOTS.gate;
    pos.set(x, inside.floorAt(x, z), z); cur.y = pos.y; Object.assign(cur, { yaw: 0, pitch: .16, face: 0, speed: 0 }); dirty = true;
  }

  // ── 벽 충돌: 벽마다 가장 가까운 점에서 밀어냄 ──
  const near = (w, x, z) => {
    const dx = w.b[0] - w.a[0], dz = w.b[1] - w.a[1], l = dx * dx + dz * dz;
    const t = l ? Math.min(1, Math.max(0, ((x - w.a[0]) * dx + (z - w.a[1]) * dz) / l)) : 0;
    return [w.a[0] + dx * t, w.a[1] + dz * t];
  };
  function collide(p, y) {
    for (let k = 0; k < 3; k++) for (const w of inside.walls) {
      if (w.lintel || (!w.edge && (w.hi < y + 1 || w.lo > y + 6))) continue;
      const [nx, nz] = near(w, p.x, p.z), dx = p.x - nx, dz = p.z - nz, d = Math.hypot(dx, dz), min = w.pad + RADIUS;
      if (d < min && d > 1e-6) { p.x += dx / d * (min - d); p.z += dz / d * (min - d); }
    }
    if (p.z > 371) { p.x = Math.min(66, Math.max(-66, p.x)); p.z = Math.min(560, p.z); }
  }

  // ── 시점: 벽과 천장, 바닥에 막히면 가까이 당김 ──
  const head = new T.Vector3(), dir = new T.Vector3();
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
      const rx = ex - head.x, rz = ez - head.z, den = rx * sz - rz * sx; if (Math.abs(den) < 1e-9) continue;
      const qx = w.a[0] - head.x, qz = w.a[1] - head.z, u = (qx * sz - qz * sx) / den, v = (qx * rz - qz * rx) / den;
      if (u < 0 || u > 1 || v < 0 || v > 1) continue;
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
    const want = cur.eye ? 0 : place.id === 'museum' ? 13 : place.ceil ? 17 : cam.aspect < 1 ? 27 : 23;
    let d = want ? reach(want) : 0;
    d = d < cur.dist ? d : cur.dist + (d - cur.dist) * Math.min(1, dt * 5); // 당길 때는 바로, 물러날 때는 천천히
    if (Math.abs(d - cur.dist) > .01) dirty = true;
    cur.dist = d;
    hero.root.visible = d > 3.4;
    cam.position.copy(head).addScaledVector(dir, -d); if (!cur.eye) cam.position.y += Math.min(1.6, d * .08);
    if (!cur.eye) for (const w of inside.walls) if (w.thin) { // 기둥 속으로 들어가지 않게
      const dx = cam.position.x - w.a[0], dz = cam.position.z - w.a[1], q = Math.hypot(dx, dz), m = w.pad + .7;
      if (q < m && q > 1e-6 && w.lo < cam.position.y && w.hi > cam.position.y) { cam.position.x += dx / q * (m - q); cam.position.z += dz / q * (m - q); }
    }
    cam.lookAt(cam.position.x + dir.x, cam.position.y + dir.y, cam.position.z + dir.z);
  }

  // ── 안내 글과 작은 지도 ──
  const HINT = {
    outside: '가운데 문으로 들어가 보세요', yard: '계단을 올라 로비로 들어가세요', terrace: '가운데 열린 문이 로비입니다',
    lobby: '맞은편 문으로 나가면 회랑입니다', cloister: '남쪽 조선관 통로를 지나면 탑이 나옵니다', joseon: '통로 끝에 중정과 탑이 있습니다',
    court: '계단을 올라 탑 안으로 들어가 보세요', museum: '유물은 다음 단계에서 이곳에 전시합니다',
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
      document.querySelectorAll('.rm').forEach(e => e.classList.toggle('on', e.dataset.r === p.id));
    }
    place = p;
    const text = p.name + '|' + (door ? `${door.name} 문은 아직 닫혀 있습니다` : HINT[p.id]);
    if (text !== shown) { shown = text; [$('place').textContent, $('hint').textContent] = text.split('|'); }
    me.setAttribute('transform', `translate(${pos.x.toFixed(1)} ${Math.min(420, pos.z).toFixed(1)}) rotate(${(cur.yaw * 180 / Math.PI).toFixed(1)})`);
  }

  // ── 조작: 조이스틱, 화면 끌기, 키보드 ──
  const joy = $('joy'), knob = $('knob'); let joyId = null, lookId = null, last = [0, 0];
  const joyMove = e => {
    const b = joy.getBoundingClientRect(), R = b.width / 2; let x = (e.clientX - b.left - R) / (R * .72), y = (e.clientY - b.top - R) / (R * .72);
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    knob.style.transform = `translate(${x * R * .55}px,${y * R * .55}px)`;
    const dead = l < .14; stick.x = dead ? 0 : x; stick.y = dead ? 0 : y; dirty = true;
  };
  const joyEnd = e => { if (e.pointerId !== joyId) return; joyId = null; stick.x = stick.y = 0; knob.style.transform = ''; };
  joy.addEventListener('pointerdown', e => { if (joyId !== null) return; joyId = e.pointerId; joy.setPointerCapture(joyId); joyMove(e); e.preventDefault(); });
  joy.addEventListener('pointermove', e => { if (e.pointerId === joyId) joyMove(e); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) joy.addEventListener(n, joyEnd);
  cv.addEventListener('pointerdown', e => { menu(false); if (lookId !== null) return; lookId = e.pointerId; last = [e.clientX, e.clientY]; cv.setPointerCapture(lookId); });
  cv.addEventListener('pointermove', e => {
    if (e.pointerId !== lookId) return;
    const k = 3.4 / Math.min(innerWidth, innerHeight); // 짧은 쪽을 다 밀면 약 200도
    cur.yaw -= (e.clientX - last[0]) * k; cur.pitch = Math.min(1.25, Math.max(-1.1, cur.pitch - (e.clientY - last[1]) * k * .7));
    last = [e.clientX, e.clientY]; dirty = true;
  });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.addEventListener(n, e => { if (e.pointerId === lookId) lookId = null; });
  const MOVE = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyQ', 'KeyE'];
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Escape') menu(false);
    if (e.code === 'KeyV' && !e.repeat) setEye(!cur.eye);
    if (MOVE.includes(e.code)) { keys.add(e.code); e.preventDefault(); }
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());

  // ── 단추 ──
  const eyeBtn = $('eye'), goBtn = $('go'), spots = $('spots');
  function setEye(v) { cur.eye = v; eyeBtn.textContent = v ? '선비 보기' : '선비 눈으로'; if (!v) cur.dist = 4; dirty = true; }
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
    const l = Math.hypot(x, y), push = Math.min(1, l);
    if (turnBy) { cur.yaw += turnBy * dt; dirty = true; }
    cur.speed += (push * SPEED - cur.speed) * Math.min(1, dt * 9); if (cur.speed < .05) cur.speed = 0;
    if (l > .01) {
      const a = cur.yaw + Math.atan2(x, -y), d = Math.atan2(Math.sin(a - cur.face), Math.cos(a - cur.face)); cur.face += d * Math.min(1, dt * 11);
      const ox = pos.x, oz = pos.z, n = Math.ceil(cur.speed * dt / 1);
      for (let i = 0; i < n; i++) { pos.x += Math.sin(a) * cur.speed * dt / n; pos.z -= Math.cos(a) * cur.speed * dt / n; collide(pos, pos.y); }
      cur.phase += Math.hypot(pos.x - ox, pos.z - oz) * .62;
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
    update(Math.min(.05, Math.max(0, ms / 1000)));
    if (dirty) { if (busy) pace(ms); busy = true; draw(); } else busy = false; // 가만히 있으면 그리지 않아 배터리를 아낌
  }

  jump(location.hash.slice(1)); place = inside.placeAt(pos.x, pos.z);
  renderer.shadowMap.needsUpdate = true;
  new ResizeObserver(size).observe(stage); size(); update(1); draw();
  document.body.classList.add('ready');
  if (!window.__walkStill) requestAnimationFrame(t => { prev = t; frame(t); });
  window.WALK = { pos, cur, cam, stick, renderer, update, draw, jump, setEye, inside, state: () => ({ place: place.id, level }) };
}

start().catch(e => {
  console.warn('걸어 보기를 열지 못했습니다', e);
  $('load').innerHTML = '<p>이 기기에서는 3D 걸어 보기를 열 수 없습니다.<br><a href="index.html">평면도로 둘러보기</a></p>';
});
