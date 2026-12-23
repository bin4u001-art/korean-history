// 천문 기록 검증기 화면. 일식 계산은 js/eclipse-core.js, 기록과 판정은 data/sky-records.json
import * as X from './eclipse-core.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const PLACES = {
  gyeongju: ['경주', 35.84, 129.21], jian: ['국내성', 41.13, 126.19], pyongyang: ['평양', 39.02, 125.75], wirye: ['한성(서울)', 37.52, 127.12],
  gongju: ['웅진(공주)', 36.46, 127.12], buyeo: ['사비(부여)', 36.28, 126.91], gaeseong: ['개경', 37.97, 126.56], hanyang: ['한양', 37.58, 126.98],
  changan: ['장안', 34.31, 108.86], luoyang: ['낙양', 34.73, 112.63], xu: ['허창', 34.02, 113.82], jiankang: ['건강(난징)', 32.06, 118.79],
  kaifeng: ['개봉', 34.8, 114.35], linan: ['임안(항저우)', 30.25, 120.17], nanjing: ['난징', 32.06, 118.79], beijing: ['베이징', 39.91, 116.39],
};
const BOOK = { samguk: '삼국사기', goryeo: '고려사', joseon: '조선왕조실록' };
const KIND = { solar: '일식', lunar: '월식', planet: '행성' };
const NATION = { sl: '신라', gg: '고구려', bj: '백제', gr: '고려', js: '조선' };
const VERDICT = { ok: ['맞음', '●'], faint: ['날짜만 맞음', '◐'], near: ['조금 어긋남', '△'], none: ['맞는 것 없음', '✕'], open: ['맞춰 보지 않음', '?'] };
const STAR = { moon: '달', venus: '금성', mars: '화성', jupiter: '목성', saturn: '토성', mercury: '수성' };
const SILLOK = { 太祖實錄: '태조실록', 定宗實錄: '정종실록', 太宗實錄: '태종실록', 世宗實錄: '세종실록', 文宗實錄: '문종실록', 端宗實錄: '단종실록', 世祖實錄: '세조실록', 睿宗實錄: '예종실록', 成宗實錄: '성종실록', 燕山君日記: '연산군일기', 中宗實錄: '중종실록', 仁宗實錄: '인종실록', 明宗實錄: '명종실록', 宣祖實錄: '선조실록', 宣祖修正實錄: '선조수정실록', 仁祖實錄: '인조실록', 孝宗實錄: '효종실록', 顯宗實錄: '현종실록', 顯宗改修實錄: '현종개수실록', 肅宗實錄: '숙종실록', 景宗實錄: '경종실록', 景宗修正實錄: '경종수정실록', 英祖實錄: '영조실록', 正祖實錄: '정조실록', 純祖實錄: '순조실록', 憲宗實錄: '헌종실록', 哲宗實錄: '철종실록', 高宗實錄: '고종실록', 純宗實錄: '순종실록' };
const GZ = Object.fromEntries([...'甲乙丙丁戊己庚辛壬癸子丑寅卯辰巳午未申酉戌亥'].map((c, i) => [c, '갑을병정무기경신임계자축인묘진사오미신유술해'[i]]));
const gzText = g => [...g].map(c => GZ[c]).join('');
const PAGE = 40;

let R = [], E = [], land = null, shown = PAGE, picked = null;
const F = { b: 'samguk', k: 'solar', v: '', q: '' };

const group = v => v === 'loose' ? 'near' : v === 'swap' ? 'near'  : v; // 비슷한 판정은 화면에서 하나로 묶음
const pct = m => `${Math.max(1, Math.round(m * 100))}%`;
const clock = h => { const m = Math.round(h * 60) % 1440, H = Math.floor(m / 60); return `${H < 12 ? '오전' : '오후'} ${H % 12 || 12}시 ${m % 60}분`; };
const monthText = r => `${r.m < 0 ? '윤' : ''}${Math.abs(r.m)}월`;
const reign = r => `${r.K} ${r.y ? (r.y === 1 ? '원년' : r.y + '년') : '즉위년'}`;
const dayName = r => `${monthText(r)}${r.d ? ` ${r.d}일` : ''}${r.gz ? ` ${gzText(r.gz)}일` : ''}`;
const badge = v => `<span class="v ${group(v)}" data-i="${VERDICT[group(v)][1]}">${VERDICT[group(v)][0]}</span>`;
const at = (e, p, dT) => X.local(e, PLACES[p][1], PLACES[p][2], dT);

