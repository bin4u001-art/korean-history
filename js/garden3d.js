// 연구소 터의 조경: 언덕, 돌담과 정문, 진입로, 연못, 소나무. 첫 화면 3D와 걸어 보기가 함께 씁니다.
import * as T from './vendor/three-lite.js';
import { stoneWall, mainGate } from './building3d.js';

export function garden() {
  const land = new T.Group(), lam = c => new T.MeshLambertMaterial({ color: c });
  const xz = (r, a) => { const t = a * Math.PI / 180; return [r * Math.sin(t), -r * Math.cos(t)]; };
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
  return land;
}
