import test from 'node:test';
import assert from 'node:assert/strict';
import { createGenerator, createSeededRng, seedFromString } from '../js/generator.js';

function gcd(x, y) {
  let a = Math.abs(x);
  let b = Math.abs(y);
  while (b) [a, b] = [b, a % b];
  return a || 1;
}

function tenths(value) {
  return Math.round(value * 10);
}

test('seedFromString은 같은 문자열에 같은 시드를 준다', () => {
  assert.equal(seedFromString('2026-12-07'), seedFromString('2026-12-07'));
  assert.notEqual(seedFromString('2026-12-07'), seedFromString('2026-12-08'));
  assert.ok(Number.isInteger(seedFromString('abc')));
});

test('분수 모드는 기약분수 정답과 분모·분자를 준다', () => {
  const gen = createGenerator({ rng: createSeededRng(21) });
  let checked = 0;

  for (let i = 0; i < 300; i += 1) {
    const p = gen.next(6, { numberMode: 'fraction' });
    assert.equal(p.kind, 'fraction');

    const [n1, d1] = p.a.split('/').map(Number);
    const [n2, d2] = p.b.split('/').map(Number);
    assert.ok(d1 > 0 && d2 > 0 && n1 > 0 && n2 > 0);
    assert.ok(n1 < d1 && n2 < d2);

    const value = p.op === '+'
      ? n1 / d1 + n2 / d2
      : p.op === '-'
        ? n1 / d1 - n2 / d2
        : p.op === '×'
          ? (n1 / d1) * (n2 / d2)
          : (n1 / d1) / (n2 / d2);

    assert.ok(Math.abs(p.answer - value) < 1e-12);
    assert.ok(Math.abs(p.numerator / p.denominator - p.answer) < 1e-12);
    assert.equal(gcd(p.numerator, p.denominator), 1, '기약분수여야 한다');
    assert.ok(p.denominator > 0);
    if (p.op === '-') assert.ok(p.answer > 0, '뺄셈은 양수 결과만');
    checked += 1;
  }

  assert.equal(checked, 300);
});

test('소수 모드는 덧셈·뺄셈만 내고 한 자리 소수 정답을 준다', () => {
  const gen = createGenerator({ rng: createSeededRng(22) });

  for (let i = 0; i < 300; i += 1) {
    const p = gen.next(6, { numberMode: 'decimal' });
    assert.equal(p.kind, 'decimal');
    assert.ok(['+', '-'].includes(p.op));
    assert.ok(Math.abs(tenths(p.a) - p.a * 10) < 1e-9);
    assert.ok(Math.abs(tenths(p.b) - p.b * 10) < 1e-9);
    const expected = (p.op === '+' ? tenths(p.a) + tenths(p.b) : tenths(p.a) - tenths(p.b)) / 10;
    assert.equal(p.answer, expected);
    assert.ok(p.answer >= 0);
  }
});

test('음수 모드에서는 뺄셈 결과가 음수일 수 있다', () => {
  const gen = createGenerator({ rng: createSeededRng(23) });
  let negatives = 0;

  for (let i = 0; i < 500; i += 1) {
    const p = gen.next(6, { numberMode: 'negative' });
    assert.equal(p.kind, 'integer');
    if (p.op === '-') {
      assert.equal(p.answer, p.a - p.b);
      if (p.answer < 0) negatives += 1;
    }
  }

  assert.ok(negatives > 20, `음수 결과가 ${negatives}개뿐`);
});

test('기본 정수 모드는 뺄셈 결과가 음수가 아니다', () => {
  const gen = createGenerator({ rng: createSeededRng(24) });
  for (let i = 0; i < 300; i += 1) {
    const p = gen.next(6);
    assert.equal(p.kind, 'integer');
    if (p.op === '-') assert.ok(p.answer >= 0);
  }
});

test('세로셈 모드는 받아올림·받아내림이 있는 두 자리 문제를 낸다', () => {
  const gen = createGenerator({ rng: createSeededRng(31) });
  let plus = 0;
  let minus = 0;

  for (let i = 0; i < 200; i += 1) {
    const p = gen.next(3, { twoDigit: true });
    assert.equal(p.layout, 'column');
    assert.ok(p.a >= 10 && p.a <= 99);
    assert.ok(p.b >= 10 && p.b <= 99);
    assert.equal(p.answer, p.op === '+' ? p.a + p.b : p.a - p.b);
    if (p.op === '+') {
      plus += 1;
      assert.ok((p.a % 10) + (p.b % 10) >= 10, `받아올림 없음: ${p.a} + ${p.b}`);
    } else {
      minus += 1;
      assert.ok(p.a >= p.b);
      assert.ok(p.a % 10 < p.b % 10, `받아내림 없음: ${p.a} - ${p.b}`);
    }
  }

  assert.ok(plus > 10 && minus > 10, `plus ${plus}, minus ${minus}`);
});