// ── 목록과 거르개
const match = (r, skip) => (skip === 'b' || r.b === F.b) && (skip === 'k' || !F.k || r.k === F.k) && (skip === 'v' || !F.v || group(r.v) === F.v) && (!F.q || r.find.includes(F.q));
function chips(id, key, items) {
  const box = $(id);
  for (const b of box.querySelectorAll('button')) b.remove();
  box.insertAdjacentHTML('beforeend', items.map(([v, t, n]) => `<button type="button" class="chip" data-v="${v}" aria-pressed="${F[key] === v}">${t}<b>${n}</b></button>`).join(''));
}
function drawFilters() {
  const n = (skip, f) => R.filter(r => match(r, skip) && f(r)).length;
  chips('fb', 'b', Object.entries(BOOK).map(([v, t]) => [v, t, n('b', r => r.b === v)]));
  const kinds = Object.entries(KIND).filter(([v]) => R.some(r => r.b === F.b && r.k === v)).map(([v, t]) => [v, t, n('k', r => r.k === v)]);
  chips('fk', 'k', kinds);
  const vs = Object.entries(VERDICT).map(([v, [t, i]]) => [v, `<span class="v ${v}" data-i="${i}">${t}</span>`, n('v', r => group(r.v) === v)]).filter(x => x[0] !== 'open' || x[2]);
  chips('fv', 'v', [['', '모두', n('v', () => true)], ...vs]);
  $('tally').innerHTML = vs.filter(x => x[2]).map(([v, , c]) => `<i class="${v}" style="flex:${c}"></i>`).join('');
}
const item = (r, on) => `<li><button type="button" data-id="${r.id}" aria-current="${on}"><span><b>${esc(reign(r))}</b> ${dayName(r)} <span class="mut">${X.yearText(r.Y)}</span></span>${badge(r.v)}<span class="q" lang="zh-Hant">${esc(r.q)}</span></button></li>`;
function drawList() {
  const L = R.filter(r => match(r));
  $('msg').textContent = L.length ? `${BOOK[F.b]} ${F.k ? KIND[F.k] : ''} 기록 ${L.length}건` : '맞는 기록이 없습니다. 찾는 말이나 판정을 바꿔 보세요.';
  $('list').innerHTML = L.slice(0, shown).map(r => item(r, r === picked)).join('');
  $('more').hidden = L.length <= shown;
  return L;
}
function refresh() { shown = PAGE; drawFilters(); drawList(); }

// ── 해가 가려진 모습. 위쪽이 하늘 꼭대기
function discSvg(l) {
  const d = l.disc, id = 'c' + Math.random().toString(36).slice(2, 8), deep = l.kind === 'total';
  return `<svg viewBox="-1.9 -1.9 3.8 3.8" role="img" aria-label="가장 많이 가려졌을 때 해의 모습"><rect x="-1.9" y="-1.9" width="3.8" height="3.8" fill="${deep ? '#0a1220' : '#16304a'}"/>${deep ? '<circle r="1.32" fill="#f7ecd0" opacity=".28"/><circle r="1.14" fill="#f7ecd0" opacity=".5"/>' : ''}<clipPath id="${id}"><circle r="1"/></clipPath><circle r="1" fill="#f6c652"/><g clip-path="url(#${id})"><circle cx="${d.x.toFixed(3)}" cy="${d.y.toFixed(3)}" r="${d.r.toFixed(3)}" fill="#0a1220"/></g>${deep ? `<circle cx="${d.x.toFixed(3)}" cy="${d.y.toFixed(3)}" r="${d.r.toFixed(3)}" fill="#0a1220"/>` : ''}</svg>`;
}

