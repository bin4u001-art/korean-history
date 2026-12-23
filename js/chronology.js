// 연대 환산기 화면. 계산은 js/chronology-core.js가 맡습니다.
import * as C from './chronology-core.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const EXAMPLES = ['광개토왕 5년', '영락 5년', '신묘년', '선조 25년 4월 13일', '무령왕 계묘년', '정관 19년', '기원전 57년', '양력 1443년 12월 30일'];

let data;
$('ask').onsubmit = e => { e.preventDefault(); if (data) go($('q').value); }; // 자료가 늦게 와도 새로 고쳐지지 않게 먼저 붙임
try {
  const res = await fetch('data/chronology.json');
  if (!res.ok) throw new Error(res.status);
  data = await res.json();
} catch {
  $('msg').textContent = '연대 자료를 불러오지 못했습니다. 인터넷 연결을 확인하고 새로 고쳐 주세요.';
}
function start() {
  $('examples').innerHTML = EXAMPLES.map(x => `<li><button type="button" class="chip" data-q="${esc(x)}">${esc(x)}</button></li>`).join('');
  $('examples').onclick = e => { const b = e.target.closest('[data-q]'); if (b) go(b.dataset.q); };
  setupPicker();
  setupKings();
  addEventListener('hashchange', () => read());
  read(true);
}

