// 토론 기록(data/debates.json)이 연구소 원칙을 지키는지 확인: node --test tests/debates.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const { debates } = JSON.parse(readFileSync(new URL('../data/debates.json', import.meta.url), 'utf8'));
const turnsOf = d => d.sections.flatMap(s => s.turns);

test('토론 id는 겹치지 않고 날짜 형식이 맞다', () => {
  assert.equal(new Set(debates.map(d => d.id)).size, debates.length);
  for (const d of debates) assert.match(d.date, /^\d{4}-\d{2}-\d{2}$/);
});

for (const d of debates) {
  test(`${d.id}: 강단과 재야의 발언 수와 자료 수가 같다`, () => {
    const turns = who => turnsOf(d).filter(t => t.who === who).length;
    const sources = view => d.sources.filter(s => s.view === view).length;
    assert.ok(turns('gang') > 0);
    assert.equal(turns('gang'), turns('jaeya'));
    assert.equal(sources('강단'), sources('재야'));
  });

  test(`${d.id}: 양쪽의 모든 발언에 출처가 있고, 자료는 모두 쓰인다`, () => {
    const ids = d.sources.map(s => s.id);
    assert.equal(new Set(ids).size, ids.length);
    const used = new Set();
    for (const t of turnsOf(d)) {
      assert.ok(d.cast[t.who], t.who);
      if (t.who !== 'mod') assert.ok(t.src?.length, t.text);
      for (const id of t.src || []) { assert.ok(ids.includes(id), id); used.add(id); }
    }
    assert.deepEqual(ids.filter(id => !used.has(id)), []);
    for (const s of d.sources) {
      assert.ok(['강단', '재야', '공통'].includes(s.view), s.id);
      assert.match(s.url, /^https:\/\//);
      assert.equal(!!s.quote, !!s.ko, s.id);
    }
  });

  test(`${d.id}: 끝에 뜻이 모인 점, 갈리는 점, 과제가 있다`, () => {
    assert.ok(d.agreed.length && d.split.length && d.next.length);
    for (const s of d.split) assert.ok(s.point && s.gang && s.jaeya);
  });
}