// ── 지도
const RAMP = { light: ['#dcebe7', '#b0d0c9', '#7db0a7', '#4a8a80', '#1f5f56', '#0b2a28'], dark: ['#1d2f2b', '#27463f', '#33695f', '#4a9285', '#7cc4b5', '#d8f3ec'] };
const CUT = [0.001, 0.2, 0.4, 0.6, 0.8]; // 마지막 색은 개기·금환
const dark = matchMedia('(prefers-color-scheme: dark)');
const BOX = [95, 17, 146, 50];
const merc = la => Math.log(Math.tan(Math.PI / 4 + la * Math.PI / 360)) * 180 / Math.PI;
const unmerc = y => (Math.atan(Math.exp(y * Math.PI / 180)) * 360 / Math.PI) - 90;
const mapHtml = () => `<figure class="map"><canvas role="img" aria-label="동아시아에서 해가 가려진 정도를 나타낸 지도"></canvas><div class="cite">지도: 연구소가 계산해 그림 · 천체 위치 NASA JPL DE406 · 해안선 Natural Earth</div><figcaption class="key"></figcaption><p class="read mut" aria-hidden="true"></p></figure>`;
function drawMap(fig, e, pins) {
  const cv = fig.querySelector('canvas'), W = fig.clientWidth || 600, y1 = merc(BOX[3]), y0 = merc(BOX[1]), s = W / (BOX[2] - BOX[0]), H = Math.round((y1 - y0) * s);
  const dpr = Math.min(devicePixelRatio || 1, 2), g = cv.getContext('2d'), C = RAMP[dark.matches ? 'dark' : 'light'];
  cv.width = W * dpr; cv.height = H * dpr; cv.style.height = H + 'px'; g.scale(dpr, dpr);
  const px = lo => (lo - BOX[0]) * s, py = la => (y1 - merc(la)) * s;
  g.fillStyle = dark.matches ? '#121a18' : '#f7f6f2'; g.fillRect(0, 0, W, H);
  // 격자로 셈한 뒤 사이를 이어 칠함
  const nx = 78, ny = 62, lons = [...Array(nx)].map((_, i) => BOX[0] + (BOX[2] - BOX[0]) * i / (nx - 1)), lats = [...Array(ny)].map((_, i) => unmerc(y1 - (y1 - y0) * i / (ny - 1)));
  const V = X.grid(e, lats, lons), im = document.createElement('canvas'), iw = im.width = Math.min(W, 520), ih = im.height = Math.round(iw * H / W), c2 = im.getContext('2d'), D = c2.createImageData(iw, ih);
  const rgb = C.map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)));
  const value = (u, v) => { const x = u * (nx - 1), y = v * (ny - 1), i = Math.min(nx - 2, x | 0), j = Math.min(ny - 2, y | 0), a = x - i, b = y - j, k = j * nx + i; return (V[k] * (1 - a) + V[k + 1] * a) * (1 - b) + (V[k + nx] * (1 - a) + V[k + nx + 1] * a) * b; };
  for (let j = 0; j < ih; j++) for (let i = 0; i < iw; i++) {
    const m = value((i + 0.5) / iw, (j + 0.5) / ih); if (m < CUT[0]) continue;
    let n = 0; while (n < CUT.length - 1 && m >= CUT[n + 1]) n++;
    const o = (j * iw + i) * 4; D.data.set(rgb[n], o); D.data[o + 3] = 255;
  }
  c2.putImageData(D, 0, 0); g.drawImage(im, 0, 0, W, H);
  // 개기·금환 띠: 좁아서 격자를 따로 촘촘히 살핌
  const central = drawCentral(g, e, px, py, C[5]);
  if (land) {
    g.beginPath();
    for (const r of land) { for (let i = 0; i < r.length; i += 2) g[i ? 'lineTo' : 'moveTo'](px(r[i]), py(r[i + 1])); g.closePath(); }
    g.lineJoin = 'round'; g.lineWidth = 2.6; g.strokeStyle = dark.matches ? 'rgba(16,22,20,.6)' : 'rgba(255,255,255,.6)'; g.stroke();
    g.lineWidth = 1; g.strokeStyle = dark.matches ? '#dfe8e4' : '#2c3532'; g.stroke();
  }
  g.font = `600 14px ${getComputedStyle(document.body).fontFamily}`; g.textBaseline = 'middle';
  const used = [];
  for (const p of pins) {
    const [n, la, lo] = PLACES[p], x = px(lo), y = py(la), name = n.replace(/\(.*/, ''), w = g.measureText(name).width;
    if (used.some(u => Math.hypot(u[0] - x, u[1] - y) < 14)) continue; used.push([x, y]);
    const left = x + w + 14 > W, tx = left ? x - 9 - w : x + 9;
    g.beginPath(); g.arc(x, y, 5, 0, 7); g.fillStyle = '#c8432b'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke();
    g.lineWidth = 4; g.lineJoin = 'round'; g.strokeStyle = dark.matches ? '#101614' : '#fff'; g.strokeText(name, tx, y); g.fillStyle = dark.matches ? '#ecebe6' : '#1c1b19'; g.fillText(name, tx, y);
  }
  const names = ['20% 아래', '20~40%', '40~60%', '60~80%', '80% 위'];
  fig.querySelector('.key').innerHTML = '<span>해 지름이 가려진 정도</span>' + names.map((t, i) => `<span><i style="background:${C[i]}"></i>${t}</span>`).join('') + (central ? `<span><i style="background:${C[5]}"></i>개기·금환</span>` : '');
  const read = fig.querySelector('.read');
  read.textContent = '지도에 손가락이나 마우스를 올리면 그곳의 값이 나옵니다.';
  cv.onpointermove = cv.onpointerdown = ev => {
    const b = cv.getBoundingClientRect(), u = (ev.clientX - b.left) / b.width, v = (ev.clientY - b.top) / b.height;
    if (u < 0 || v < 0 || u > 1 || v > 1) return;
    const la = unmerc(y1 - (y1 - y0) * v), lo = BOX[0] + (BOX[2] - BOX[0]) * u, l = X.local(e, la, lo);
    read.textContent = `북위 ${la.toFixed(1)}도, 동경 ${lo.toFixed(1)}도: ` + (l.mag ? `${l.kind === 'total' ? '개기 일식' : l.kind === 'annular' ? '금환 일식' : pct(l.mag) + ' 가려짐'}, 그곳 시각 ${clock(l.hour)}` : '보이지 않음');
  };
}
function drawCentral(g, e, px, py, color) {
  const runs = []; let run = null;
  for (let lo = BOX[0]; lo <= BOX[2] + 0.01; lo += 0.5) {
    // 경도마다 식분이 가장 큰 위도를 찾고, 그 둘레에서 띠의 위아래 끝을 잼
    let bl = 0, bm = 0;
    for (let la = BOX[1] - 1; la <= BOX[3] + 1; la++) { const m = X.grid(e, [la], [lo])[0]; if (m > bm) { bm = m; bl = la; } }
    let lo1 = null, hi1 = null;
    if (bm >= 0.85) for (let la = bl - 2; la <= bl + 2; la += 0.1) { const l = X.local(e, la, lo); if (l.mag && l.kind !== 'partial') { lo1 ??= la; hi1 = la; } }
    if (lo1 === null) { run = null; continue; }
    if (!run) runs.push(run = []);
    run.push([px(lo), py(hi1 + 0.05), py(lo1 - 0.05)]);
  }
  g.fillStyle = color;
  for (const r of runs) {
    if (r.length === 1) { g.fillRect(r[0][0] - 1, r[0][1], 2, r[0][2] - r[0][1]); continue; }
    g.beginPath(); r.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](q[0], q[1])); [...r].reverse().forEach(q => g.lineTo(q[0], q[2])); g.closePath(); g.fill();
  }
  return runs.length > 0;
}

