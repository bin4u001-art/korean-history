// 걸어 보기의 주인공: 갓과 도포 차림의 선비. 1단위는 약 0.264m이고, 갓까지 키가 약 7단위입니다. +z가 앞입니다.
import * as T from './vendor/three-lite.js';
import { Mason } from './building3d.js';

const K = Object.fromEntries(Object.entries({
  robe: 0xf1f1ea, fold: 0xd3d8d2, collar: 0xffffff, trim: 0x4b6f73, sash: 0x2f6a6b, skin: 0xe8c3a2, black: 0x1f2020, hair: 0x26221f, sole: 0xf0ece2, pants: 0xe4e4dc, lip: 0xb9705c, bead: 0xb98a3c,
}).map(([k, v]) => [k, new T.Color(v)]));

const lathe = (pts, seg = 20) => new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r, y)), seg);
const ball = (r, x, y, z, sx = 1, sy = 1, sz = 1, a = 14, b = 10) => new T.SphereGeometry(r, a, b).scale(sx, sy, sz).translate(x, y, z);

export function seonbi() {
  const root = new T.Group(), body = new T.Group(); root.add(body);
  const part = (fn, x = 0, y = 0, parent = body) => { const M = new Mason(); fn(M); const m = M.mesh(); m.castShadow = m.receiveShadow = false; m.position.set(x, y, 0); parent.add(m); return m; };

  // 도포 자락과 몸통
  part(M => {
    M.geo(lathe([[1.3, .62], [1.22, 1.2], [1.02, 2.4], [.84, 3.5], [.8, 4.05], [.86, 4.5], [.74, 4.95], [.4, 5.2], [.24, 5.3]], 24).scale(1, 1, .8), K.robe);
    for (let i = 0; i < 9; i++) { const t = -.95 + i * .2375 + (i > 4 ? .02 : 0); M.beam([Math.sin(t * 1.4) * 1.31, .66, Math.cos(t * 1.4) * 1.06], [Math.sin(t * 1.2) * .87, 3.3, Math.cos(t * 1.2) * .72], .035, .035, K.fold); }
    M.beam([.36, 5.2, .3], [-.3, 4.1, .68], .2, .07, K.collar); M.beam([-.36, 5.2, .3], [-.02, 4.66, .64], .2, .07, K.collar); // 깃
    M.beam([-.3, 4.1, .69], [-.5, .7, 1.0], .06, .05, K.fold);
    M.geo(new T.CylinderGeometry(.885, .87, .2, 24, 1, true).scale(1, 1, .82).translate(0, 4.2, 0), K.sash); // 세조대
    M.geo(ball(.16, .12, 4.2, .74), K.sash);
    for (const [x, y] of [[.04, 2.35], [.26, 2.1]]) { M.beam([.12, 4.15, .78], [x, y, .98], .06, .06, K.sash); M.geo(new T.ConeGeometry(.11, .5, 8).translate(x, y - .2, 1), K.sash); }
    // 뒤트임 자락
    M.quad([-.5, .75, -1.08], [.5, .75, -1.08], [.42, 4, -.74], [-.42, 4, -.74], K.fold, K.robe);
  });
  // 머리와 갓
  const head = part(M => {
    M.geo(new T.CylinderGeometry(.2, .24, .4, 10).translate(0, 0, 0), K.skin);
    M.geo(ball(.52, 0, .55, 0, .94, 1.08, .96, 18, 14), K.skin);
    M.geo(ball(.535, 0, .66, -.08, .96, 1, .94, 18, 12), K.hair); // 머리카락
    M.geo(ball(.5, 0, .53, .07, .93, 1, .95, 18, 14), K.skin);
    for (const x of [-.18, .18]) { M.geo(ball(.055, x, .6, .53, 1, 1.25, .6, 8, 6), K.black); M.beam([x - .11, .755, .5], [x + .11, .765, .5], .05, .035, K.hair); M.geo(ball(.1, x * 2.75, .53, .02, .5, 1.1, .8, 8, 6), K.skin); }
    M.geo(ball(.065, 0, .5, .56, .9, 1.3, .9, 8, 6), K.skin);
    M.beam([-.08, .345, .515], [.08, .345, .515], .04, .035, K.lip);
    for (const s of [-1, 1]) M.beam([s * .02, .42, .545], [s * .2, .33, .48], .04, .05, K.hair); // 콧수염
    M.geo(new T.ConeGeometry(.13, .5, 8).rotateX(Math.PI).scale(1, 1, .55).translate(0, .0, .44), K.hair);
    M.geo(lathe([[1.42, .9], [1.36, .96], [.9, 1.02], [.48, 1.05], [.47, 1.08], [.42, 1.95], [.38, 2.0], [0, 2.02]], 28), K.black); // 갓
    M.geo(lathe([[.49, 1.06], [.49, 1.17], [.45, 1.17]], 24), K.sash);
    for (const s of [-1, 1]) { M.beam([s * .5, 1, .1], [s * .4, .15, .3], .04, .04, K.black); M.beam([s * .4, .15, .3], [0, -.35, .62], .04, .04, K.black); } // 갓끈
    M.beam([0, -.35, .62], [0, -1, .74], .06, .06, K.bead);
  }, 0, 5.28);
  // 넓은 소매와 손
  const arm = s => part(M => {
    M.geo(lathe([[0, .12], [.24, .06], [.34, -.4], [.5, -1.3], [.66, -2.05], [.6, -2.1], [.3, -1.9]], 14).scale(.72, 1, 1), K.robe);
    M.geo(lathe([[.665, -2.02], [.675, -2.11], [.6, -2.12]], 14).scale(.72, 1, 1), K.trim);
    M.geo(ball(.19, 0, -2.2, .06, .8, 1.2, .9, 8, 6), K.skin);
  }, s * .84, 4.86);
  const arms = [arm(-1), arm(1)];
  arms[0].rotation.z = -.2; arms[1].rotation.z = .2;
  // 바지와 태사혜
  const leg = s => part(M => {
    M.geo(new T.CylinderGeometry(.34, .24, 1.7, 10).translate(0, -1.1, 0), K.pants);
    M.geo(ball(.3, 0, -2.02, .16, .85, .55, 1.6, 12, 8), K.black);
    M.box(0, -2.2, .17, .5, .1, .98, K.sole);
  }, s * .38, 2.32, root);
  const legs = [leg(-1), leg(1)];

  // 발밑 그림자
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 4, 32, 32, 32);
  gr.addColorStop(0, 'rgba(30,26,20,.55)'); gr.addColorStop(1, 'rgba(30,26,20,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const shade = new T.Mesh(new T.CircleGeometry(2, 20), new T.MeshBasicMaterial({ map: new T.CanvasTexture(cv), transparent: true, depthWrite: false }));
  shade.rotation.x = -Math.PI / 2; shade.position.y = .14; root.add(shade);

  // phase는 걸음 위상, k는 0(서 있음)~1(걷는 중)
  function pose(phase, k) {
    const s = Math.sin(phase) * k;
    legs[0].rotation.x = s * .62; legs[1].rotation.x = -s * .62;
    arms[0].rotation.x = -s * .5; arms[1].rotation.x = s * .5;
    body.position.y = Math.abs(Math.cos(phase)) * .12 * k; body.rotation.z = Math.sin(phase) * .025 * k; body.rotation.x = .05 * k;
    head.rotation.z = -Math.sin(phase) * .02 * k;
  }
  pose(0, 0);
  return { root, pose };
}
