// 유물 전시관: data/artifacts.json을 기본으로 보여 주고,
// Firestore의 artifacts 컬렉션에 자료가 있으면 같은 id끼리 덮어쓰거나 새로 더합니다.
// 문서 형식은 data/artifacts.json의 항목과 같습니다. (hidden: true 이면 숨김, featured: true 이면 이달의 유물)
import { firebaseConfig } from './firebase-config.js';

const ERAS = [
  ['ancient', '고대 전시실', '고조선부터 삼국·가야·남북국시대까지'],
  ['goryeo', '고려 전시실', '청자와 대장경, 금속활자의 시대'],
  ['joseon', '조선 전시실', '훈민정음과 기록, 과학과 지도의 시대'],
  ['modern', '근현대 전시실', '개항과 대한제국, 독립운동의 시대'],
];
const ERA = Object.fromEntries(ERAS.map(e => [e[0], e]));
const ec = e => `var(--e-${e})`;
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const $ = id => document.getElementById(id);

// 이달의 유물 해설 (예시 글)
const FEATURE = {
  id: 'incense',
  month: '2027년 1월',
  author: '시민연구원 (예시 글)',
  body: [
    '1993년 겨울, 부여 능산리의 절터를 발굴하던 조사단은 물이 고인 진흙 구덩이에서 금빛 향로를 찾아냈습니다. 공기가 통하지 않는 진흙에 묻혀 있었던 덕분에 1,400여 년이 지났는데도 녹이 거의 슬지 않았습니다.',
    '아래에서 위로 읽어 보면 향로는 하나의 세계입니다. 맨 아래 용이 연꽃 봉오리 같은 몸체를 입에 물고 떠받치고, 몸체에는 연꽃잎과 물고기·새 같은 물가 생물이 있습니다. 뚜껑에는 74개 남짓한 산봉우리가 겹겹이 솟고, 그 사이로 신선과 짐승, 폭포와 나무가 숨어 있습니다. 꼭대기에는 다섯 악사가 악기를 연주하고, 봉황이 날개를 펴고 섰습니다.',
    '불교의 연꽃과 도교의 신선 세계가 한 몸에 어울린 이 향로는 사비 시대 백제 사람들이 꿈꾼 이상향을 보여 줍니다. 왕실의 제사와 관련된 절에서 나온 만큼, 나라의 안녕을 비는 의식에 쓰였을 것으로 봅니다.',
  ],
};

let ITEMS = [];

function yearText(y) {
  if (y == null) return '';
  const n = Math.floor(y);
  return n < 0 ? `기원전 ${-n}년 무렵` : `${n}년`;
}

function thumb(it, cls = '') {
  if (it.img) return `<img src="${esc(it.img.src)}" alt="${esc(it.name)}" loading="lazy" decoding="async"${cls}>`;
  return `<div class="empty"><div><b>□</b>사진 준비 중<br>(사용 조건 확인 중)</div></div>`;
}

function card(it) {
  return `<button class="card" type="button" data-open="${esc(it.id)}" style="--ec:${ec(it.era)}">
    <div class="thumb">${thumb(it)}</div>
    <div class="tx"><b>${esc(it.name)}</b><small>${esc(it.period)}</small>${it.model3d ? '<span class="ins b3">3D</span>' : ''}${it.inscr ? '<span class="ins">원문·번역</span>' : ''}</div></button>`;
}

function renderRooms(filter = 'all') {
  $('chips').innerHTML = [['all', '전체']].concat(ERAS.map(e => [e[0], e[1].replace(' 전시실', '')]), [['3d', '3D로 보기']])
    .map(([k, n]) => `<button type="button" data-era="${k}" aria-pressed="${k === filter}">${n}</button>`).join('');
  $('roomlist').innerHTML = ERAS.filter(e => filter === 'all' || filter === '3d' || e[0] === filter).map(([k, name, sub]) => {
    const list = ITEMS.filter(i => i.era === k && (filter !== '3d' || i.model3d));
    if (!list.length) return '';
    return `<section class="room" style="--ec:${ec(k)}"><header><h3>${name}</h3><span>${sub} · ${list.length}점</span></header>
      <div class="cards">${list.map(card).join('')}</div></section>`;
  }).join('');
}