const redraw = new Map();
function putMap(host, e, pins) {
  const fig = host.querySelector('.map'); if (!fig) return;
  const f = () => drawMap(fig, e, pins); redraw.set(host.id, f); f();
}
let tm; addEventListener('resize', () => { clearTimeout(tm); tm = setTimeout(() => redraw.forEach(f => f()), 150); });
dark.addEventListener('change', () => redraw.forEach(f => f()));

// ── 자세히 보기
const facts = L => `<dl class="facts">${L.filter(Boolean).map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`;
function sunBlock(e, p, extra) {
  const l = at(e, p), n = PLACES[p][0];
  if (!l.mag) return facts([[`${n}에서`, '보이지 않음'], ...(extra ? [extra] : [])]);
  const err = X.dTerror(e.year), a = [e.dT - err, e.dT + err].map(t => at(e, p, t).mag), lo = Math.min(l.mag, ...a), hi = Math.max(l.mag, ...a);
  const range = hi - lo > 0.015 ? ` <span class="mut">(오차를 넣으면 ${lo < 0.01 ? '0%' : pct(lo)}~${pct(hi)})</span>` : '';
  return `<div class="sky">${discSvg(l)}${facts([
    [`${n}에서`, `${l.kind === 'total' ? '해가 다 가려짐(개기)' : l.kind === 'annular' ? '고리 모양(금환)' : '해 지름의 ' + pct(l.mag) + ' 가려짐'}${range}`],
    ['가장 많이 가려진 때', `${clock(l.hour)}, 해 높이 ${Math.max(0, Math.round(l.alt))}도`],
    ['보인 시간', `${clock(l.start)}부터 ${clock(l.end)}까지`],
    l.cut && ['참고', '더 많이 가려졌을 때는 해가 지평선 아래에 있었음'],
    extra])}</div><span class="cite">해 그림과 값: 연구소 계산 · 천체 위치 NASA JPL DE406</span>`;
}
const WHY = {
  day: () => '하루 차이로 식이 있었습니다.',
  month: (r, y, m) => `같은 해 ${m}월에 간지가 같은 날입니다. 달을 잘못 적었을 수 있습니다.`,
  char: (r, y, m, g) => `같은 달인데 간지가 ${g}일입니다. ${gzText(r.gz)}과 한 글자가 다릅니다.`,
  year: (r, y) => `달과 간지가 모두 같고 해만 ${Math.abs(y - r.Y)}년 ${y > r.Y ? '뒤' : '앞'}입니다.`,
  gz: (r, y, m, g) => `같은 달이지만 간지는 ${g}일입니다.`,
};
const NOTE = {
  shift: '간지는 맞고 달이 하나 어긋납니다. 윤달을 둔 자리가 지금 셈한 달력과 달랐거나, 달을 잘못 적었을 수 있습니다.',
  month: '간지가 적혀 있지 않아 달로만 맞춰 보았습니다.', hui: '간지가 적혀 있지 않아 그달 그믐날로 맞춰 보았습니다.',
  'gz-month': '적힌 간지가 그달에 들어 있지 않습니다. 달이나 간지가 잘못 적혔을 수 있어, 가장 가까운 날로 셈했습니다.',
};
const SAID = { cloud: '기록에도 흐려서 보지 못했다고 적혀 있습니다.', none: '기록에도 일어난다고 했으나 보이지 않았다고 적혀 있습니다.', under: '기록에도 땅 아래(밤이나 낮)에서 일어나는 식이라고 적혀 있습니다.' };

