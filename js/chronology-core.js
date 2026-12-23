// 연대 환산기의 계산 부분. 화면과 무관해 다른 도구에서도 불러 쓸 수 있습니다.
// 자료는 data/chronology.json, 연도는 천문학식 정수입니다(서기 1년=1, 기원전 1년=0, 기원전 57년=-56).
// 왕: [이름, 한자, 즉위한 해, 원년, 마지막 해, 참고, 다른 이름]
// 연호: [나라, 이름, 한자, 원년, 마지막 해, 참고, 다른 이름, 같은 해 표에 보이기 시작하는 해]

const STEM = ['갑', '을', '병', '정', '무', '기', '경', '신', '임', '계'], STEM_H = [...'甲乙丙丁戊己庚辛壬癸'];
const BRANCH = ['자', '축', '인', '묘', '진', '사', '오', '미', '신', '유', '술', '해'], BRANCH_H = [...'子丑寅卯辰巳午未申酉戌亥'];
const mod = (a, n) => ((a % n) + n) % n;

/* ---------- 간지 ---------- */
export const ganzhiName = i => ({ index: mod(i, 60), ko: STEM[mod(i, 10)] + BRANCH[mod(i, 12)], hanja: STEM_H[mod(i, 10)] + BRANCH_H[mod(i, 12)] });
export const yearGanzhi = year => ganzhiName(year - 4);
export const dayGanzhi = jdn => ganzhiName(jdn + 49);
export function ganzhiIndex(text) {
  const [a, b] = [...text];
  const s = Math.max(STEM.indexOf(a), STEM_H.indexOf(a)), t = Math.max(BRANCH.indexOf(b), BRANCH_H.indexOf(b));
  if (s < 0 || t < 0 || s % 2 !== t % 2) return -1;
  return mod(6 * s - 5 * t, 60);
}

/* ---------- 서기 ---------- */
export const yearLabel = year => year > 0 ? `서기 ${year}년` : `기원전 ${1 - year}년`;
export const yearShort = year => year > 0 ? `${year}` : `기원전 ${1 - year}`;

// 율리우스일(정오 기준 정수). 1582년 10월 15일부터 그레고리력, 그 전은 율리우스력입니다.
export function toJdn(y, m, d, gregorian = y * 10000 + m * 100 + d >= 15821015) {
  const a = Math.floor((14 - m) / 12), yy = y + 4800 - a, mm = m + 12 * a - 3;
  const base = d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4);
  return gregorian ? base - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045 : base - 32083;
}
export function fromJdn(jdn, gregorian = jdn >= 2299161) {
  let b = 0, c = jdn + 32082;
  if (gregorian) { const a = jdn + 32044; b = Math.floor((4 * a + 3) / 146097); c = a - Math.floor(146097 * b / 4); }
  const d = Math.floor((4 * c + 3) / 1461), e = c - Math.floor(1461 * d / 4), m = Math.floor((5 * e + 2) / 153);
  return { year: 100 * b + d - 4800 + Math.floor(m / 10), month: m + 3 - 12 * Math.floor(m / 10), day: e - Math.floor((153 * m + 2) / 5) + 1, gregorian };
}

