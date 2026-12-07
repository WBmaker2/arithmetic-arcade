import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateAnswer } from '../js/answer.js';

const fractionProblem = {
  kind: 'fraction',
  a: '1/2',
  b: '3/4',
  op: '+',
  answer: 1.25,
  numerator: 5,
  denominator: 4,
};

test('분수 정답은 약분 여부와 무관하게 맞는다', () => {
  assert.equal(evaluateAnswer(fractionProblem, '5/4'), 'correct');
  assert.equal(evaluateAnswer(fractionProblem, '10/8'), 'correct');
  assert.equal(evaluateAnswer(fractionProblem, '1.25'), 'correct');
  assert.equal(evaluateAnswer(fractionProblem, '1.2'), 'wrong');
  assert.equal(evaluateAnswer(fractionProblem, '6/4'), 'wrong');
  assert.equal(evaluateAnswer(fractionProblem, '1/'), 'invalid');
  assert.equal(evaluateAnswer(fractionProblem, 'abc'), 'invalid');
  assert.equal(evaluateAnswer(fractionProblem, ''), 'invalid');
});

test('소수 정답은 오차 범위로 비교한다', () => {
  const problem = { kind: 'decimal', a: 12.3, b: 0.4, op: '+', answer: 12.7 };
  assert.equal(evaluateAnswer(problem, '12.7'), 'correct');
  assert.equal(evaluateAnswer(problem, '12.70'), 'correct');
  assert.equal(evaluateAnswer(problem, '12.6'), 'wrong');
  assert.equal(evaluateAnswer(problem, '12,7'), 'invalid');
});

test('음수 정답과 잘못된 형식', () => {
  const problem = { kind: 'integer', a: 3, b: 7, op: '-', answer: -4 };
  assert.equal(evaluateAnswer(problem, '-4'), 'correct');
  assert.equal(evaluateAnswer(problem, '4'), 'wrong');
  assert.equal(evaluateAnswer(problem, '--4'), 'invalid');
  assert.equal(evaluateAnswer(problem, '1.5'), 'invalid');
  assert.equal(evaluateAnswer(problem, '12345'), 'invalid');
  assert.equal(evaluateAnswer(problem, ''), 'invalid');
});