function solarText(r) {
  const n = PLACES[r.cap][0], c = r.cc && PLACES[r.cc][0];
  if (r.e === undefined) {
    if (r.v === 'swap') return '이날은 일식이 아니라 월식이 있었습니다. 달 월(月)을 날 일(日)로 잘못 적었을 가능성이 있습니다.';
    return r.v === 'near' ? '이날은 동아시아에서 볼 수 있는 일식이 없었습니다. 대신 아래 때에는 맞는 일식이 있습니다.' : '적힌 때에 동아시아에서 볼 수 있는 일식이 없었고, 그 둘레에서도 맞는 것을 찾지 못했습니다.';
  }
  const l = at(E[r.e], r.cap), cm = at(E[r.e], r.cc).mag;
  if (r.v === 'ok') return `이날 ${n}에서 실제로 일식을 볼 수 있었습니다.${r.w ? ' ' + { cloud: '기록에는 흐려서 보지 못했다고 적혀 있습니다.', none: '그런데 기록에는 일식이 일어나지 않았다고 적혀 있습니다.', under: '' }[r.w] : ''}`;
  let t = l.mag ? `이날 일식은 있었지만 ${n}에서는 해 지름의 ${pct(l.mag)}만 가려져 알아채기 어려웠습니다.` : `이날 일식은 있었지만 ${n}에서는 보이지 않았습니다.`;
  if (r.w) return `${t} ${SAID[r.w]}`;
  if (cm >= 0.1) return `${t} 같은 날 중국 ${c}에서는 ${pct(cm)} 가려졌습니다.`;
  return t + (r.b === 'samguk' ? '' : ' 관측한 것이 아니라 미리 계산해 둔 예보를 적었을 가능성이 있습니다.');
}
function lunarText(r) {
  const n = PLACES[r.cap][0];
  if (r.v === 'ok') return `이날 밤 ${n}에서 실제로 월식을 볼 수 있었습니다.${r.w === 'cloud' ? ' 기록에는 흐려서 보지 못했다고 적혀 있습니다.' : r.w === 'none' ? ' 그런데 기록에는 월식이 일어나지 않았다고 적혀 있습니다.' : ''}`;
  if (r.v === 'faint') return (r.umb > 0 && r.alt > 0 && r.mag > 0 ? `이날 월식은 있었지만 달 지름의 ${pct(r.mag)}만 가려져 알아채기 어려웠습니다.` : r.umb > 0 ? `이날 월식은 있었지만 ${n}에서는 달이 지평선 아래에 있어 ${r.mag > 0 ? '거의 ' : ''}보이지 않았습니다.` : '이날 달은 지구의 옅은 그림자(반그림자)만 스쳤습니다. 맨눈으로는 알아채기 어렵습니다.') + (r.w ? ' ' + SAID[r.w] : ' 미리 계산해 둔 예보를 적었을 가능성이 있습니다.');
  return r.v === 'near' ? '이날은 월식이 없었습니다. 대신 아래 때에는 맞는 월식이 있습니다.' : '적힌 날짜와 그 둘레에서 맞는 월식을 찾지 못했습니다.';
}
const moons = d => `${d.toFixed(1)}도 <span class="mut">(보름달 지름의 ${d < 0.5 ? '한 배가 안 됨' : (d / 0.52).toFixed(d < 5 ? 1 : 0) + '배'})</span>`;
function planetText(r) {
  const a = STAR[r.a], b = STAR[r.p], wide = /同|入/.test(r.r);
  const w = `${a}과 ${b}`; // 달·수성·금성 모두 받침이 있어 '과', '이'
  if (r.v === 'open') return r.gz ? '적힌 간지에 맞는 날을 찾을 수 없어 맞춰 보지 않았습니다.' : '날짜가 적혀 있지 않아 맞춰 보지 않았습니다.';
  if (r.v === 'ok') return `이날 밤 ${w}이 실제로 ${wide ? '같은 하늘 구역에 모여' : '가까이 붙어'} 있었습니다.`;
  if (r.v === 'faint') return `이날 ${w}이 가까웠지만, 해가 지고 두 별이 함께 떠 있는 때가 없었습니다.`;
  if (r.v === 'loose') return `이날 밤 ${w}이 비슷한 쪽에 있었지만, 기록의 표현만큼 가깝지는 않았습니다.`;
  if (r.v === 'near') return `이날은 ${w}이 멀리 떨어져 있었습니다. 대신 아래 날에는 가까웠습니다.`;
  return `이날 ${w}이 멀리 떨어져 있었고, 앞뒤 40일 안에도 가까워진 날이 없었습니다.`;
}
const localClock = (t, p) => { const j = t + PLACES[p][2] / 360 + 0.5; return clock((j - Math.floor(j)) * 24); };

