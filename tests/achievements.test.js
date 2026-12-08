import test from 'node:test';
import assert from 'node:assert/strict';
import { ACHIEVEMENTS, evaluateAchievements, evaluateGoals } from '../js/achievements.js';

function makeData(overrides = {}) {
  return {
    stats: { plays: 0, totalCorrect: 0 },
    daily: {},
    versus: { wins: [0, 0], plays: 0 },
    streak: { lastDate: '', days: 0, best: 0 },
    ...overrides,
  };
}

function evaluate({ summary = null, data = makeData(), today = '2026-12-07' } = {}) {
  return evaluateAchievements({ summary, data, today }).map((achievement) => achievement.id);
}

test('배지 id는 중복되지 않는다', () => {
  const ids = ACHIEVEMENTS.map((achievement) => achievement.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('첫 판을 하면 첫 걸음 배지를 받는다', () => {
  assert.deepEqual(evaluate({ data: makeData({ stats: { plays: 1, totalCorrect: 0 } }) }), ['first-play']);
});

test('한 판 요약으로 콤보·점수·레벨 배지를 받는다', () => {
  const summary = { score: 1200, maxCombo: 11, level: 5 };
  const ids = evaluate({ summary });
  assert.ok(ids.includes('combo-5'));
  assert.ok(ids.includes('combo-10'));
  assert.ok(ids.includes('score-500'));
  assert.ok(ids.includes('score-1000'));
  assert.ok(ids.includes('level-5'));

  const small = evaluate({ summary: { score: 40, maxCombo: 2, level: 1 } });
  assert.deepEqual(small, []);
});

test('누적 정답 100개 배지', () => {
  const ids = evaluate({ data: makeData({ stats: { plays: 5, totalCorrect: 100 } }) });
  assert.ok(ids.includes('correct-100'));
});

test('일일 도전 3일과 대전 승리 배지', () => {
  const ids = evaluate({
    data: makeData({
      daily: { '2026-12-05': {}, '2026-12-06': {}, '2026-12-07': {} },
      versus: { wins: [1, 0], plays: 2 },
    }),
  });
  assert.ok(ids.includes('daily-3'));
  assert.ok(ids.includes('versus-win'));
});

test('3일 연속 배지는 오늘 또는 어제까지 이어졌을 때만 준다', () => {
  const streak = { lastDate: '2026-12-07', days: 3, best: 3 };
  assert.ok(evaluate({ data: makeData({ streak }) }).includes('streak-3'));

  const yesterday = { lastDate: '2026-12-06', days: 3, best: 3 };
  assert.ok(evaluate({ data: makeData({ streak: yesterday }) }).includes('streak-3'));

  const old = { lastDate: '2026-12-04', days: 3, best: 3 };
  assert.ok(!evaluate({ data: makeData({ streak: old }) }).includes('streak-3'));
});

test('데이터가 비어 있어도 오류 없이 동작한다', () => {
  assert.deepEqual(evaluateAchievements({ summary: null, data: {}, today: '2026-12-07' }), []);
});

test('학습 목표는 기록에 따라 달성된다', () => {
  const none = evaluateGoals({});
  assert.equal(none.length, 4);
  assert.ok(none.every((goal) => !goal.achieved));

  const goals = evaluateGoals({
    opStats: {
      '+': { correct: 10, wrong: 0 },
      '-': { correct: 12, wrong: 1 },
      '×': { correct: 10, wrong: 3 },
      '÷': { correct: 11, wrong: 2 },
    },
    stats: { bestAccuracy: 0.91 },
    highScores: [{ level: 4 }],
  });
  assert.ok(goals.every((goal) => goal.achieved), JSON.stringify(goals));

  const partial = evaluateGoals({
    opStats: { '+': { correct: 10, wrong: 0 } },
    stats: { bestAccuracy: 0.5 },
    highScores: [],
  });
  assert.equal(partial.filter((goal) => goal.achieved).length, 0);
});