/* ---------- 음력 (1000~1910년) ---------- */
// 해마다 16진수 다섯 자리: 윤달 크기(1비트), 윤달 자리(4비트), 1~12월 크기(12비트, 1이면 30일)
const lunarCache = new WeakMap();
function lunarYears(data) {
  let t = lunarCache.get(data.lunar);
  if (t) return t;
  t = [];
  let jdn = data.lunar.start;
  for (let i = 0; i < data.lunar.data.length; i += 5) {
    const v = parseInt(data.lunar.data.slice(i, i + 5), 16), leap = (v >> 12) & 15, months = [];
    const put = (month, isLeap, big) => { months.push({ month, leap: isLeap, days: big ? 30 : 29, start: jdn }); jdn += big ? 30 : 29; };
    for (let m = 1; m <= 12; m++) {
      put(m, false, (v >> (12 - m)) & 1);
      if (leap === m) put(m, true, (v >> 16) & 1);
    }
    t.push(months);
  }
  t.end = jdn;
  lunarCache.set(data.lunar, t);
  return t;
}
export const lunarMonths = (data, year) => lunarYears(data)[year - data.lunar.from] || null;
export function lunarToJdn(data, year, month, day = 1, leap = false) {
  const m = (lunarMonths(data, year) || []).find(x => x.month === month && x.leap === leap);
  return m && day >= 1 && day <= m.days ? m.start + day - 1 : null;
}
export function jdnToLunar(data, jdn) {
  const t = lunarYears(data);
  if (jdn < data.lunar.start || jdn >= t.end) return null;
  let i = t.length - 1;
  while (t[i][0].start > jdn) i--;
  const m = t[i].filter(x => x.start <= jdn).pop();
  return { year: data.lunar.from + i, month: m.month, leap: m.leap, day: jdn - m.start + 1 };
}

/* ---------- 왕력 ---------- */
export const asKing = k => ({ name: k[0], hanja: k[1], accession: k[2], first: k[3], last: k[4], note: k[5] || '', alias: k[6] || '' });
export const asEra = e => ({ state: e[0], name: e[1], hanja: e[2], first: e[3], last: e[4], note: e[5] || '', alias: e[6] || '', shown: e[7] || e[3] });
export const nth = n => n === 1 ? '원년' : `${n}년`;

// 그해의 임금마다 햇수와, 칭원법을 바꾸어 셌을 때의 햇수
export function kingsInYear(data, year) {
  const out = [];
  for (const kd of data.kingdoms) for (const raw of kd.kings) {
    const k = asKing(raw);
    if (year < k.accession || year > k.last) continue;
    const n = year - k.first + 1, same = k.first === k.accession;
    const label = n < 1 ? '즉위년' : nth(n);
    const m = same ? year - k.accession : year - k.accession + 1; // 다른 방법으로 센 햇수
    out.push({ kingdom: kd, king: k, n, label, method: same ? '즉위년칭원' : '유년칭원', other: { method: same ? '유년칭원' : '즉위년칭원', label: m < 1 ? '즉위년' : nth(m) } });
  }
  return out;
}
export function erasInYear(data, year) {
  const pick = list => list.map(asEra).filter(e => year >= e.shown && year <= e.last).map(era => ({ era, n: year - era.first + 1, label: nth(year - era.first + 1) }));
  return { kr: pick(data.eras.kr), cn: pick(data.eras.cn), jp: pick(data.eras.jp) };
}