function detail(r, view) {
  const wiki = 'https://zh.wikisource.org/wiki/' + encodeURI(r.u), src = r.b === 'joseon' ? `${SILLOK[r.bk] || r.bk}` : `${BOOK[r.b]} 권${+r.u.slice(-2) || { 四十七: 47, 四十八: 48, 四十九: 49 }[r.u.split('卷')[1]]}`;
  const J = r.e !== undefined ? E[r.e].jdn : r.J, dated = r.J && !(r.v === 'none' && /month|hui/.test(r.how));
  let h = `<p style="margin:0"><button type="button" class="chip back" data-back>목록으로</button></p><h3 style="font-size:22px;margin-top:6px">${NATION[r.n]} ${esc(reign(r))} ${dayName(r)}</h3><p class="mut" style="margin:2px 0 0">${dated ? X.dateText(J) : X.yearText(r.Y)}${r.f ? `, ${r.f === '朔' ? '초하루' : '그믐'}` : ''}, ${src}</p>`;
  h += `<p class="quote" lang="zh-Hant">${esc(r.q)}</p><span class="cite">원문 출처: ${src} · <a href="${wiki}" target="_blank" rel="noopener">위키문헌</a></span><p class="res">${badge(r.v)}<br>${{ solar: solarText, lunar: lunarText, planet: planetText }[r.k](r)}</p>`;
  if (NOTE[r.how] && r.v !== 'none' || r.how === 'gz-month') h += `<p class="mut">${NOTE[r.how]}</p>`;
  let map = null;
  if (r.k === 'solar') {
    if (r.e !== undefined) {
      const c = at(E[r.e], r.cc);
      h += sunBlock(E[r.e], r.cap, [`중국 ${PLACES[r.cc][0]}에서`, c.mag ? `${pct(c.mag)} 가려짐` : '보이지 않음']);
      map = E[r.e];
    }
    for (const [i, w] of r.c || []) {
      const e = E[i], m = Math.abs(e.month), my = at(e, r.cap), cm = at(e, r.cc);
      h += `<div class="cand"><p><b>${X.dateText(e.jdn)} ${X.ganzhi(e.jdn)}일</b></p><p>${WHY[w](r, e.year, m, X.ganzhi(e.jdn))} ${PLACES[r.cap][0]} ${my.mag ? pct(my.mag) : '안 보임'}, 중국 ${PLACES[r.cc][0]} ${cm.mag ? pct(cm.mag) : '안 보임'}.</p></div>`;
      map ??= e;
    }
    const seen = map && Math.max(...Object.values(PLACES).map(p => X.local(map, p[1], p[2]).mag)) > 0;
    if (seen) h += mapHtml(); else map = null;
  } else if (r.k === 'lunar') {
    if (r.umb !== undefined) h += facts([
      ['가장 깊을 때', r.umb >= 1 ? '달이 다 가려짐(개기)' : r.umb > 0 ? `달 지름의 ${pct(r.umb)} 가려짐` : '본그림자에 닿지 않음'],
      ['그때', `${localClock(r.t, r.cap)}, ${r.alt > 0 ? `달 높이 ${Math.round(r.alt)}도` : '달이 지평선 아래'}`],
      r.umb > 0 && r.mag > 0 && r.umb - r.mag > 0.03 && [`${PLACES[r.cap][0]}에서`, r.mag >= 1 ? '달이 다 가려진 모습까지 볼 수 있었음' : `달이 떠 있는 동안 ${pct(r.mag)}까지 가려짐`]]);
    if (r.c) { const [j, w, m, t] = r.c; h += `<div class="cand"><p><b>${X.dateText(j)} ${X.ganzhi(j)}일</b></p><p>${w === 'month' ? '간지가 같고 달이 다른 날입니다.' : w === 'day' ? `${Math.abs(j - r.J)}일 차이입니다.` : `${gzText(r.gz)}과 간지 한 글자가 다릅니다.`} ${localClock(t, r.cap)}에 ${m >= 1 ? '달이 다 가려졌습니다' : `달 지름의 ${pct(m)}가 가려졌습니다`}.</p></div>`; }
  } else {
    if (r.sep >= 0) h += facts([['두 별 사이', moons(r.sep)], r.vis && ['가장 가까운 때', localClock(r.t, r.cap)]]);
    if (r.c) h += `<div class="cand"><p><b>${X.dateText(r.c[0])} ${X.ganzhi(r.c[0])}일</b></p><p>${Math.abs(r.c[0] - r.J)}일 ${r.c[0] > r.J ? '뒤' : '앞'}이며, 두 별 사이가 ${r.c[1].toFixed(1)}도였습니다.</p></div>`;
  }
  h += `<p class="links"><a href="chronology.html#q=${encodeURIComponent(`${NATION[r.n]} ${r.K.replace(/ .*/, '')} ${r.y < 1 ? '즉위년' : r.y + '년'}`)}">이해의 다른 나라 보기</a></p>`;
  $('detail').innerHTML = h;
  redraw.delete('detail');
  if (map) putMap($('detail'), map, [r.cap, r.cc]);
  if (view === 'jump' || view && matchMedia('(max-width:860px)').matches) $('detail').scrollIntoView({ block: 'start' });
}
function pick(r, view, push = true) {
  picked = r;
  for (const b of $('list').querySelectorAll('button')) b.setAttribute('aria-current', String(b.dataset.id === r.id));
  detail(r, view);
  if (push) history.replaceState(null, '', '#' + r.id);
}

