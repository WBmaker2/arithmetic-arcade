import test from 'node:test';
import assert from 'node:assert/strict';
import { activeStreak, addDays, dateKey, summarizeWeek, weekdayLabel } from '../js/report.js';

test('dateKey는 로컬 날짜를 YYYY-MM-DD로 만든다', () => {
  assert.equal(dateKey(new Date(2026, 11, 7)), '2026-12-07');
  assert.equal(dateKey(new Date(2026, 0, 3)), '2026-01-03');
});

test('addDays는 월·연 경계를 넘는다', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
  assert.equal(addDays('2026-12-07', -6), '2026-12-01');
});

test('weekdayLabel은 요일을 돌려준다', () => {
  assert.equal(weekdayLabel('2026-12-07'), '월');
  assert.equal(weekdayLabel('2026-12-06'), '일');
});

test('summarizeWeek는 최근 7일을 오래된 날부터 채운다', () => {
  const report = summarizeWeek([], '2026-12-07');
  assert.equal(report.start, '2026-12-01');
  assert.equal(report.end, '2026-12-07');
  assert.equal(report.days.length, 7);
  assert.equal(report.days[0].date, '2026-12-01');
  assert.equal(report.days[6].date, '2026-12-07');
  assert.equal(report.days[6].label, '오늘');
  assert.equal(report.days[0].label, '화요일');
  assert.equal(report.totals.plays, 0);
  assert.equal(report.accuracy, 0);
  assert.equal(report.activeDays, 0);
});

test('summarizeWeek는 기간 안의 기록만 합산한다', () => {
  const stats = [
    { date: '2026-11-30', correct: 9, wrong: 1, score: 90, plays: 1 },
    { date: '2026-12-02', correct: 3, wrong: 1, score: 30, plays: 2 },
    { date: '2026-12-07', correct: 5, wrong: 5, score: 50, plays: 1 },
    { date: '2026-12-08', correct: 7, wrong: 0, score: 70, plays: 1 },
  ];
  const report = summarizeWeek(stats, '2026-12-07');
  assert.deepEqual(report.totals, { correct: 8, wrong: 6, score: 80, plays: 3 });
  assert.equal(report.accuracy, 8 / 14);
  assert.equal(report.activeDays, 2);
  assert.equal(report.days.find((day) => day.date === '2026-12-02').plays, 2);
});

test('summarizeWeek는 7일이 아닌 기간도 지원한다', () => {
  const report = summarizeWeek([], '2026-12-07', 3);
  assert.equal(report.days.length, 3);
  assert.equal(report.start, '2026-12-05');
});

test('activeStreak은 오늘 또는 어제까지 이어진 연속 일수만 센다', () => {
  assert.equal(activeStreak(null, '2026-12-07'), 0);
  assert.equal(activeStreak({ lastDate: '', days: 3 }, '2026-12-07'), 0);
  assert.equal(activeStreak({ lastDate: '2026-12-07', days: 3 }, '2026-12-07'), 3);
  assert.equal(activeStreak({ lastDate: '2026-12-06', days: 3 }, '2026-12-07'), 3);
  assert.equal(activeStreak({ lastDate: '2026-12-05', days: 3 }, '2026-12-07'), 0);
});

test('summarizeWeek는 이번 주 가장 많이 틀린 연산을 찾는다', () => {
  const stats = [
    {
      date: '2026-12-06',
      correct: 3,
      wrong: 1,
      score: 30,
      plays: 1,
      byOp: { '+': { correct: 3, wrong: 0 }, '÷': { correct: 0, wrong: 1 } },
    },
    {
      date: '2026-12-07',
      correct: 3,
      wrong: 3,
      score: 20,
      plays: 1,
      byOp: { '+': { correct: 1, wrong: 1 }, '÷': { correct: 1, wrong: 2 } },
    },
  ];
  const report = summarizeWeek(stats, '2026-12-07');
  assert.deepEqual(report.byOp['+'], { correct: 4, wrong: 1 });
  assert.deepEqual(report.byOp['÷'], { correct: 1, wrong: 3 });
  assert.equal(report.weakest.op, '÷');
  assert.equal(report.weakest.wrong, 3);
});

test('summarizeWeek는 오답이 없으면 약점을 비운다', () => {
  const report = summarizeWeek(
    [{ date: '2026-12-07', correct: 5, wrong: 0, score: 50, plays: 1, byOp: { '+': { correct: 5, wrong: 0 } } }],
    '2026-12-07',
  );
  assert.equal(report.weakest, null);
});
