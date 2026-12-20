// 원형 연구소 건물을 3D로 보여 줍니다. 평면도(2D)와 같은 배치·같은 방 정보를 씁니다.
// 드래그로 돌려 보고, 방(또는 이름표)을 누르면 오른쪽 설명이 열립니다.
import * as T from './vendor/three-lite.js';

export function mount(box, P) {
  const { R, GEO, RING, show } = P;
  const BG = 0xe9e4da;
  const TONE = { ops: 0xddd3c2, era: 0xc4d0cb, lab: 0xbccac5, sup: 0xebe6dc };
  const H = { ops: 44, era: 32, lab: 28, sup: 22 };
  const zone = r => r.grp.startsWith('운영') ? 'ops' : r.grp.includes('시대관') ? 'era' : r.grp.includes('횡단') ? 'lab' : 'sup';

  // 렌더러
  const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.outputColorSpace = T.SRGBColorSpace;
  box.appendChild(renderer.domElement);
  const labels = document.createElement('div'); labels.className = 'p3-labels'; box.appendChild(labels);

  const scene = new T.Scene();
  scene.background = new T.Color(BG);
  scene.fog = new T.Fog(BG, 1500, 2700);
  scene.add(new T.HemisphereLight(0xffffff, 0xb8b2a4, 1.9));
  const sun = new T.DirectionalLight(0xffffff, 1.5); sun.position.set(-400, 900, 500); scene.add(sun);

  const cam = new T.PerspectiveCamera(34, 1, 10, 4000);
  cam.position.set(0, 800, 1100);
  const ctl = new T.OrbitControls(cam, renderer.domElement);
  ctl.target.set(0, 0, 30);
  ctl.enablePan = false; ctl.enableZoom = true; ctl.zoomToCursor = false;
  ctl.minDistance = 560; ctl.maxDistance = 1800;
  ctl.minPolarAngle = 0.25; ctl.maxPolarAngle = 1.22;
  ctl.update();

  const lam = c => new T.MeshLambertMaterial({ color: c });
  const edgeMat = new T.LineBasicMaterial({ color: 0x2a2724, transparent: true, opacity: .55 });
  const xz = (r, a) => { const t = a * Math.PI / 180; return [r * Math.sin(t), -r * Math.cos(t)]; };

  // ── 조경: 터, 언덕, 담장, 길, 연못, 소나무 ──
  const ground = new T.Mesh(new T.CircleGeometry(2200, 64), lam(0xc9cfbd)); ground.rotation.x = -Math.PI / 2; scene.add(ground);
  const yard = new T.Mesh(new T.CircleGeometry(372, 96), lam(0xd9d4c7)); yard.rotation.x = -Math.PI / 2; yard.position.y = .5; scene.add(yard);
  // 낮은 언덕(북쪽 배산)
  [[-520, -820, 420, 120], [60, -960, 560, 150], [620, -780, 380, 100], [-980, -300, 360, 80], [1000, -200, 340, 70]].forEach(([x, z, r, h]) => {
    const m = new T.Mesh(new T.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), lam(0xb3bea6));
    m.scale.set(r, h, r * .75); m.position.set(x, 0, z); scene.add(m);
  });
  // 돌담 (남쪽 정문 자리만 열어 둠)
  const wall = new T.Shape();
  const ring = (sh, r1, r2, a1, a2) => {
    const f = a => (90 - a) * Math.PI / 180;
    const [x, y] = [r2 * Math.cos(f(a1)), r2 * Math.sin(f(a1))];
    sh.moveTo(x, y); sh.absarc(0, 0, r2, f(a1), f(a2), true);
    sh.lineTo(r1 * Math.cos(f(a2)), r1 * Math.sin(f(a2))); sh.absarc(0, 0, r1, f(a2), f(a1), false);
    return sh;
  };
  ring(wall, 366, 376, 190, 530);
  const wallM = new T.Mesh(new T.ExtrudeGeometry(wall, { depth: 16, bevelEnabled: false, curveSegments: 48 }), lam(0xb9b1a3));
  wallM.rotation.x = -Math.PI / 2; scene.add(wallM);
  // 정문(남쪽)과 진입로
  const gate = new T.Group();
  [-30, 30].forEach(x => { const p = new T.Mesh(new T.BoxGeometry(8, 40, 8), lam(0x4a3f36)); p.position.set(x, 20, 0); gate.add(p); });
  const roof = new T.Mesh(new T.BoxGeometry(84, 7, 22), lam(0x1f4a45)); roof.position.y = 43; gate.add(roof);
  gate.position.set(0, 0, 371); scene.add(gate);
  const path = new T.Mesh(new T.BoxGeometry(34, 1.5, 560), lam(0xe8e2d6)); path.position.set(0, 1, 300 + 280 - 10); scene.add(path);
  const path2 = new T.Mesh(new T.BoxGeometry(26, 1.5, 80), lam(0xe8e2d6)); path2.position.set(0, 1.2, 330); scene.add(path2);
  // 연못과 작은 정자
  const pond = new T.Mesh(new T.CircleGeometry(1, 40), lam(0xa8bcc0)); pond.rotation.x = -Math.PI / 2; pond.scale.set(150, 95, 1); pond.position.set(-560, 1, 330); scene.add(pond);
  const isle = new T.Mesh(new T.CircleGeometry(1, 20), lam(0xc0c8b4)); isle.rotation.x = -Math.PI / 2; isle.scale.set(28, 20, 1); isle.position.set(-590, 1.5, 320); scene.add(isle);
  const pav = new T.Group();
  const pb = new T.Mesh(new T.CylinderGeometry(22, 24, 6, 6), lam(0xddd5c6)); pb.position.y = 3; pav.add(pb);
  const pr = new T.Mesh(new T.ConeGeometry(34, 18, 6), lam(0x4b524e)); pr.position.y = 30; pav.add(pr);
  [0, 1, 2, 3, 4, 5].forEach(i => { const c = new T.Mesh(new T.CylinderGeometry(1.6, 1.6, 18, 5), lam(0x5a4a3c)); const t = i * Math.PI / 3; c.position.set(18 * Math.cos(t), 15, 18 * Math.sin(t)); pav.add(c); });
  pav.position.set(-450, 0, 250); scene.add(pav);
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
  scene.add(trunks, crowns);

  // ── 건물: 원형 기단과 방들 ──
  const base = new T.Mesh(new T.CylinderGeometry(300, 304, 6, 96), lam(0xcfc9bd)); base.position.y = 3; scene.add(base);
  const rooms = []; const byId = {};
  R.forEach(r => {
    const [k, a1, a2, lab] = GEO[r.id], [r1, r2] = RING[k], z = zone(r);
    let geo, h;
    const mat = new T.MeshStandardMaterial({ color: k === 'c' ? TONE.sup : TONE[z], roughness: .95, metalness: 0 });
    const g = new T.Group(); g.userData.id = r.id;
    if (k === 'c') {
      h = 18;
      const body = new T.Mesh(new T.CylinderGeometry(r2 - 8, r2 - 4, h, 48), mat); body.position.y = 6 + h / 2; g.add(body);
      const cap = new T.Mesh(new T.ConeGeometry(r2 + 6, 34, 48), new T.MeshStandardMaterial({ color: 0x6b716d, roughness: 1 })); cap.position.y = 6 + h + 17; g.add(cap);
      body.userData.id = cap.userData.id = r.id; h += 34;
    } else {
      h = H[z];
      const gap = r.id === 'ancient' ? .4 : .7;
      const sh = ring(new T.Shape(), r1 + 2, r2 - 2, a1 + gap, a2 - gap);
      geo = new T.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false, curveSegments: Math.max(6, Math.round((a2 - a1) / 3)) });
      const m = new T.Mesh(geo, mat); m.rotation.x = -Math.PI / 2; m.position.y = 6; m.userData.id = r.id; g.add(m);
      const e = new T.LineSegments(new T.EdgesGeometry(geo, 30), edgeMat); e.rotation.x = -Math.PI / 2; e.position.y = 6; g.add(e);
      if (r.bays) for (let i = 1; i < r.bays.length; i++) { // 고대관 나라별 칸 구분선
        const a = a1 + i * (a2 - a1) / r.bays.length, [x1, z1] = xz(r1 + 2, a), [x2, z2] = xz(r2 - 2, a);
        const bar = new T.Mesh(new T.BoxGeometry(1.6, 1, Math.hypot(x2 - x1, z2 - z1)), lam(0x8a948f));
        bar.position.set((x1 + x2) / 2, 6 + h + .6, (z1 + z2) / 2); bar.rotation.y = Math.atan2(x2 - x1, z2 - z1); g.add(bar);
      }
    }
    scene.add(g);
    const [lx, lz] = k === 'c' ? [0, 0] : xz((r1 + r2) / 2, (a1 + a2) / 2);
    const el = document.createElement('button'); el.type = 'button'; el.className = 'p3-lab'; el.innerHTML = lab.join('<br>');
    el.setAttribute('aria-label', r.name); el.addEventListener('click', () => show(r.id, true));
    labels.appendChild(el);
    const item = { id: r.id, g, mat, base: mat.color.getHex(), pos: new T.Vector3(lx, 6 + h + 4, lz), el };
    rooms.push(item); byId[r.id] = item;
  });

  // ── 선택 표시 ──
  let sel = null;
  function select(id) {
    if (sel) { sel.mat.color.setHex(sel.base); sel.g.position.y = 0; sel.el.classList.remove('on'); }
    sel = byId[id] || null;
    if (sel) { sel.mat.color.setHex(0xf6efe0); sel.g.position.y = 6; sel.el.classList.add('on'); }
    render();
  }
  addEventListener('roomshow', e => select(e.detail));

  // ── 누르기 (드래그와 구분) ──
  const ray = new T.Raycaster(), v2 = new T.Vector2(); let down = null;
  const cv = renderer.domElement;
  cv.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
  cv.addEventListener('pointerup', e => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
    const b = cv.getBoundingClientRect(); v2.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1);
    ray.setFromCamera(v2, cam);
    const hit = ray.intersectObjects(rooms.map(x => x.g), true).find(h => h.object.userData.id);
    if (hit) show(hit.object.userData.id, true);
  });
  cv.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || e.buttons) return;
    const b = cv.getBoundingClientRect(); v2.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1);
    ray.setFromCamera(v2, cam); cv.style.cursor = ray.intersectObjects(rooms.map(x => x.g), true).some(h => h.object.userData.id) ? 'pointer' : 'grab';
  });

  // ── 그리기 (움직일 때만 다시 그려 휴대폰 배터리를 아낌) ──
  const tmp = new T.Vector3();
  function render() {
    renderer.render(scene, cam);
    const w = cv.clientWidth, h = cv.clientHeight;
    rooms.forEach(x => {
      tmp.copy(x.pos); tmp.y += x.g.position.y; tmp.project(cam);
      x.el.style.transform = `translate(-50%,-50%) translate(${(tmp.x + 1) / 2 * w}px,${(1 - tmp.y) / 2 * h}px)`;
      x.el.hidden = tmp.z > 1;
    });
  }
  ctl.addEventListener('change', render);
  let lastNarrow = null;
  function size() {
    const w = box.clientWidth, narrow = w < 600;
    const h = Math.min(Math.round(w * (narrow ? 1.08 : .82)), Math.round(innerHeight * .78));
    box.classList.toggle('narrow', narrow);
    if (narrow !== lastNarrow) { // 휴대폰: 더 위에서 가깝게 내려다봐 이름표가 겹치지 않게
      lastNarrow = narrow;
      if (narrow) cam.position.set(0, 1380, 620); else cam.position.set(0, 800, 1100);
      ctl.update();
    }
    renderer.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); render();
  }
  new ResizeObserver(size).observe(box); size();
  if (P.cur()) select(P.cur());
  return { render };
}
