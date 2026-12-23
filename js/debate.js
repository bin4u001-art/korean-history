// 역사 토론: data/debates.json의 토론 기록을 대화 모양으로 보여 주고, 브라우저 음성으로 읽어 줍니다.
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const day = s => { const [y, m, d] = s.split('-').map(Number); return `${y}년 ${m}월 ${d}일`; };
const VIEWS = [['강단', '강단사학 자료'], ['재야', '재야사학 자료'], ['공통', '공통 자료 (사료 원문, 양쪽 주장이 함께 실린 기사)']];
const PER_MIN = 330; // 소리로 읽는 빠르기 어림값(1분에 읽는 글자 수)
const ext = (url, text) => /^https?:\/\//.test(url) ? `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(text)}</a>` : esc(text);

let data, cur;

// 상단 메뉴는 휴대폰에서 여러 줄이 되므로 높이를 재서 '소리로 듣기' 줄이 가려지지 않게 합니다.
const nav = document.querySelector('.sitenav');
new ResizeObserver(() => document.documentElement.style.setProperty('--nav', nav.offsetHeight + 'px')).observe(nav);

function sourceHtml(s) {
  return `<li id="${cur.id}-${s.id}" tabindex="-1"><b>${esc(s.title)}</b><span class="meta">${esc(s.by)}</span>${
    s.quote ? `<blockquote><p lang="zh-Hant">${esc(s.quote)}</p><p>${esc(s.ko)}</p></blockquote>` : ''
  }<p>${esc(s.note)}</p><span class="cite">출처: ${ext(s.url, s.where)}</span></li>`;
}

function turnHtml(t, i) {
  const src = (t.src || []).map(id => cur.sources.find(s => s.id === id));
  return `<div class="t ${t.who}" data-i="${i}"><b>${esc(cur.cast[t.who].name)}</b><p>${esc(t.text)}</p>${
    src.length ? `<span class="cite">근거: ${src.map(s => `<a href="#${cur.id}-${s.id}">${esc(s.title)}</a>`).join(', ')}</span>` : ''}</div>`;
}

function show(d) {
  stop();
  cur = d;
  const turns = d.sections.flatMap(s => s.turns);
  const minutes = Math.round(turns.reduce((n, t) => n + t.text.length, 0) / PER_MIN);
  const count = v => d.sources.filter(s => s.view === v).length;
  let i = 0;
  $('one').innerHTML = `<p class="meta">${esc(d.label)} · ${day(d.date)}</p><h2>${esc(d.title)}</h2><p class="ask">${esc(d.question)}</p>
   <div class="cast">${['gang', 'jaeya'].map(w => `<div class="${w}"><b>${esc(d.cast[w].name)}</b>${esc(d.cast[w].role)}</div>`).join('')}</div>
   <p class="note">두 토론자는 실제 인물이 아니라, 공개된 글과 연구를 바탕으로 AI가 꾸민 가상 인물입니다. 연구자의 검수를 받기 전의 기록이니, 인용할 때는 아래 자료의 원문을 확인해 주세요.</p>
   <div class="play" id="play" hidden><button type="button" id="go">소리로 듣기</button><button type="button" class="sub" id="again" hidden>처음부터</button><span>약 ${minutes}분</span></div>
   ${d.sections.map(s => `<h3>${esc(s.title)}</h3>${s.turns.map(t => turnHtml(t, i++)).join('')}`).join('')}
   <section class="end"><h3>뜻이 모인 점</h3><ul>${d.agreed.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
   <h3>갈리는 점</h3>${d.split.map(x => `<div class="split"><h4>${esc(x.point)}</h4><div class="two"><p class="gang"><b>강단 측</b>${esc(x.gang)}</p><p class="jaeya"><b>재야 측</b>${esc(x.jaeya)}</p></div></div>`).join('')}
   <h3>더 연구할 과제</h3><ul>${d.next.map(x => `<li>${esc(x)}</li>`).join('')}</ul></section>
   <section class="end"><h3>근거 자료</h3><p class="meta">강단사학 ${count('강단')}건, 재야사학 ${count('재야')}건, 공통 ${count('공통')}건</p>
   ${VIEWS.map(([v, name]) => `<h3>${name}</h3><ul class="srcs">${d.sources.filter(s => s.view === v).map(sourceHtml).join('')}</ul>`).join('')}</section>`;
  document.title = `${d.title} · 역사 토론 · 한국사 연구소`;
  for (const a of $('list').querySelectorAll('a')) a.toggleAttribute('aria-current', a.hash === '#' + d.id);
  setupVoice(turns);
}