// ── 아무 해나 찾아보기
function search() {
  const y = +$('sy').value, Y = $('se').value === '1' ? y : 1 - y, p = $('sp').value;
  if (!y || Y < -60 || Y > 1911) { $('smsg').textContent = '기원전 61년부터 1911년 사이를 넣어 주세요.'; $('slist').innerHTML = $('sdetail').innerHTML = ''; return; }
  const L = E.filter(e => Math.abs(X.civil(e.jdn).y - Y) <= 5).map(e => [e, at(e, p)]).filter(x => x[1].mag >= 0.01);
  $('smsg').textContent = `${X.yearText(Y)} 앞뒤 5년 동안 ${PLACES[p][0]}에서 볼 수 있었던 일식 ${L.length}번`;
  const rec = new Map(R.filter(r => r.e !== undefined).map(r => [r.e, r]));
  $('slist').innerHTML = L.map(([e, l]) => `<li><button type="button" data-i="${e.i}"><span><b>${X.dateText(e.jdn)}</b> ${X.ganzhi(e.jdn)}일</span><span>${l.kind === 'total' ? '개기' : l.kind === 'annular' ? '금환' : pct(l.mag)}</span><span class="q">${rec.has(e.i) ? `${BOOK[rec.get(e.i).b]}에 기록 있음` : '실린 기록 없음'}</span></button></li>`).join('');
  $('sdetail').innerHTML = ''; redraw.delete('sdetail');
  const show = i => {
    const e = E[i];
    for (const b of $('slist').querySelectorAll('button')) b.setAttribute('aria-current', String(+b.dataset.i === i));
    $('sdetail').innerHTML = `<h3 style="font-size:22px">${X.dateText(e.jdn)} ${X.ganzhi(e.jdn)}일</h3>${sunBlock(e, p)}${rec.has(i) ? `<p class="links"><a href="#${rec.get(i).id}">${esc(rec.get(i).K)} 때의 기록 보기</a></p>` : ''}${mapHtml()}`;
    putMap($('sdetail'), e, [p]);
  };
  $('slist').onclick = ev => { const b = ev.target.closest('[data-i]'); if (b) show(+b.dataset.i); };
  const near = L.slice().sort((a, b) => Math.abs(X.civil(a[0].jdn).y - Y) - Math.abs(X.civil(b[0].jdn).y - Y))[0];
  if (near) show(near[0].i);
}

