import test from 'node:test';
import assert from 'node:assert/strict';
import { decodeSharedResult, encodeSharedResult } from '../js/share.js';

const summary = { score: 1250, maxCombo: 9, accuracy: 0.913, level: 6 };

test('결과를 코드로 만들었다가 그대로 복원한다', () => {
  const code = encodeSharedResult(summary, '2026-12-07');
  assert.match(code, /^[A-Za-z0-9_-]+$/);

  const decoded = decodeSharedResult(code);
  assert.deepEqual(decoded, {
    score: 1250,
    maxCombo: 9,
    accuracy: 91,
    level: 6,
    date: '2026-12-07',
  });
});

test('깨진 코드는 null이다', () => {
  assert.equal(decodeSharedResult(''), null);
  assert.equal(decodeSharedResult('!!!!'), null);
  assert.equal(decodeSharedResult('abc'), null);
  assert.equal(decodeSharedResult(encodeSharedResult(summary, '2026-12-07') + 'x'), null);
});

test('숫자가 아닌 값이 들어 있으면 null이다', () => {
  const code = btoa(JSON.stringify({ s: 'many', c: 1, a: 50, l: 2, d: '2026-12-07' }));
  assert.equal(decodeSharedResult(code), null);
});
