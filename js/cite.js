// 사진·지도·자료의 오른쪽 아래에 적는 출처 글. 모양은 css/nav.css의 .cite에 있습니다.
// 출처를 모르면 추측해서 적지 않고 '확인 필요'라고 밝힙니다.
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const SITE = { 'commons.wikimedia.org': '위키미디어 공용', 'zh.wikisource.org': '위키문헌', 'encykorea.aks.ac.kr': '한국민족문화대백과사전' };
const siteOf = url => { try { return SITE[new URL(url).hostname]; } catch { return ''; } };

export const linkHtml = (url, text) => /^https?:\/\//.test(url || '') ? `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(text || siteOf(url) || '원본 보기')}</a>` : '';

// 사진 하나의 출처를 글자로. img = { by: 저작자·소장처, lic: 이용 조건, page: 원본 주소 }
export const photoText = img => '사진: ' + ([img.by, img.lic].filter(Boolean).join(' · ') || '출처 확인 필요');
// 원본 주소까지 이은 HTML
export const photoHtml = img => [esc(photoText(img)), linkHtml(img.page)].filter(Boolean).join(' · ');
// 해설 글의 바탕이 된 자료
export const textHtml = (url, label = '해설 출처') => `${label}: ${linkHtml(url) || '<b>확인 필요</b>'}`;