function fromHash(ev) {
  const r = R.find(x => '#' + x.id === location.hash);
  if (r) { Object.assign(F, { b: r.b, k: r.k, v: '', q: '' }); $('fq').value = ''; picked = r; refresh(); const n = R.filter(x => match(x)).indexOf(r); if (n >= shown) { shown = n + 5; drawList(); } pick(r, ev ? 'jump' : true, false); }
  return !!r;
}

$('sf').onsubmit = e => { e.preventDefault(); if (E.length) search(); };
try {
  const get = async f => { const r = await fetch(f); if (!r.ok) throw new Error(r.status); return r.json(); };
  const [el, rec, map] = await Promise.all([get('data/eclipse-elements.json'), get('data/sky-records.json'), get('data/east-asia.json').catch(() => null)]);
  E = X.unpack(el); land = map && map.land;
  for (const r of rec) r.find = [r.K, r.H, r.q, NATION[r.n], r.Y > 0 ? r.Y : `기원전 ${1 - r.Y}`, r.gz ? gzText(r.gz) + r.gz : '', r.bk || '', SILLOK[r.bk] || ''].join(' ');
  R = rec;
} catch {
  $('msg').textContent = '기록을 불러오지 못했습니다. 인터넷 연결을 확인하고 새로 고쳐 주세요.';
}
if (R.length) {
  for (const [id, key] of [['fb', 'b'], ['fk', 'k'], ['fv', 'v']]) $(id).onclick = e => {
    const b = e.target.closest('[data-v]'); if (!b) return;
    F[key] = b.dataset.v;
    if (key === 'b') { F.v = ''; if (!R.some(r => r.b === F.b && r.k === F.k)) F.k = 'solar'; }
    refresh(); $(id).querySelector(`[data-v="${F[key]}"]`)?.focus();
    const L = R.filter(r => match(r)); if (L.length && !L.includes(picked)) pick(L[0], false);
  };
  $('fq').oninput = () => { F.q = $('fq').value.trim(); refresh(); };
  $('list').onclick = e => { const b = e.target.closest('[data-id]'); if (b) pick(R.find(r => r.id === b.dataset.id), true); };
  $('more').onclick = () => { const n = shown; shown += PAGE; drawList(); $('list').children[n]?.querySelector('button').focus(); };
  $('detail').onclick = e => { if (e.target.closest('[data-back]')) { const b = $('list').querySelector('[aria-current=true]') || $('list'); b.scrollIntoView({ block: 'center' }); b.focus?.(); } };
  $('sp').innerHTML = Object.entries(PLACES).map(([k, p]) => `<option value="${k}"${k === 'hanyang' ? ' selected' : ''}>${p[0]}</option>`).join('');
  addEventListener('hashchange', fromHash);
  if (!fromHash()) { refresh(); pick(R[0], false, false); }
  search();
}