/* ---------- 입력 풀이 ---------- */
// 같은 글자로 볼 이체자·일본 약자
const VARIANT = {};
for (const p of '宝寶 霊靈 亀龜 万萬 暦曆 歴曆 寛寬 徳德 斉齊 観觀 応應 禄祿 寿壽 国國 豊豐 峰烽 真眞 啟啓 淸清 靑青 即卽 顕顯 隠隱 恵惠 献獻 覇霸 頴穎 譲讓 竜龍 継繼 乹乾 册冊 吴吳 励勵 为爲 开開 兴興 庆慶 龙龍 汉漢 贞貞 观觀 宁寧 寧寧 广廣 圣聖 历曆 绍紹 绪緒 统統 顺順 会會 荣榮 庄莊 荘莊 閏閏 闰閏 閔閔 赞贊 満滿'.split(' ')) VARIANT[p[0]] = p[1];
export const normalize = s => [...s.normalize('NFKC').toLowerCase()].map(c => VARIANT[c] || c).join('').replace(/[\s·.,()'"“”‘’]/g, '').replace(/령/g, '녕');

const NUM_H = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 正: 1, 元: 1, 원: 1, 정: 1 };
function number(s) {
  if (/^\d+$/.test(s)) return +s;
  if (NUM_H[s]) return NUM_H[s];
  let sum = 0, cur = 0;
  for (const c of s) {
    if (c === '百') { sum += (cur || 1) * 100; cur = 0; }
    else if (c === '十') { sum += (cur || 1) * 10; cur = 0; }
    else if (c === '廿') { sum += 20; cur = 0; }
    else if (c === '卅') { sum += 30; cur = 0; }
    else cur = NUM_H[c] || 0;
  }
  return sum + cur;
}
const N = '\\d+|[一二三四五六七八九十百廿卅]+';
const GZ = `[${STEM.join('')}${STEM_H.join('')}][${BRANCH.join('')}${BRANCH_H.join('')}]`;

// 앞에 붙은 나라 이름. 값은 왕력의 나라 id 또는 연호의 나라 이름 앞부분입니다.
const STATES = {
  고구려: ['gg', '고구려'], 高句麗: ['gg', '고구려'], 백제: ['bj'], 百濟: ['bj'], 통일신라: ['sl', '신라'], 신라: ['sl', '신라'], 新羅: ['sl', '신라'],
  금관가야: ['gy'], 가야: ['gy'], 발해: ['bh', '발해'], 渤海: ['bh', '발해'], 고려: ['gr', '고려'], 高麗: ['gr', '고려'], 후백제: ['후백제'], 태봉: ['태봉'], 후고구려: ['태봉'],
  조선: ['js', '조선', '대한제국'], 朝鮮: ['js', '조선', '대한제국'], 대한제국: ['js', '대한제국'],
  전한: ['전한'], 서한: ['전한'], 前漢: ['전한'], 西漢: ['전한'], 후한: ['후한'], 동한: ['후한'], 後漢: ['후한'], 東漢: ['후한'], 한: ['전한', '후한'], 漢: ['전한', '후한'],
  조위: ['위'], 위: ['위'], 魏: ['위', '북위'], 촉한: ['촉한'], 촉: ['촉한'], 蜀: ['촉한'], 오: ['오'], 吳: ['오'], 서진: ['서진'], 동진: ['동진'], 진: ['서진', '동진', '진'], 晉: ['서진', '동진'], 陳: ['진('],
  신: ['신'], 현한: ['현한'], 대위: ['대위'], 후금: ['후금'],
  유송: ['송(유송)'], 남제: ['남제'], 양: ['양'], 梁: ['양', '후량'], 북위: ['북위'], 北魏: ['북위'], 동위: ['동위'], 서위: ['서위'], 북제: ['북제'], 북주: ['북주'], 전진: ['전진'], 북연: ['북연'],
  수: ['수'], 隋: ['수'], 당: ['당'], 唐: ['당'], 후량: ['후량'], 후당: ['후당'], 후진: ['후진'], 후주: ['후주'], 요: ['요'], 遼: ['요'], 송: ['송'], 宋: ['송'], 금: ['금'], 金: ['금'], 원: ['원'], 元: ['원'], 북원: ['북원'],
  명: ['명'], 明: ['명'], 남명: ['남명'], 청: ['청', '후금'], 清: ['청', '후금'], 일본: ['일본'], 日本: ['일본'],
};
const bare = s => { const t = s.replace(/(대왕|여왕|왕|大王|女王|王|거서간|차차웅|이사금|마립간)$/, ''); return t.length > 1 ? t : s; };

const nameIndexCache = new WeakMap();
function nameIndex(data) {
  let list = nameIndexCache.get(data);
  if (list) return list;
  list = [];
  const keys = (...names) => new Set(names.filter(Boolean).flatMap(n => { const k = normalize(n); return [k, bare(k)]; }));
  const rank = k => new Map([...k.alias.split(' ').map(a => [a, 1]), [k.name, 2], [k.hanja, 2]].filter(x => x[0]).map(([a, r]) => [normalize(a), r]));
  for (const kd of data.kingdoms) for (const raw of kd.kings) {
    const k = asKing(raw);
    list.push({ kind: 'king', group: kd.id, kingdom: kd, item: k, rank: rank(k), keys: keys(k.name, k.hanja, ...k.alias.split(' ')) });
  }
  for (const g of ['kr', 'cn', 'jp']) for (const raw of data.eras[g]) {
    const e = asEra(raw);
    list.push({ kind: 'era', from: g, group: e.state, item: e, rank: rank(e), keys: rank(e) });
  }
  nameIndexCache.set(data, list);
  return list;
}
export function findNames(data, name) {
  const list = nameIndex(data), q = normalize(name), hit = (key, ok = () => true) => list.filter(x => (x.keys.has(key) || (x.kind === 'king' && x.keys.has(bare(key)))) && ok(x)).sort((a, b) => (b.rank.get(key) || 0) - (a.rank.get(key) || 0)); // 본이름, 다른 이름, '왕'을 뺀 이름 순서
  let found = q ? hit(q) : [];
  if (!found.length) for (const s of Object.keys(STATES).sort((a, b) => b.length - a.length)) {
    const st = normalize(s);
    if (!q.startsWith(st) || q.length === st.length) continue;
    found = hit(q.slice(st.length), x => STATES[s].some(p => x.kind === 'king' ? x.group === p : x.group.startsWith(p)));
    if (found.length) break;
  }
  return found;
}
const newYearNote = (lunar, y) => lunar.year === y ? '' : `음력으로는 아직 ${lunar.year}년(${yearGanzhi(lunar.year).ko}년)이어서 그해의 임금과 연호를 보여 줍니다.`;
// 월·일을 양력으로 읽을 해인지: 조선은 1896년, 일본은 1873년부터 공문서에 양력을 썼습니다.
const usesSolar = (r) => r.from === 'cn' ? false : r.year >= (r.from === 'jp' ? 1873 : 1896);
const nameOf = x => x.kind === 'king' ? `${x.kingdom.name.split('·')[0]} ${x.item.name}` : `${x.item.state} ${x.item.name}(${x.item.hanja})`;

// 옛 연대 글을 풀어 { results: [{ year, title, note, warn, date }], message } 로 돌려줍니다.
export function convert(data, text) {
  const plain = text.normalize('NFKC').replace(/\(\s*(서기|기원전)?\s*\d+\s*년?\s*\)/g, '') // '세종 25년(1443)'의 풀이는 뺌
    .replace(/(\d+)\s*[.\-/]\s*(\d{1,2})\s*[.\-/]\s*(\d{1,2})\.?(?!\d)/, '$1년$2월$3일') // 1592.4.13
    .replace(/(\d{3,4})\s*[.\-/]\s*(\d{1,2})\.?\s*$/, '$1년$2월');
  let q = normalize(plain);
  if (!q) return { results: [], message: '' };
  const fail = message => ({ results: [], message });

  // 양력 날짜 → 음력
  let m = q.match(/^양력(기원전|bc|-)?(\d+)년(\d+)월(\d+)일?$/);
  if (m) {
    const y = m[1] ? 1 - m[2] : +m[2], jdn = toJdn(y, +m[3], +m[4]), back = fromJdn(jdn);
    if (back.month !== +m[3] || back.day !== +m[4]) return fail('달력에 없는 날짜입니다. 월과 일을 확인해 주세요.');
    const lunar = jdnToLunar(data, jdn);
    if (!lunar) return fail(`음력 날짜는 ${data.lunar.from}년부터 ${data.lunar.to}년까지 바꿀 수 있습니다.`);
    return { results: [{ year: lunar.year, title: `양력 ${m[1] ? '기원전 ' : ''}${m[2]}년 ${+m[3]}월 ${+m[4]}일`, date: { ...lunar, jdn, solar: true }, dateNote: newYearNote(lunar, y) }], message: '' };
  }
  const saysLunar = /^음력/.test(q);
  q = q.replace(/^음력/, '');

  // 뒤쪽의 월·일
  let md = null;
  m = q.match(new RegExp(`(년|年|${GZ})(윤|閏)?(정|正|${N})(?:월|月)(?:(${N})(?:일|日)?)?(?:(${GZ})(?:일|日)?)?$`));
  if (m) {
    md = { leap: !!m[2], month: number(m[3]), day: m[4] ? number(m[4]) : null, gz: m[5] ? ganzhiIndex(m[5]) : null };
    if (md.gz === -1) return fail(`'${m[5]}'은(는) 육십갑자에 없는 짝입니다.`);
    q = q.slice(0, m.index) + m[1];
  }

  // '선조 25년 임진'처럼 햇수 뒤에 붙은 간지는 떼어 두었다가 맞는지 확인합니다.
  let check = null;
  m = q.match(new RegExp(`^(.*(?:원|元|${N})(?:년|年))(${GZ})(?:년|年)?$`));
  if (m && ganzhiIndex(m[2]) >= 0) { q = m[1]; check = ganzhiIndex(m[2]); }

  let results = [], message = '';
  const add = (year, title, extra = {}) => results.push({ year, title, ...extra });

  const acc = q.match(/^(.+?)(?:즉위년|卽位年|즉위)$/);
  const num = q.match(new RegExp(`^(.*?)(후|後)?(원|元|${N})(?:년|年)$`)) || q.match(/^(.*?)(후|後)?(\d+)$/);
  const gz = q.match(new RegExp(`^(.*?)(${GZ})(?:년|年)?$`));

  if (acc) for (const x of findNames(data, acc[1])) if (x.kind === 'king')
    add(x.item.accession, `${nameOf(x)} 즉위년`, { from: x.from, note: x.item.note });

  if (!results.length && num) {
    const [, head, , ns] = num, n = number(ns);
    const west = head.match(/^(기원전|bc|bce|-|서기|기원후|ad|ce|단기|단군기원|檀紀|檀君紀元)?$/);
    if (west) {
      const w = west[1] || '';
      if (n < 1) return fail('0년은 없습니다. 기원전 1년 다음이 서기 1년입니다.');
      const y = /^(기원전|bc|bce|-)$/.test(w) ? 1 - n : /^(단|檀)/.test(w) ? n - 2333 : n;
      if (Math.abs(y) > 3000) return fail('연도가 너무 큽니다. 1592년 4월 13일처럼 나누어 넣어 주세요.');
      add(y, w && /^(단|檀)/.test(w) ? `단기 ${n}년` : yearLabel(y));
    } else {
      // '충숙왕 후4년'처럼 복위한 뒤의 햇수도 받습니다.
      let found = num[2] ? findNames(data, head + '後').concat(findNames(data, head + '후')) : [];
      if (!found.length) found = findNames(data, head + (num[2] || ''));
      found = [...new Set(found)];
      if (n < 1 && found.length) return fail('햇수는 원년(1년)부터 셉니다.');
      let inside = found.filter(x => x.item.first + n - 1 <= x.item.last);
      const direct = inside.filter(x => !(x.item.shown > x.item.first + n - 1)); // 뒤에 이어 센 기년(숭정 기원)보다 본래 연호 먼저
      if (direct.length) inside = direct;
      for (const x of inside.length ? inside : found) {
        const year = x.item.first + n - 1, over = year > x.item.last, max = x.item.last - x.item.first + 1;
        add(year, `${nameOf(x)} ${nth(n)}`, { from: x.from, note: x.item.note, warn: over ? `${x.item.name}${x.kind === 'king' ? '의 재위' : ' 연호'}는 ${nth(max)}(${yearShort(x.item.last)})까지입니다. 그대로 이어 센 값이니 원문을 확인해 주세요.` : '' });
      }
    }
  }

  if (!results.length && gz) {
    const i = ganzhiIndex(gz[2]), g = i < 0 ? null : ganzhiName(i);
    if (!gz[1]) {
      if (!g) return fail(`'${gz[2]}'은(는) 육십갑자에 없는 짝입니다. 천간과 지지를 확인해 주세요.`);
      for (let y = -56 + mod(i - yearGanzhi(-56).index, 60); y <= 1910; y += 60) add(y, `${yearShort(y)}년`, { cycle: true });
      message = `${g.ko}년(${g.hanja})은 60년마다 돌아옵니다. 해당하는 해를 고르거나, '선조 ${g.ko}년'처럼 임금 이름을 함께 넣어 보세요.`;
    } else if (g) {
      const found = findNames(data, gz[1]);
      for (const x of found) for (let y = x.kind === 'king' ? x.item.accession : x.item.first; y <= x.item.last; y++)
        if (yearGanzhi(y).index === i) add(y, `${nameOf(x)} ${y < x.item.first ? '즉위년' : nth(y - x.item.first + 1)} ${g.ko}년`, { from: x.from, note: x.item.note });
      if (found.length && !results.length) return fail(`${found.map(nameOf).join(', ')} 때에는 ${g.ko}년(${g.hanja})이 없습니다.`);
    }
  }

  if (!results.length) for (const x of findNames(data, q)) // 이름만 넣었을 때
    add(x.item.first, `${nameOf(x)} ${x.kind === 'king' ? '재위 ' + yearShort(x.item.accession) : yearShort(x.item.first)}~${yearShort(x.item.last)}`, { from: x.from, note: x.item.note, nameOnly: true });

  if (!results.length) return fail("알아볼 수 없는 연대입니다. '세종 25년', '영락 5년', '선조 임진년', '기원전 57년'처럼 넣어 주세요.");

  if (check !== null) {
    const fit = results.filter(r => yearGanzhi(r.year).index === check);
    if (fit.length) results = fit;
    else for (const r of results) r.warn = [r.warn, `이 해는 ${yearGanzhi(r.year).ko}년입니다. 적어 주신 ${ganzhiName(check).ko}년과 맞지 않으니 원문을 확인해 주세요.`].filter(Boolean).join(' ');
  }
  if (md) for (const r of results) addDate(data, r, md, saysLunar);
  return { results, message };
}

// 결과에 월·일을 붙입니다. 바꿀 수 없으면 까닭을 dateNote에 적습니다.
function addDate(data, r, md, saysLunar) {
  const solar = !saysLunar && !md.leap && usesSolar(r), mn = `${md.leap ? '윤' : ''}${md.month}월`, head = `${solar ? '양력' : '음력'} ${yearShort(r.year)}년`;
  let start, days;
  if (solar) {
    if (md.month < 1 || md.month > 12) { r.dateNote = `${md.month}월은 없습니다.`; return; }
    start = toJdn(r.year, md.month, 1);
    days = (md.month === 12 ? toJdn(r.year + 1, 1, 1) : toJdn(r.year, md.month + 1, 1)) - start;
  } else {
    const table = lunarMonths(data, r.year);
    if (!table) { r.dateNote = `음력 날짜는 ${data.lunar.from}년부터 ${data.lunar.to}년까지만 바꿀 수 있어, 연도만 환산했습니다.`; return; }
    const mo = table.find(x => x.month === md.month && x.leap === md.leap);
    if (!mo) { r.dateNote = `${head}에는 ${mn}이 없습니다.`; return; }
    ({ start, days } = mo);
  }
  let day = md.day;
  if (day === null && md.gz !== null) {
    day = mod(md.gz - dayGanzhi(start).index, 60) + 1;
    if (day > days) { r.dateNote = `${head} ${mn}에는 ${ganzhiName(md.gz).ko}일이 없습니다.`; return; }
  }
  if (day !== null && (day < 1 || day > days)) { r.dateNote = `${head} ${mn}은 ${days}일까지입니다.`; return; }
  const jdn = start + (day || 1) - 1, notes = [];
  if (solar) {
    r.date = { ...(jdnToLunar(data, jdn) || {}), jdn, end: day ? null : start + days - 1, solar: true };
    notes.push("이때는 공문서에 양력을 써서 양력 날짜로 읽었습니다. 음력이면 앞에 '음력'을 붙여 주세요.");
  } else r.date = { year: r.year, month: md.month, leap: md.leap, day, jdn, end: day ? null : start + days - 1 };
  if (md.day !== null && md.gz !== null && dayGanzhi(jdn).index !== md.gz) notes.push(`이날의 일진은 ${dayGanzhi(jdn).ko}일로, 적어 주신 ${ganzhiName(md.gz).ko}일과 다릅니다. 원문이나 달력의 차이를 확인해 주세요.`);
  r.dateNote = notes.join(' ');
}
