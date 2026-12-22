// 연구소 건물을 3D로 보여 줍니다. 건물 모형은 building3d.js가 짓고, 여기서는 조경·방 고르기·감상 창을 맡습니다.
// 드래그로 돌려 보고, 방(또는 이름표)을 누르면 오른쪽 설명이 열립니다. "건물 크게 보기"는 건물만 띄워 유물처럼 감상합니다.
import * as T from './vendor/three-lite.js';
import { build, stoneWall, mainGate } from './building3d.js';

export function mount(box, P) {
  const { R, GEO, show } = P;
  const BG = 0xe9e4da, STUDIO = 0xd3d0c8;
  const TONE = { ops: 0xe3d8c4, era: 0xccd9d3, lab: 0xc3d2cd, sup: 0xeee9df };
  const zone = r => r.grp.startsWith('운영') ? 'ops' : r.grp.includes('시대관') ? 'era' : r.grp.includes('횡단') ? 'lab' : 'sup';
  const still = matchMedia('(prefers-reduced-motion:reduce)');

  // 렌더러
  const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false; // 해와 건물이 멈춰 있으므로 바뀔 때만 다시 계산
  const cv = renderer.domElement;
  box.appendChild(cv);
  const labels = document.createElement('div'); labels.className = 'p3-labels'; box.appendChild(labels);

  const scene = new T.Scene();
  scene.background = new T.Color(BG);
  const fog = scene.fog = new T.Fog(BG, 1700, 3100);
  scene.add(new T.HemisphereLight(0xffffff, 0xa8a193, 2.0));
  const sun = new T.DirectionalLight(0xfff6e8, 2.1); sun.position.set(-500, 700, 450); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = 1.2;
  Object.assign(sun.shadow.camera, { left: -440, right: 440, top: 440, bottom: -440, near: 100, far: 1900 });
  scene.add(sun);

  const cam = new T.PerspectiveCamera(34, 1, 10, 5000);
  const ctl = new T.OrbitControls(cam, cv);
  const tour = { minDistance: 480, maxDistance: 1900, minPolarAngle: .25, maxPolarAngle: 1.38, enablePan: false };
  Object.assign(ctl, tour);

  const lam = c => new T.MeshLambertMaterial({ color: c });
  const xz = (r, a) => { const t = a * Math.PI / 180; return [r * Math.sin(t), -r * Math.cos(t)]; };
  const land = new T.Group(); scene.add(land); // 감상 창에서는 통째로 숨김

  // ── 조경: 터, 언덕, 담장, 길, 연못, 소나무 ──
  const ground = new T.Mesh(new T.CircleGeometry(2200, 64), lam(0xc9cfbd)); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; land.add(ground);
  const yard = new T.Mesh(new T.CircleGeometry(372, 96), lam(0xd9d4c7)); yard.rotation.x = -Math.PI / 2; yard.position.y = .5; yard.receiveShadow = true; land.add(yard);
  // 낮은 언덕(북쪽 배산)
  [[-520, -820, 420, 120], [60, -960, 560, 150], [620, -780, 380, 100], [-980, -300, 360, 80], [1000, -200, 340, 70]].forEach(([x, z, r, h]) => {
    const m = new T.Mesh(new T.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), lam(0xb3bea6));
    m.scale.set(r, h, r * .75); m.position.set(x, 0, z); land.add(m);
  });
  // 기와 얹은 돌담, 정문(남쪽), 진입로
  land.add(stoneWall(371, 48), mainGate(371));
  const path = new T.Mesh(new T.BoxGeometry(34, 1.5, 480), lam(0xe8e2d6)); path.position.set(0, 1, 630); land.add(path);
  const path2 = new T.Mesh(new T.BoxGeometry(40, 1.5, 32), lam(0xe8e2d6)); path2.position.set(0, .6, 345); land.add(path2);
  // 연못과 작은 정자
  const pond = new T.Mesh(new T.CircleGeometry(1, 40), lam(0xa8bcc0)); pond.rotation.x = -Math.PI / 2; pond.scale.set(150, 95, 1); pond.position.set(-560, 1, 330); land.add(pond);
  const isle = new T.Mesh(new T.CircleGeometry(1, 20), lam(0xc0c8b4)); isle.rotation.x = -Math.PI / 2; isle.scale.set(28, 20, 1); isle.position.set(-590, 1.5, 320); land.add(isle);
  const pav = new T.Group();
  const pb = new T.Mesh(new T.CylinderGeometry(22, 24, 6, 6), lam(0xddd5c6)); pb.position.y = 3; pav.add(pb);
  const pr = new T.Mesh(new T.ConeGeometry(34, 18, 6), lam(0x4b524e)); pr.position.y = 30; pav.add(pr);
  [0, 1, 2, 3, 4, 5].forEach(i => { const c = new T.Mesh(new T.CylinderGeometry(1.6, 1.6, 18, 5), lam(0x5a4a3c)); const t = i * Math.PI / 3; c.position.set(18 * Math.cos(t), 15, 18 * Math.sin(t)); pav.add(c); });
  pav.position.set(-450, 0, 250); land.add(pav);
  // 소나무 (인스턴스로 가볍게)
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const spots = [];
  for (let i = 0; i < 300 && spots.length < 70; i++) {
    const a = rnd() * 360, r = 410 + rnd() * 560, [x, z] = xz(r, a);
    if (Math.abs(x) < 70 && z > 300) continue;                   // 진입로
    if (((x + 560) / 175) ** 2 + ((z - 330) / 120) ** 2 < 1) continue; // 연못
    if (Math.hypot(x + 450, z - 250) < 60) continue;            // 정자
    spots.push([x, z, .7 + rnd() * .7, rnd() * Math.PI]);
  }
  const trunks = new T.InstancedMesh(new T.CylinderGeometry(2.5, 3.5, 24, 5), lam(0x6b5646), spots.length);
  const crowns = new T.InstancedMesh(new T.ConeGeometry(20, 30, 7), lam(0x7e917b), spots.length * 2);
  const o = new T.Object3D();
  spots.forEach(([x, z, s, ry], i) => {
    o.position.set(x, 12 * s, z); o.scale.set(s, s, s); o.rotation.set(0, ry, 0); o.updateMatrix(); trunks.setMatrixAt(i, o.matrix);
    o.position.set(x, 34 * s, z); o.scale.set(s * 1.15, s * .9, s * 1.15); o.updateMatrix(); crowns.setMatrixAt(i * 2, o.matrix);
    o.position.set(x, 50 * s, z); o.scale.set(s * .8, s * .8, s * .8); o.updateMatrix(); crowns.setMatrixAt(i * 2 + 1, o.matrix);
  });
  land.add(trunks, crowns);

  // ── 건물 ──
  const model = build(R.map(r => { const [ring, a1, a2] = GEO[r.id]; return { id: r.id, ring, a1, a2, zone: zone(r) }; }), TONE);
  scene.add(model.group);
  const rooms = [], byId = {};
  R.forEach(r => {
    const [k, a1, a2, lab] = GEO[r.id], g = model.meshes[r.id]; g.userData.id = r.id;
    const el = document.createElement('button'); el.type = 'button'; el.className = 'p3-lab'; el.innerHTML = lab.join(k === 'o' && a1 >= 50 && a2 <= 115 ? ' ' : '<br>'); // 동쪽은 방이 촘촘해 한 줄로
    el.setAttribute('aria-label', r.name); el.addEventListener('click', () => show(r.id, true));
    labels.appendChild(el);
    const [lx, lz] = k === 'c' ? [0, 10] : xz(k === 'i' ? 123 : 233, (a1 + a2) / 2);
    const item = { id: r.id, g, pos: new T.Vector3(lx, k === 'c' ? 90 : model.height[r.id] + 4, lz), el };
    rooms.push(item); byId[r.id] = item;
  });
  const meshes = rooms.map(x => x.g);

  // ── 선택 표시 ──
  let sel = null, viewing = false;
  function mark(on) {
    if (!sel) return;
    sel.g.material.emissive.setHex(on ? 0x3a2a12 : 0); sel.g.position.y = on ? 5 : 0; sel.el.classList.toggle('on', on);
    renderer.shadowMap.needsUpdate = true;
  }
  function select(id) { mark(false); sel = byId[id] || null; if (!viewing) mark(true); render(); }
  addEventListener('roomshow', e => select(e.detail));

  // ── 누르기 (드래그와 구분) ──
  const ray = new T.Raycaster(), v2 = new T.Vector2(); let down = null;
  const pick = e => {
    const b = cv.getBoundingClientRect(); v2.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1);
    ray.setFromCamera(v2, cam); const hit = ray.intersectObjects(meshes, false)[0];
    return hit && hit.object.userData.id;
  };
  cv.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
  cv.addEventListener('pointerup', e => {
    if (viewing || !down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
    const id = pick(e); if (id) show(id, true);
  });
  cv.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || e.buttons) return;
    cv.style.cursor = !viewing && pick(e) ? 'pointer' : 'grab';
  });

  // ── 그리기 (움직일 때만 다시 그려 휴대폰 배터리를 아낌) ──
  const tmp = new T.Vector3();
  function render() {
    if (viewing) { const d = cam.position.distanceTo(ctl.target); studioFog.near = d + 500; studioFog.far = d + 2200; }
    renderer.render(scene, cam);
    if (viewing) return;
    const w = cv.clientWidth, h = cv.clientHeight;
    rooms.forEach(x => {
      tmp.copy(x.pos); tmp.y += x.g.position.y; tmp.project(cam);
      x.el.style.transform = `translate(-50%,-50%) translate(${(tmp.x + 1) / 2 * w}px,${(1 - tmp.y) / 2 * h}px)`;
      x.el.hidden = tmp.z > 1;
    });
  }
  ctl.addEventListener('change', render);
  const fit = (w, h) => { renderer.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); };
  let lastNarrow = null;
  function size() {
    if (viewing || !box.clientWidth) return;
    const w = box.clientWidth, narrow = w < 600;
    const h = Math.min(Math.round(w * (narrow ? 1.2 : .82)), Math.round(innerHeight * .78));
    box.classList.toggle('narrow', narrow); fit(w, h);
    if (narrow !== lastNarrow) { // 휴대폰: 더 위에서 내려다봐 이름표가 겹치지 않게
      lastNarrow = narrow;
      ctl.target.set(0, narrow ? 40 : 70, narrow ? 0 : 20);
      if (narrow) cam.position.set(0, 1400, 760); else cam.position.set(0, 960, 960);
      ctl.update();
    }
    render();
  }

  // ── 감상 창: 건물만 크게 띄워 유물처럼 돌리고 확대 ──
  const dlg = document.createElement('dialog'); dlg.className = 'bv'; dlg.setAttribute('aria-labelledby', 'bv-t');
  dlg.innerHTML = `<div class="bv-stage" tabindex="0" role="group" aria-label="연구소 건물 입체 모형. 화살표 키로 돌리고 더하기와 빼기 키로 확대합니다."></div>
<div class="bv-top"><h2 id="bv-t">한국사 연구소</h2><button type="button" class="bv-x" data-a="close" aria-label="닫기">×</button></div>
<div class="bv-bar"><p class="bv-tip">한 손가락으로 돌리고, 두 손가락으로 확대하거나 옮깁니다</p>
<div class="bv-btns"><button type="button" data-a="solo" aria-pressed="false">탑만 보기</button><button type="button" data-a="angle">비스듬히</button><button type="button" data-a="front">정면</button><button type="button" data-a="top">위에서</button><button type="button" data-a="in" aria-label="확대">＋</button><button type="button" data-a="out" aria-label="축소">－</button></div>
<small>가운데 탑은 황룡사 9층 목탑을 모티브로 했습니다. 지붕 곡선, 층별 비율, 꼭대기 장식은 추정한 모습입니다.</small></div>`;
  document.body.appendChild(dlg);
  const stage = dlg.querySelector('.bv-stage'), soloBtn = dlg.querySelector('[data-a=solo]');
  if (matchMedia('(hover:hover) and (pointer:fine)').matches) dlg.querySelector('.bv-tip').textContent = '끌어서 돌리고, 휠로 확대하고, 오른쪽 단추로 끌어 옮깁니다';
  const floor = new T.Mesh(new T.CircleGeometry(2600, 64), lam(0xb9b6ae)); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; floor.visible = false; scene.add(floor);
  const studioFog = new T.Fog(STUDIO, 1500, 3200);
  const VIEW = { angle: [.6, 1.16], front: [0, 1.46], top: [.4, .32] }; // [좌우 각, 위에서 잰 각]
  let solo = false, saved = null, fly = null, raf = 0;

  const goal = name => {
    const [th, ph] = VIEW[name], t = new T.Vector3(0, solo ? 135 : name === 'top' ? 20 : 95, 0);
    const halfV = Math.tan(cam.fov * Math.PI / 360), halfH = halfV * cam.aspect;
    const d = solo ? Math.max(215 / halfV, 80 / halfH) : Math.max((name === 'top' ? 400 : 330) / halfV, 365 / halfH);
    return { t, th, ph, d };
  };
  const place = ({ t, th, ph, d }) => {
    ctl.target.copy(t);
    cam.position.set(t.x + d * Math.sin(ph) * Math.sin(th), t.y + d * Math.cos(ph), t.z + d * Math.sin(ph) * Math.cos(th));
  };
  const now = () => {
    const v = tmp.copy(cam.position).sub(ctl.target), d = v.length();
    return { t: ctl.target.clone(), th: Math.atan2(v.x, v.z), ph: Math.acos(v.y / d), d };
  };
  function go(to) {
    ctl.autoRotate = false;
    if (still.matches) { place(to); ctl.update(); return; }
    const from = now(); to.th = from.th + Math.atan2(Math.sin(to.th - from.th), Math.cos(to.th - from.th));
    fly = { from, to, t0: performance.now() };
  }
  const turnBy = (dth, dph, k) => {
    const v = now(); v.th += dth; v.ph = Math.min(ctl.maxPolarAngle, Math.max(ctl.minPolarAngle, v.ph + dph));
    v.d = Math.min(ctl.maxDistance, Math.max(ctl.minDistance, v.d * k)); fly = null; ctl.autoRotate = false; place(v); ctl.update();
  };
  function frame(t) {
    raf = requestAnimationFrame(frame);
    if (fly) {
      const u = Math.min(1, Math.max(0, (t - fly.t0) / 700)), k = u * u * (3 - 2 * u), { from: a, to: b } = fly, mix = (x, y) => x + (y - x) * k;
      place({ t: a.t.clone().lerp(b.t, k), th: mix(a.th, b.th), ph: mix(a.ph, b.ph), d: mix(a.d, b.d) });
      if (u === 1) fly = null;
    }
    const g = ctl.target, r = Math.hypot(g.x, g.z), lim = solo ? 60 : 300; // 건물이 화면 밖으로 사라지지 않게
    if (r > lim) { g.x *= lim / r; g.z *= lim / r; }
    g.y = Math.min(310, Math.max(5, g.y));
    ctl.update(); // 움직였을 때만 change 이벤트로 다시 그림
  }
  function setSolo(v) {
    solo = v; soloBtn.setAttribute('aria-pressed', String(v)); soloBtn.textContent = v ? '전체 보기' : '탑만 보기';
    rooms.forEach(x => { x.g.visible = !v || GEO[x.id][0] === 'c'; });
    renderer.shadowMap.needsUpdate = true;
  }
  const viewSize = () => { if (viewing) { fit(stage.clientWidth, stage.clientHeight); render(); } };
  function open() {
    if (viewing) return;
    saved = { pos: cam.position.clone(), target: ctl.target.clone() };
    mark(false); viewing = true;
    box.style.height = box.clientHeight + 'px'; // 캔버스를 옮기는 동안 원래 자리를 지킴
    dlg.showModal(); stage.appendChild(cv); document.documentElement.style.overflow = 'hidden';
    land.visible = false; floor.visible = true; scene.background.setHex(STUDIO); scene.fog = studioFog;
    Object.assign(ctl, { minDistance: 90, maxDistance: 2600, minPolarAngle: .05, maxPolarAngle: 1.53, enablePan: true, enableDamping: true, dampingFactor: .12, autoRotate: !still.matches, autoRotateSpeed: .8 });
    setSolo(false); fit(stage.clientWidth, stage.clientHeight); place(goal('angle')); ctl.update(); render();
    stage.focus({ preventScroll: true }); raf = requestAnimationFrame(frame);
  }
  dlg.addEventListener('close', () => {
    cancelAnimationFrame(raf); fly = null; setSolo(false); viewing = false;
    land.visible = true; floor.visible = false; scene.background.setHex(BG); scene.fog = fog;
    Object.assign(ctl, tour, { enableDamping: false, autoRotate: false });
    box.insertBefore(cv, labels); box.style.height = ''; document.documentElement.style.overflow = '';
    cam.position.copy(saved.pos); ctl.target.copy(saved.target); ctl.update();
    mark(true); size();
  });
  dlg.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'close') dlg.close();
    else if (a === 'solo') { setSolo(!solo); go(goal('angle')); render(); }
    else if (a === 'in' || a === 'out') turnBy(0, 0, a === 'in' ? .8 : 1.25);
    else go(goal(a));
  });
  stage.addEventListener('keydown', e => {
    const m = { ArrowLeft: [-.12, 0, 1], ArrowRight: [.12, 0, 1], ArrowUp: [0, -.08, 1], ArrowDown: [0, .08, 1], '+': [0, 0, .85], '=': [0, 0, .85], '-': [0, 0, 1.18] }[e.key];
    if (m) { e.preventDefault(); turnBy(...m); }
  });
  ctl.addEventListener('start', () => { fly = null; ctl.autoRotate = false; }); // 손을 대면 저절로 돌던 것을 멈춤

  new ResizeObserver(size).observe(box); new ResizeObserver(viewSize).observe(stage); size();
  if (P.cur()) select(P.cur());
  return { render, open };
}
