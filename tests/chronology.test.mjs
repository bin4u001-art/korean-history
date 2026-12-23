// 실행: node --test tests/chronology.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as C from '../js/chronology-core.js';
const data = JSON.parse(readFileSync(new URL('../data/chronology.json', import.meta.url)));
const years = q => C.convert(data, q).results.map(r => r.year);
const has = (q, y) => assert.ok(years(q).includes(y), `${q} → ${years(q)} (기대 ${y})`);
const only = (q, y) => assert.deepEqual(years(q), [y], q);

test('간지', () => {
  for (const [y, g] of [[-56, '갑자'], [391, '신묘'], [395, '을미'], [1592, '임진'], [1910, '경술'], [-36, '갑신']]) assert.equal(C.yearGanzhi(y).ko, g);
  assert.equal(C.ganzhiIndex('갑축'), -1);
  assert.equal(years('신묘년').includes(391), true);
  assert.equal(years('신묘년').every(y => C.yearGanzhi(y).ko === '신묘'), true);
});
test('왕력', () => {
  only('세종 25년', 1443); only('광개토왕 원년', 392); only('무령왕 23년', 523); only('무녕왕 23', 523); only('혁거세 원년', -56);
  only('인조 14년', 1636); only('선조 임진년', 1592); only('세종 즉위년', 1418); only('世宗 二十五年', 1443); only('충숙왕 후8년', 1339); only('동명성왕 원년', -36);
  has('선덕왕 3년', 634); has('선덕왕 3년', 782); has('고종 19년', 1232); has('고종 19년', 1882); only('고려 고종 19년', 1232); only('조선 고종 19년', 1882);
  only('숙종 40년', 1714); only('공양왕 4년', 1392); has('유리왕 10년', -9); has('유리왕 10년', 33);
});
test('연호', () => {
  has('영락 5년', 395); has('永樂五年', 1407); only('광무 원년', 1897); only('건양 원년', 1896); has('대흥 56년', 792); has('보력 4년', 777); has('함화 11년', 841);
  only('당 정관 19년', 645); only('숭정 9년', 1636); only('개국 503년', 1894); has('建安元年', 196); only('만력 20년', 1592); has('五鳳元年', -56); only('전한 오봉 원년', -56);
  has('大宝元年', 701); only('일본 대보 원년', 701);
});
test('서기와 단기', () => {
  only('기원전 57년', -56); only('BC 57', -56); only('391', 391); only('단기 4293년', 1960); assert.equal(C.yearLabel(-56), '기원전 57년');
  assert.deepEqual(years('0년'), []);
});
test('음력 날짜', () => {
  const at = (q, i = 0) => { const d = C.convert(data, q).results[i].date, s = C.fromJdn(d.jdn); return `${s.year}-${s.month}-${s.day} ${C.dayGanzhi(d.jdn).ko}`; };
  assert.equal(at('선조 25년 4월 13일'), '1592-5-23 임인');
  assert.equal(at('선조 25년 4월 임인일'), '1592-5-23 임인');
  assert.equal(at('태조 1년 7월 17일', 1), '1392-8-5 병신');
  assert.equal(at('인조 14년 12월 14일'), '1637-1-9 갑신');
  assert.equal(at('양력 1592년 5월 23일'), '1592-5-23 임인');
  assert.equal(C.convert(data, '양력 1592-5-23').results[0].date.month, 4);
  assert.match(C.convert(data, '진흥왕 3년 3월 1일').results[0].dateNote, /1000년/);
  for (let j = data.lunar.start; j < C.toJdn(1911, 1, 1); j += 17) { const l = C.jdnToLunar(data, j); assert.equal(C.lunarToJdn(data, l.year, l.month, l.day, l.leap), j); }
  for (let j = 1700000; j < 2420000; j += 997) { const d = C.fromJdn(j); assert.equal(C.toJdn(d.year, d.month, d.day), j); }
});
test('범위를 벗어난 햇수는 알린다', () => {
  const r = C.convert(data, '세종 40년').results[0]; assert.equal(r.year, 1458); assert.match(r.warn, /32년/);
  assert.equal(C.convert(data, 'ㅁㄴㅇ').results.length, 0);
});
test('같은 해 비교', () => {
  const s = C.kingsInYear(data, 395).map(x => x.king.name + x.label);
  assert.deepEqual(s, ['광개토왕4년', '아신왕4년', '내물 이사금40년', '이시품왕50년']);
  const e = C.erasInYear(data, 1592); assert.deepEqual(e.kr, []); assert.ok(e.cn.some(x => x.era.name === '만력' && x.n === 20)); assert.ok(e.jp.some(x => x.era.hanja === '文祿'));
});
test('왕력 자료가 이어진다', () => {
  for (const kd of data.kingdoms) kd.kings.forEach((raw, i) => {
    const k = C.asKing(raw); assert.ok(k.accession <= k.first && k.first <= k.last, k.name);
    if (i) assert.ok(k.accession - C.asKing(kd.kings[i - 1]).last <= 1, k.name);
  });
  for (const g of Object.values(data.eras)) for (const e of g.map(C.asEra)) assert.ok(e.first <= e.last, e.hanja);
});
test('여러 가지 적는 법', () => {
  const day = q => { const r = C.convert(data, q).results[0], d = C.fromJdn(r.date.jdn); return `${d.year}-${d.month}-${d.day}`; };
  for (const q of ['1592.4.13', '1592-4-13', '1592년 4월 13일', '선조 25년 4월 13일 임인', '선조 25년(1592) 4월 13일', '선조 25년 임진 4월 13일']) assert.equal(day(q), '1592-5-23', q);
  assert.equal(day('양력 1592.5.23'), '1592-5-23');
  assert.deepEqual(years('1443~1450년'), []); assert.deepEqual(years('99999'), []);
  only('선조 25년 임진', 1592); assert.match(C.convert(data, '선조 25년 계사').results[0].warn, /임진년/);
  assert.match(C.convert(data, '선조 25년 4월 13일 계묘').results[0].dateNote, /임인일/);
});
test('1896년부터는 양력으로 읽는다', () => {
  const day = q => { const d = C.fromJdn(C.convert(data, q).results[0].date.jdn); return `${d.year}-${d.month}-${d.day}`; };
  assert.equal(day('광무 9년 11월 17일'), '1905-11-17'); assert.equal(day('융희 4년 8월 29일'), '1910-8-29');
  assert.equal(day('음력 광무 9년 10월 21일'), '1905-11-17'); assert.equal(day('조선 고종 31년 6월 21일'), '1894-7-23');
  assert.match(C.convert(data, '양력 1637년 1월 9일').results[0].dateNote, /1636년/);
});
test('본이름을 먼저 보인다', () => {
  assert.equal(years('조선 순종 원년')[0], 1907); assert.equal(years('선덕왕 3년')[0], 782); assert.equal(years('태조 1년')[0], 918);
});