/* 소리로 듣기: 문장마다 나누어 읽습니다(긴 글을 한 번에 주면 중간에 끊기는 브라우저가 있음). */
const synth = window.speechSynthesis;
const PITCH = { mod: 1, gang: .8, jaeya: 1.2 };
let at = 0, run = 0, playing = false, list = [];

function setupVoice(turns) {
  list = turns; at = 0;
  if (!synth || !window.SpeechSynthesisUtterance) return;
  $('play').hidden = false;
  $('go').onclick = () => playing ? stop() : speak();
  $('again').onclick = () => { stop(); at = 0; speak(); };
  label();
}
function label() {
  if (!$('go')) return;
  $('go').textContent = playing ? '멈추기' : at ? '이어 듣기' : '소리로 듣기';
  $('again').hidden = !at;
}
function mark(i) {
  document.querySelector('.t.on')?.classList.remove('on');
  const el = i == null ? null : document.querySelector(`.t[data-i="${i}"]`);
  if (!el) return;
  el.classList.add('on');
  el.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}
function stop() {
  run++; playing = false;
  synth?.cancel();
  mark(null); label();
}
async function speak() {
  const mine = ++run;
  playing = true;
  for (; at < list.length; at++) {
    label(); mark(at);
    const t = list[at];
    for (const s of t.text.match(/[^.?!]+[.?!]*\s*/g)) {
      const ok = await say(s, t.who);
      if (mine !== run) return;
      if (!ok) { stop(); $('play').querySelector('span').textContent = '이 기기에서는 한국어 음성을 재생하지 못했습니다.'; return; }
    }
  }
  at = 0; stop();
}
function say(text, who) {
  return new Promise(done => {
    const u = say.now = new SpeechSynthesisUtterance(text); // 변수에 잡아 두지 않으면 끝 신호가 오지 않는 브라우저가 있음
    const voice = synth.getVoices().find(v => /^ko/i.test(v.lang));
    if (voice) u.voice = voice;
    u.lang = 'ko-KR'; u.pitch = PITCH[who] ?? 1;
    u.onend = () => done(true);
    u.onerror = () => done(false);
    synth.speak(u);
  });
}
addEventListener('pagehide', () => synth?.cancel());

/* 주소: #d0은 토론, #d0-sagi는 그 토론의 자료 */
function route() {
  const [id, src] = decodeURIComponent(location.hash.slice(1)).split('-');
  const d = data.debates.find(x => x.id === id) || data.debates[0];
  const fresh = d !== cur;
  if (fresh) show(d);
  if (src) { const el = $(`${d.id}-${src}`); if (el) { el.scrollIntoView(); el.focus({ preventScroll: true }); } }
  else if (fresh && location.hash) scrollTo(0, 0);
}

try {
  const res = await fetch('data/debates.json', { cache: 'no-cache' });
  if (!res.ok) throw new Error(res.status);
  data = await res.json();
  data.debates.sort((a, b) => b.date.localeCompare(a.date));
  $('list').innerHTML = data.debates.map(d => `<li><a href="#${d.id}">${esc(d.title)}<small>${esc(d.label)} · ${day(d.date)}</small></a></li>`).join('');
  if (data.planned) $('plan').innerHTML = `<h2>${esc(data.planned.label)}</h2><p>${esc(data.planned.title)}</p><ul>${data.planned.points.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
  $('up').innerHTML = data.upcoming.map(x => `<li>${esc(x)}</li>`).join('');
  route();
  addEventListener('hashchange', route);
} catch (e) {
  console.warn(e);
  $('one').innerHTML = '<p>토론 기록을 불러오지 못했습니다. 인터넷 연결을 확인하고 새로 고침해 주세요.</p>';
}