// 주소(#q=…)에 물음을 담아, 결과를 그대로 공유하고 뒤로 갈 수 있게 합니다.
// 같은 이름의 연호가 둘이면 고른 해(&y=…)도 함께 담습니다.
const hashOf = (q, year) => '#q=' + encodeURIComponent(q) + (year === null ? '' : '&y=' + year);
function go(q, year = null) {
  const h = hashOf(q.trim(), year);
  if (location.hash === h) read(); else location.hash = h;
}
function read(first) {
  const m = location.hash.match(/^#q=([^&]*)(?:&y=(-?\d+))?/);
  let q = '';
  try { q = m ? decodeURIComponent(m[1]) : ''; } catch { /* 잘린 주소 */ }
  if (m || !first) $('q').value = q; // 자료를 받는 동안 적은 글은 지우지 않음
  else if ($('q').value.trim()) return go($('q').value);
  const { results, message } = C.convert(data, q);
  $('msg').textContent = message || (results.length > 1 ? '이름이 같은 임금이나 연호가 있습니다. 찾는 해를 골라 주세요.' : '');
  $('cands').innerHTML = results.length > 1 ? results.map((r, i) => `<li><button type="button" class="chip" aria-pressed="false" data-i="${i}">${esc(r.title)}${r.cycle ? '' : ` → ${C.yearShort(r.year)}년`}</button></li>`).join('') : '';
  const choose = i => {
    for (const b of $('cands').querySelectorAll('button')) b.setAttribute('aria-pressed', String(+b.dataset.i === i));
    show(results[i]);
  };
  $('cands').onclick = e => { const b = e.target.closest('[data-i]'); if (b) { choose(+b.dataset.i); history.replaceState(null, '', hashOf(q, results[b.dataset.i].year)); } };
  if (!results.length || (results.length > 1 && results[0].cycle && !(m && m[2]))) { $('result').hidden = true; return; } // 간지만으로는 해를 정하지 않습니다.
  choose(Math.max(0, results.findIndex(r => m && m[2] && r.year === +m[2])));
}

const dateText = d => `${d.year > 0 ? d.year : '기원전 ' + (1 - d.year)}년 ${d.month}월 ${d.day}일`;
function dateHtml(d) {
  const lunar = d.year === undefined ? '' : `음력 ${d.year}년 ${d.leap ? '윤' : ''}${d.month}월${d.day ? ` ${d.day}일` : ''}`;
  const a = C.fromJdn(d.jdn), cal = x => x.gregorian ? '그레고리력' : '율리우스력';
  if (d.solar && d.end) return `<p class="date">양력 <b>${dateText(a)}</b>부터 <b>${dateText(C.fromJdn(d.end))}</b>까지입니다</p>`;
  if (d.end) return `<p class="date">${lunar}은 <b>${dateText(a)}</b>부터 <b>${dateText(C.fromJdn(d.end))}</b>까지입니다 <span class="mut">(${cal(a)})</span></p>`;
  const g = C.dayGanzhi(d.jdn), greg = C.fromJdn(d.jdn, true), week = '월화수목금토일'[d.jdn % 7];
  const pair = d.solar ? [`양력 ${dateText(a)}`, lunar] : [lunar, dateText(a)];
  return `<p class="date">${pair[0]}${pair[1] ? ` = <b>${pair[1]}</b>` : ''} <span class="mut">(${cal(a)}${a.gregorian ? '' : `, 그레고리력으로는 ${greg.month}월 ${greg.day}일`})</span><br><span class="mut">일진 ${g.ko}일(${g.hanja}), ${week}요일</span></p>`;
}

// 연호 자료의 출처. 근거를 적어 두지 않은 것은 확인이 필요하다고 밝힙니다.
const ERA_SRC = { 신라: '삼국사기 신라본기', 고구려: '광개토왕릉비' };
const eraSource = eras => [...new Set([...eras.kr.map(x => ERA_SRC[x.era.state] || `${x.era.state} 확인 필요`), ...(eras.cn.length ? ['중국 cn-era'] : []), ...(eras.jp.length ? ['일본 확인 필요'] : [])])].join(', ');

function show(r) {
  const y = r.year, g = C.yearGanzhi(y), kings = C.kingsInYear(data, y), eras = C.erasInYear(data, y), dan = y + 2333;
  const plain = r.title === C.yearLabel(y) || r.cycle;
  const eraRow = (label, list) => list.length ? `<div><dt>${label}</dt><dd>${list.map(x => `<span>${esc(x.era.state)} <b>${esc(x.era.name)} ${x.label}</b> ${esc(x.era.hanja)}</span>`).join(' ')}</dd></div>` : '';
  const eraHtml = eraRow('한국', eras.kr) + eraRow('중국', eras.cn) + eraRow('일본', eras.jp);
  $('out').innerHTML = `
  ${plain ? '' : `<p class="from">${esc(r.title)}</p>`}
  <div class="year"><span class="big">${C.yearLabel(y)}</span><span class="gz">${g.ko}년 ${g.hanja}</span>${dan > 0 ? `<span class="mut">단기 ${dan}년</span>` : ''}
   <span class="step"><button type="button" class="chip" data-go="${y - 1}">← ${C.yearShort(y - 1)}년</button><button type="button" class="chip" data-go="${y + 1}">${C.yearShort(y + 1)}년 →</button></span></div>
  ${r.date ? dateHtml(r.date) : ''}
  ${r.dateNote ? `<p class="warn">${esc(r.dateNote)}</p>` : ''}
  ${r.warn ? `<p class="warn">${esc(r.warn)}</p>` : ''}
  ${r.note ? `<p>${esc(r.note)}</p>` : ''}
  <div class="same"><div><h3>같은 해의 임금</h3>${kings.length ? `<table id="same"><thead><tr><th>나라</th><th>햇수</th><th>다른 방법으로 세면</th></tr></thead><tbody>${kings.map(k =>
    `<tr><td>${esc(k.kingdom.name)}</td><td><b>${esc(k.king.name)} ${k.label}</b> <span class="mut">${esc(k.king.hanja.replace(/後$/, ''))}</span></td><td class="mut" data-l="다른 방법으로 세면">${k.other.label} (${k.other.method})</td></tr>`).join('')}</tbody></table>` : '<p class="mut">이 해에 해당하는 왕력 자료가 없습니다.</p>'}${kings.length ? `<span class="cite">왕력 출처: ${esc([...new Set(kings.map(k => k.kingdom.src || `${k.kingdom.name} 확인 필요`))].join(', '))}</span>` : ''}</div>
  <div><h3>같은 해의 연호</h3>${eraHtml ? `<dl class="eras">${eraHtml}</dl>` : '<p class="mut">이 해에 해당하는 연호 자료가 없습니다.</p>'}${eraHtml ? `<span class="cite">연호 출처: ${esc(eraSource(eras))}</span>` : ''}</div></div>`;
  $('out').onclick = e => { const b = e.target.closest('[data-go]'); if (b) go(yearQuery(+b.dataset.go)); };
  $('result').hidden = false;
}
const yearQuery = y => y > 0 ? `${y}년` : `기원전 ${1 - y}년`;

function setupPicker() {
  const groups = data.kingdoms.map(k => ({ label: k.name, items: k.kings.map(C.asKing) }));
  const states = new Map();
  for (const [g, label] of [['kr', '한국 연호'], ['cn', '중국 연호'], ['jp', '일본 연호']]) for (const e of data.eras[g].map(C.asEra)) {
    const key = g === 'cn' ? `${label} · ${e.state}` : label;
    if (!states.has(key)) states.set(key, []);
    states.get(key).push(e);
  }
  for (const [label, items] of states) groups.push({ label, items });
  $('pk').innerHTML = groups.map((g, i) => `<option value="${i}">${esc(g.label)}</option>`).join('');
  const fill = () => {
    $('pn').innerHTML = groups[$('pk').value].items.map((x, i) => `<option value="${i}">${esc(x.name)} ${esc(x.hanja)} (${C.yearShort(x.first)}~${C.yearShort(x.last)})</option>`).join('');
    limit();
  };
  const item = () => groups[$('pk').value].items[$('pn').value];
  const limit = () => { const x = item(); $('py').max = x.last - x.first + 1; $('py').value = 1; };
  $('pk').onchange = fill; $('pn').onchange = limit;
  $('pick').onsubmit = e => {
    e.preventDefault();
    const x = item(), g = groups[$('pk').value], n = +$('py').value;
    // 고른 것 하나로 정해지도록 나라 이름과 한자를 붙입니다.
    const state = (x.state || g.label).replace(/[(·].*/, '');
    go(`${state} ${x.hanja} ${n}년`, x.first + n - 1);
  };
  fill();
}

function setupKings() {
  const bar = $('kbar'), body = $('kings').tBodies[0];
  bar.innerHTML = data.kingdoms.map((k, i) => `<button type="button" class="chip" data-k="${i}">${esc(k.name)}</button>`).join('');
  const draw = i => {
    for (const b of bar.children) b.setAttribute('aria-pressed', String(+b.dataset.k === i));
    const kd = data.kingdoms[i];
    body.innerHTML = kd.kings.map(C.asKing).map((k, j) => `<tr><td><button type="button" data-j="${j}">${esc(k.name)}</button> <span class="mut">${esc(k.hanja.replace(/後$/, ''))}</span></td><td data-l="즉위">${C.yearShort(k.accession)}</td><td data-l="원년">${C.yearShort(k.first)}</td><td data-l="마지막 해">${C.yearShort(k.last)}</td><td class="mut">${esc(k.note)}</td></tr>`).join('');
    body.onclick = e => {
      const b = e.target.closest('[data-j]');
      if (!b) return;
      go(`${kd.name.split('·')[0]} ${C.asKing(kd.kings[b.dataset.j]).hanja} 원년`, C.asKing(kd.kings[b.dataset.j]).first);
      document.querySelector('main').scrollIntoView();
    };
  };
  bar.onclick = e => { const b = e.target.closest('[data-k]'); if (b) draw(+b.dataset.k); };
  draw(0);
}

if (data) start(); // 위의 상수가 모두 준비된 뒤에 시작합니다.
