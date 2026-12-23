// 일식 계산 핵심. 화면 의존 없음. 자료는 data/eclipse-elements.json
// 한 줄(row)은 일식 하나의 베셀 요소입니다: JPL DE406 달·태양 위치로 미리 계산해 둔 값이라, 여기서는 관측지에서 본 모습만 셈합니다.
// 연도는 천문학식 정수(서기 1년=1, 기원전 1년=0)입니다.
const RAD = Math.PI / 180;
const FLAT = 0.99664719; // 지구 타원체 축비
const HORIZON = Math.sin(-0.6 * RAD); // 지평선 가까이의 대기 굴절을 어림한 값

// 자료 줄 → 쓰기 좋은 모양. i는 줄 번호
export function unpack(data) {
  return data.rows.map((r, i) => ({ i, jdn: r[0], year: r[1], month: r[2], t0: data.epoch + r[3] / 24, dT: r[4], x: r.slice(5, 9), y: r.slice(9, 13), d: r.slice(13, 15), mu: r.slice(15, 17), l1: r.slice(17, 20), l2: r.slice(20, 23), f1: r[23], f2: r[24] }));
}

const poly = (c, t) => { let s = 0; for (let i = c.length - 1; i >= 0; i--) s = s * t + c[i]; return s; };

// 어떤 시각(t: 기준시각부터의 시간)의 그림자 상태. 관측지와 상관없는 부분
function shadow(e, t, dT) {
  const d = poly(e.d, t) * RAD;
  return { x: poly(e.x, t), y: poly(e.y, t), sd: Math.sin(d), cd: Math.cos(d), H: (poly(e.mu, t) - dT * 1.00273791 / 240) * RAD, l1: poly(e.l1, t), l2: poly(e.l2, t) };
}

function site(lat, lon) {
  const f = lat * RAD, u = Math.atan(FLAT * Math.tan(f));
  return { sf: Math.sin(f), cf: Math.cos(f), rs: FLAT * Math.sin(u), rc: Math.cos(u), lon: lon * RAD };
}

function look(e, s, p) {
  const H = s.H + p.lon, sh = Math.sin(H), ch = Math.cos(H);
  const u = s.x - p.rc * sh, v = s.y - (p.rs * s.cd - p.rc * ch * s.sd), z = p.rs * s.sd + p.rc * ch * s.cd;
  const L1 = s.l1 - z * e.f1, L2 = s.l2 - z * e.f2, m = Math.hypot(u, v);
  const mag = m < Math.abs(L2) ? (L1 - L2) / (L1 + L2) : (L1 - m) / (L1 + L2);
  return { mag, sinAlt: p.sf * s.sd + p.cf * s.cd * ch, u, v, L1, L2, m, H, s };
}

const STEP = 1 / 30, SPAN = 4;

// 관측지에서 본 일식. 해가 떠 있는 동안의 최대 식분을 구합니다.
// 돌려주는 값: mag 최대 식분(0이면 안 보임), kind, alt 그때 해의 고도(도), hour 지방 평균 태양시, start/end 보이는 시작·끝(시), rise/set 해가 뜰 때·질 때 걸쳤는지, disc 그림용
export function local(e, lat, lon, dT = e.dT) {
  const p = site(lat, lon);
  let best = null, bt = 0, start = null, end = null, below = 0;
  for (let t = -SPAN; t <= SPAN + 1e-9; t += STEP) {
    const q = look(e, shadow(e, t, dT), p);
    if (q.sinAlt <= HORIZON) { if (q.mag > below) below = q.mag; continue; }
    if (q.mag > 0) { if (start === null) start = t; end = t; }
    if (!best || q.mag > best.mag) { best = q; bt = t; }
  }
  if (!best || best.mag <= 0) return { mag: 0, below };
  for (let w = STEP / 2; w > 1e-4; w /= 2) for (const t of [bt - w, bt + w]) {
    const q = look(e, shadow(e, t, dT), p);
    if (q.sinAlt > HORIZON && q.mag > best.mag) { best = q; bt = t; }
  }
  const hour = t => { const jd = e.t0 + (t * 3600 - dT) / 86400 + lon / 360 + 0.5; return (jd - Math.floor(jd)) * 24; };
  const { s, H } = best, alt = Math.asin(best.sinAlt) / RAD;
  // 천정 방향이 위로 오게 돌린 달의 위치 (해의 반지름을 1로)
  const par = Math.atan2(p.cf * Math.sin(H), p.sf * s.cd - p.cf * s.sd * Math.cos(H));
  const R = (best.L1 + best.L2) / 2, r = (best.L1 - best.L2) / 2;
  const east = best.u / R, north = best.v / R;
  const kind = best.m < Math.abs(best.L2) ? (best.L2 < 0 ? 'total' : 'annular') : 'partial';
  return {
    mag: best.mag, kind, alt, hour: hour(bt), start: hour(start), end: hour(end), below,
    cut: below > best.mag + 0.02, // 더 깊은 때는 해가 지평선 아래였음
    disc: { r: r / R, x: -(east * Math.cos(par) - north * Math.sin(par)), y: -(north * Math.cos(par) + east * Math.sin(par)) },
  };
}

// 지도용: 위도·경도 격자마다 최대 식분. 값은 Float32Array(행=위도)
export function grid(e, lats, lons, dT = e.dT) {
  const S = []; for (let t = -SPAN; t <= SPAN + 1e-9; t += 1 / 15) S.push(shadow(e, t, dT));
  const out = new Float32Array(lats.length * lons.length);
  let k = 0;
  for (const la of lats) for (const lo of lons) {
    const p = site(la, lo); let m = 0;
    for (const s of S) { const q = look(e, s, p); if (q.mag > m && q.sinAlt > HORIZON) m = q.mag; }
    out[k++] = m;
  }
  return out;
}

// 지구 자전 속도 변화(ΔT)를 얼마나 모르는지 어림한 값(초). Morrison & Stephenson(2004)의 0.8t²
export const dTerror = year => Math.max(1, 0.8 * ((year - 1820) / 100) ** 2);

const STEM = '갑을병정무기경신임계', BRANCH = '자축인묘진사오미신유술해';
export const ganzhi = jdn => STEM[(jdn + 9) % 10] + BRANCH[(jdn + 1) % 12];

// JDN → { y, m, d }. 1582년 10월 15일 앞은 율리우스력
export function civil(jdn) {
  let a = jdn;
  if (jdn >= 2299161) { const g = Math.floor((jdn - 1867216.25) / 36524.25); a = jdn + 1 + g - Math.floor(g / 4); }
  const b = a + 1524, c = Math.floor((b - 122.1) / 365.25), q = Math.floor(365.25 * c), e = Math.floor((b - q) / 30.6001);
  const m = e < 14 ? e - 1 : e - 13;
  return { y: m > 2 ? c - 4716 : c - 4715, m, d: b - q - Math.floor(30.6001 * e) };
}
export const yearText = y => y > 0 ? `${y < 1000 ? '서기 ' : ''}${y}년` : `기원전 ${1 - y}년`;
export const dateText = jdn => { const c = civil(jdn); return `${yearText(c.y)} ${c.m}월 ${c.d}일`; };