function renderFeature() {
  const it = ITEMS.find(i => i.featured) || ITEMS.find(i => i.id === FEATURE.id) || ITEMS[0];
  if (!it) return;
  const custom = it.featured && it.featureBody;
  const body = custom ? String(it.featureBody).split(/\n+/) : (it.id === FEATURE.id ? FEATURE.body : [it.desc]);
  const month = (custom && it.featureMonth) || FEATURE.month;
  const author = (custom && it.featureAuthor) || FEATURE.author;
  $('feat').innerHTML = `<figure>${it.img ? `<img src="${esc(it.img.src)}" alt="${esc(it.name)}" decoding="async">` : `<div class="empty" style="height:260px"><div><b>□</b>사진 준비 중</div></div>`}</figure>
    <div><p class="k">${esc(month)} · ${esc(ERA[it.era]?.[1] || '')}</p><h3>${esc(it.name)}</h3>
    ${body.map(p => `<p>${esc(p)}</p>`).join('')}
    <p class="by">글: ${esc(author)}${it.img ? ` · 사진: ${esc(it.img.by)}, ${esc(it.img.lic)}` : ''}</p>
    <div class="acts"><button type="button" data-open="${esc(it.id)}">유물 카드 보기</button></div></div>`;
}

// 지도: 경도 120.5~131.8, 위도 33~44.2 범위를 등장방형 투영(위도 38도 보정)
const K = Math.cos(38 * Math.PI / 180), S = 600 / 11.2;
const proj = (lat, lng) => [(lng - 120.5) * K * S, (44.2 - lat) * S];
function renderMap() {
  const on = ITEMS.filter(i => typeof i.lat === 'number' && typeof i.lng === 'number');
  const off = ITEMS.filter(i => !on.includes(i));
  // 가까운 점(10px 안)끼리 한 무리로 묶기
  const groups = [];
  on.forEach(it => {
    const [x, y] = proj(it.lat, it.lng);
    const g = groups.find(g => Math.hypot(g.x - x, g.y - y) < 10);
    if (g) g.items.push(it); else groups.push({ x, y, items: [it] });
  });
  groups.forEach((g, i) => { g.n = i; const r = [...new Set(g.items.map(it => it.region || it.place))], pre = r[0].split(' ')[0];
    g.place = r.length > 1 && r.every(x => x.startsWith(pre + ' ')) ? pre + ' ' + r.map(x => x.slice(pre.length + 1)).join('·') : r.join('·'); });
  $('dots').innerHTML = groups.map(g => {
    const one = g.items.length === 1, it = g.items[0];
    const lng = g.items.reduce((a, i) => a + i.lng, 0) / g.items.length, right = one && it.labelSide ? it.labelSide === 'r' : !(lng > 125.5 && lng < 127.2);
    const lab = one ? (it.short || it.name) : `${g.place} ${g.items.length}점`;
    const tx = g.x + (right ? 11 : -11);
    return `<g class="dot" ${one ? `data-open="${esc(it.id)}"` : `data-grp="${g.n}"`} tabindex="0" role="button" aria-label="${esc(lab)}">
      <circle class="hit" cx="${g.x.toFixed(1)}" cy="${g.y.toFixed(1)}" r="14" fill="transparent"/>
      <circle cx="${g.x.toFixed(1)}" cy="${g.y.toFixed(1)}" r="${one ? 6.5 : 9}" fill="${one ? ec(it.era) : '#1d1b19'}"/>
      ${one ? '' : `<text x="${g.x.toFixed(1)}" y="${(g.y + 4).toFixed(1)}" text-anchor="middle" style="fill:#fff;stroke:none;font-size:11px">${g.items.length}</text>`}
      <text x="${tx.toFixed(1)}" y="${(g.y + 4).toFixed(1)}" text-anchor="${right ? 'start' : 'end'}">${esc(lab)}</text></g>`;
  }).join('');
  $('legend').innerHTML = ERAS.map(e => `<span><i style="background:${ec(e[0])}"></i>${e[1].replace(' 전시실', '')}</span>`).join('') + '<span><i style="background:#1d1b19"></i>여러 점</span>';
  $('places').innerHTML = groups.map(g => `<li id="pl-${g.n}"><b>${esc(g.place)}</b>${g.items.map(it =>
    `<button type="button" data-open="${esc(it.id)}"><i style="background:${ec(it.era)}"></i>${esc(it.name)}</button>`).join('')}</li>`).join('');
  $('nomap').innerHTML = off.length ? `출토지가 알려지지 않아 지도에 없는 유물: ${off.map(i => `<button type="button" data-open="${esc(i.id)}">${esc(i.name)}</button>`).join(', ')}` : '';
}
function showGroup(n) {
  document.querySelectorAll('#places li').forEach(li => li.classList.toggle('on', li.id === 'pl-' + n));
  const li = $('pl-' + n); if (li) li.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function renderTimeline() {
  let last = '';
  $('tl').innerHTML = ERAS.flatMap(([k, name]) => {
    const list = ITEMS.filter(i => i.era === k).sort((a, b) => (a.year ?? 0) - (b.year ?? 0));
    return [`<li class="era" style="--ec:${ec(k)}"><span>${name.replace(' 전시실', '')}</span></li>`].concat(list.map(it =>
      `<li style="--ec:${ec(k)}"><div class="yr">${esc(it.when || yearText(it.year))}</div><button type="button" data-open="${esc(it.id)}"><b>${esc(it.name)}</b></button><div class="mut" style="font-size:14px">${esc(it.period.split(',')[0])}</div></li>`));
  }).join('');
}

function renderCredits() {
  const m3 = ITEMS.filter(it => it.model3d).map(it => `<li><b>3D · ${esc(it.model3d.title)}</b>: ${esc(it.model3d.by)} · ${esc(it.model3d.lic)} · <a href="${esc(it.model3d.page)}" target="_blank" rel="noopener">Sketchfab</a></li>`).join('');
  $('credlist').innerHTML = m3 + ITEMS.map(it => it.img
    ? `<li><b>${esc(it.name)}</b>: ${esc(it.img.by)} · ${esc(it.img.lic)} · <a href="${esc(it.img.page)}" target="_blank" rel="noopener">위키미디어 공용</a></li>`
    : `<li><b>${esc(it.name)}</b>: 사진 없음 (사용 조건 확인 중)</li>`).join('');
}

function open(id) {
  const it = ITEMS.find(i => i.id === id); if (!it) return;
  const facts = [['시대', it.period], ['지정', it.grade], ['출토·제작', it.place], ['소장', it.holder]].filter(f => f[1]);
  const tr = it.inscr ? `<div class="inscr"><div class="mut" style="font-size:13px;font-weight:700">원문 (${esc(it.inscr.where || '')})</div>
      <div class="o" lang="zh-Hant">${esc(it.inscr.orig)}</div><div class="t">${esc(it.inscr.ko)}</div>
      <a href="translation.html?text=${encodeURIComponent(it.inscr.orig.replace(/\s+/g, ''))}">한문 번역실에서 읽기 →</a></div>` : '';
  $('dbody').innerHTML = `<button class="x" type="button" aria-label="닫기" data-close>×</button>
    ${it.model3d ? `<div class="v3" id="v3"><button type="button" class="v3go" data-3d="${esc(it.id)}"><b>3D로 돌려 보기</b><span>손가락으로 돌리고, 두 손가락으로 확대해요</span></button></div>` : ''}
    <figure>${it.img ? `<img src="${esc(it.img.src)}" alt="${esc(it.name)}" decoding="async">
      <figcaption>사진: ${esc(it.img.by)} · ${esc(it.img.lic)} · <a href="${esc(it.img.page)}" target="_blank" rel="noopener">출처 보기</a></figcaption>`
      : `<div class="empty"><div><b>□</b>사진 준비 중<br>사용 조건을 확인할 수 있는 사진을 찾는 중입니다</div></div>`}</figure>
    <div class="bd" style="--ec:${ec(it.era)}"><p class="k">${esc(ERA[it.era]?.[1] || '')}</p><h3 id="dt">${esc(it.name)}</h3>
    ${it.alt ? `<p class="alt2">${esc(it.alt)}</p>` : ''}
    <dl class="facts">${facts.map(f => `<div><dt>${f[0]}</dt><dd>${esc(f[1])}</dd></div>`).join('')}</dl>
    <p style="margin:0">${esc(it.desc)}</p>${tr}
    <div class="acts">${typeof it.lat === 'number' ? '<button type="button" data-go="map">지도에서 보기</button>' : ''}<button type="button" data-go="timeline">연표에서 보기</button></div></div>`;
  const d = $('dlg');
  if (!d.open) d.showModal();
  d.querySelector('.dlg').scrollTop = 0;
  try { history.replaceState(null, '', '#a-' + id); } catch (e) {}
}
function show3d(id) {
  const it = ITEMS.find(i => i.id === id), m = it && it.model3d; if (!m) return;
  const src = `https://sketchfab.com/models/${encodeURIComponent(m.uid)}/embed?autostart=1&ui_theme=dark&ui_infos=0&ui_watermark_link=0&ui_help=0&ui_settings=0&ui_vr=0&ui_ar=0&dnt=1`;
  $('v3').innerHTML = `<div class="v3f"><iframe title="${esc(m.title)} 3D 모델" src="${src}" allow="autoplay; fullscreen; xr-spatial-tracking" allowfullscreen></iframe></div>
    <div class="v3c">${m.same ? '' : `<b>비교 유물: ${esc(m.title)}</b> ${esc(m.note || '')}<br>`}3D 모델: ${esc(m.by)} · ${esc(m.lic)} · <a href="${esc(m.page)}" target="_blank" rel="noopener">Sketchfab에서 보기</a></div>`;
}
function close() { const d = $('dlg'); if (d.open) d.close(); }
$('dlg').addEventListener('close', () => { try { history.replaceState(null, '', location.pathname); } catch (e) {} });
$('dlg').addEventListener('click', e => {
  if (e.target === $('dlg') || e.target.closest('[data-close]')) return close();
  const b3 = e.target.closest('[data-3d]'); if (b3) return show3d(b3.dataset['3d']);
  const g = e.target.closest('[data-go]');
  if (g) { close(); $(g.dataset.go).scrollIntoView({ behavior: 'smooth' }); }
});
document.addEventListener('click', e => {
  const o = e.target.closest('[data-open]'); if (o && !o.closest('dialog')) { open(o.dataset.open); return; }
  const c = e.target.closest('#chips button'); if (c) renderRooms(c.dataset.era);
  const g = e.target.closest('[data-grp]'); if (g) showGroup(g.dataset.grp);
});
document.addEventListener('keydown', e => {
  const o = e.target.closest?.('g.dot'); if (o && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); o.dataset.open ? open(o.dataset.open) : showGroup(o.dataset.grp); }
});

