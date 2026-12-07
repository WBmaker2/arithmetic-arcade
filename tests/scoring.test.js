import test from 'node:test';
import assert from 'node:assert/strict';
import {
  accuracy,
  comboMultiplier,
  levelMultiplier,
  problemScore,
  timeLimitMs,
} from '../js/scoring.js';

test('레벨 배수는 레벨마다 0.25씩 오른다', () => {
  assert.equal(levelMultiplier(1), 1);
  assert.equal(levelMultiplier(5), 2);
  assert.equal(levelMultiplier(0), 1);
});

test('콤보 배수는 2.0에서 멈춘다', () => {
  assert.equal(comboMultiplier(0), 1);
  assert.equal(comboMultiplier(4), 1.4);
  assert.equal(comboMultiplier(10), 2);
  assert.equal(comboMultiplier(25), 2);
});

test('문제당 제한 시간은 3초 밑으로 내려가지 않는다', () => {
  assert.equal(timeLimitMs(1), 9500);
  assert.equal(timeLimitMs(2), 9000);
  assert.equal(timeLimitMs(14), 3000);
  assert.equal(timeLimitMs(30), 3000);
  assert.equal(timeLimitMs(2, true), 6300);
});

test('점수는 기본 점수 + 남은 시간 보너스다', () => {
  assert.equal(problemScore({ level: 1, combo: 1, timeLeftMs: 9500 }), 20);
  assert.equal(problemScore({ level: 5, combo: 10, timeLeftMs: 0 }), 40);
});

test('남은 시간이 음수여도 보너스는 0이다', () => {
  assert.equal(problemScore({ level: 1, combo: 0, timeLeftMs: -500 }), 10);
});

test('정답률은 0~1 사이 값이다', () => {
  assert.equal(accuracy(0, 0), 0);
  assert.equal(accuracy(9, 1), 0.9);
  assert.equal(accuracy(0, 3), 0);
});
