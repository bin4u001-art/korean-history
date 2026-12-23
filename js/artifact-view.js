// 유물 상세 창의 내용. 유물 전시관(museum.js)과 선비와 걷기(walk.js)가 함께 씁니다. 모양은 css/artifact.css에 있습니다.
import { photoHtml, textHtml, linkHtml } from './cite.js';

export const ERAS = [
  ['ancient', '고대 전시실', '고조선부터 삼국·가야·남북국시대까지'],
  ['goryeo', '고려 전시실', '청자와 대장경, 금속활자의 시대'],
  ['joseon', '조선 전시실', '훈민정음과 기록, 과학과 지도의 시대'],
  ['modern', '근현대 전시실', '개항과 대한제국, 독립운동의 시대'],
];
export const ERA = Object.fromEntries(ERAS.map(e => [e[0], e]));
export const ec = e => `var(--e-${e})`;
export const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// 3D가 있으면 창을 열자마자 바로 3D 뷰어를 띄움
function viewer(m) {
  const src = `https://sketchfab.com/models/${encodeURIComponent(m.uid)}/embed?autostart=1&ui_theme=dark&ui_infos=0&ui_watermark_link=0&ui_help=0&ui_settings=0&ui_vr=0&ui_ar=0&dnt=1`;
  return `<div class="v3"><div class="v3h${m.same ? '' : ' cmp'}"><b>${m.same ? '3D' : '비교 3D'}</b>${esc(m.label || '')}<br><small>손가락으로 돌리고, 두 손가락으로 벌려 확대해요.</small></div><div class="v3f"><iframe title="${esc(m.title)} 3D 모델" src="${src}" allow="autoplay; fullscreen; xr-spatial-tracking" allowfullscreen></iframe></div>
    <div class="cite">3D: ${esc(m.title)} · ${esc(m.by || '제작자 확인 필요')} · ${esc(m.lic || '이용 조건 확인 필요')} · ${linkHtml(m.page, 'Sketchfab')}</div></div>`;
}

const rows = (list, more = '') => list.length ? `<dl class="facts${more}">${list.map(f => `<div><dt>${esc(f[0])}</dt><dd>${esc(f[1])}</dd></div>`).join('')}</dl>` : '';

// it.text가 있으면 사진 없이 글만(고대관의 글 판), it.facts가 있으면 정해진 항목 대신 그 표를 보여 줌
// acts는 맨 아래에 넣을 단추들입니다(HTML)
export function detail(it, acts) {
  const facts = it.facts ? [['시대', it.when], ...it.facts] : it.text ? [] : [['시대', it.period], ['지정', it.grade], ['출토·제작', it.place], ['소장', it.holder]].filter(f => f[1]);
  const tr = it.inscr ? `<div class="inscr"><div class="mut" style="font-size:13px;font-weight:700">원문</div>
      <div class="o" lang="zh-Hant">${esc(it.inscr.orig)}</div><div class="t">${esc(it.inscr.ko)}</div>
      <a href="translation.html?text=${encodeURIComponent(it.inscr.orig.replace(/\s+/g, ''))}">한문 번역실에서 읽기 →</a>
      <span class="cite">원문 출처: ${esc(it.inscr.where || '')} · ${linkHtml(it.inscr.from) || '<b>옮긴 판본 확인 필요</b>'}</span></div>` : '';
  return `<button class="x" type="button" aria-label="닫기" data-close>×</button>
    ${it.model3d ? viewer(it.model3d) : ''}
    ${it.text ? '' : `<figure>${it.img ? `<img src="${esc(it.img.src)}" alt="${esc(it.name)}" decoding="async">
      <figcaption class="cite">${photoHtml(it.img)}</figcaption>`
      : `<div class="empty"><div><b>□</b>사진 준비 중<br>사용 조건을 확인할 수 있는 사진을 찾는 중입니다</div></div>`}</figure>`}
    <div class="bd" style="--ec:${ec(it.era)}"><p class="k">${esc(it.hall || ERA[it.era]?.[1] || '')}${it.text ? ' · ' + esc(it.when) : ''}</p><h3 id="dt">${esc(it.name)}</h3>
    ${it.alt ? `<p class="alt2">${esc(it.alt)}</p>` : ''}
    ${rows(facts)}
    <p style="margin:0">${esc(it.desc)}</p><span class="cite">${textHtml(it.src)}</span>${it.years ? `<h4>연표</h4>${rows(it.years, ' wide')}` : ''}${tr}${it.note ? `<p class="note">${esc(it.note)}</p>` : ''}
    <div class="acts">${acts}</div></div>`;
}