function renderAll() {
  const cur = document.querySelector('#chips [aria-pressed=true]')?.dataset.era || 'all';
  renderFeature(); renderRooms(cur); renderMap(); renderTimeline(); renderCredits();
}

// 1) 저장소의 기본 자료
try {
  ITEMS = await (await fetch('data/artifacts.json')).json();
} catch (e) { console.warn('유물 자료를 불러오지 못했습니다', e); }
renderAll();
const m = location.hash.match(/^#a-(.+)$/); if (m) open(decodeURIComponent(m[1]));

// 2) Firestore artifacts 컬렉션 (있으면 덮어쓰기·추가)
if (firebaseConfig) {
  try {
    const V = '13.5.1';
    const { initializeApp } = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-app.js`);
    const { getFirestore, collection, getDocs } = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-firestore.js`);
    const snap = await getDocs(collection(getFirestore(initializeApp(firebaseConfig)), 'artifacts'));
    if (!snap.empty) {
      const byId = new Map(ITEMS.map(i => [i.id, i]));
      snap.docs.forEach(d => { const v = { ...d.data(), id: d.id }; byId.set(d.id, { ...(byId.get(d.id) || {}), ...v }); });
      ITEMS = [...byId.values()].filter(i => !i.hidden && ERA[i.era]);
      renderAll();
    }
  } catch (e) { console.warn('Firestore 유물 자료를 불러오지 못했습니다', e); }
}
