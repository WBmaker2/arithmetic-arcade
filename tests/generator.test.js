import test from 'node:test';
import assert from 'node:assert/strict';
import { createSeededRng, createGenerator, difficultyFor } from '../js/generator.js';

test('같은 시드에서 같은 수열이 나온다', () => {
  const a = createSeededRng(42);
  const b = createSeededRng(42);
  const seqA = Array.from({ length: 5 }, () => a());
  const seqB = Array.from({ length: 5 }, () => b());
  assert.deepEqual(seqA, seqB);
  for (const n of seqA) assert.ok(n >= 0 && n < 1);
});

test('레벨 7 이상은 마지막 난이도 행을 쓴다', () => {
  assert.deepEqual(difficultyFor(1).ops, ['+']);
  assert.equal(difficultyFor(1).max, 9);
  assert.equal(difficultyFor(7), difficultyFor(6));
  assert.equal(difficultyFor(99), difficultyFor(6));
});

test('레벨 1은 덧셈만, 피연산자는 0~9', () => {
  const gen = createGenerator({ rng: createSeededRng(1) });
  for (let i = 0; i < 50; i += 1) {
    const p = gen.next(1);
    assert.equal(p.op, '+');
    assert.ok(p.a >= 0 && p.a <= 9);
    assert.ok(p.b >= 0 && p.b <= 9);
    assert.equal(p.answer, p.a + p.b);
  }
});

test('뺄셈 결과는 음수가 아니다', () => {
  const gen = createGenerator({ rng: createSeededRng(2) });
  for (let i = 0; i < 200; i += 1) {
    const p = gen.next(3);
    if (p.op !== '-') continue;
    assert.ok(p.answer >= 0);
    assert.equal(p.answer, p.a - p.b);
  }
});

test('나눗셈은 나머지가 0이고 피제수는 b×q다', () => {
  const gen = createGenerator({ rng: createSeededRng(3) });
  let seen = 0;
  for (let i = 0; i < 300; i += 1) {
    const p = gen.next(5);
    if (p.op !== '÷') continue;
    seen += 1;
    assert.equal(p.a % p.b, 0);
    assert.equal(p.answer, p.a / p.b);
    assert.ok(Number.isInteger(p.answer));
  }
  assert.ok(seen > 20, `나눗셈 문제가 ${seen}개뿐`);
});

test('직전 5문제와 같은 문제가 나오지 않는다', () => {
  const gen = createGenerator({ rng: createSeededRng(4) });
  const recent = [];
  for (let i = 0; i < 300; i += 1) {
    const p = gen.next(6);
    const key = `${p.a}${p.op}${p.b}`;
    assert.ok(!recent.includes(key), `중복: ${key}`);
    recent.push(key);
    if (recent.length > 5) recent.shift();
  }
});

test('사소한 문제(0 더하기, 1 곱하기)는 나오지 않는다', () => {
  const gen = createGenerator({ rng: createSeededRng(5) });
  for (let i = 0; i < 300; i += 1) {
    const p = gen.next(6);
    if (p.op === '+') assert.ok(p.a > 0 && p.b > 0);
    if (p.op === '×') assert.ok(p.a > 1 && p.b > 1);
    if (p.op === '÷') assert.ok(p.b > 1 && p.answer > 1);
    if (p.op === '-') assert.ok(p.a > p.b);
  }
});

test('ops 옵션으로 연산을 제한한다', () => {
  const gen = createGenerator({ rng: createSeededRng(6) });
  for (let i = 0; i < 50; i += 1) {
    const p = gen.next(6, { ops: ['×'] });
    assert.equal(p.op, '×');
  }
});

test('문제에는 id, level, createdAt이 채워진다', () => {
  const gen = createGenerator({ rng: createSeededRng(7), now: () => 1700000000000 });
  const p1 = gen.next(2);
  const p2 = gen.next(2);
  assert.notEqual(p1.id, p2.id);
  assert.equal(p1.level, 2);
  assert.equal(p1.createdAt, 1700000000000);
});
