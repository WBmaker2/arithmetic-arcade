// 날짜 유틸과 주간 리포트 집계. 모두 순수 함수.

export function dateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

function parseKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function addDays(key, delta) {
  const date = parseKey(key);
  date.setUTCDate(date.getUTCDate() + delta);
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function weekdayLabel(key) {
  return WEEKDAYS[parseKey(key).getUTCDay()];
}

export function formatKoreanDate(key) {
  const [, m, d] = key.split('-').map(Number);
  return `${m}월 ${d}일`;
}

// 마지막 플레이가 오늘 또는 어제면 연속 일수를 유지한다.
export function activeStreak(streak, today = dateKey()) {
  if (!streak || !streak.lastDate) return 0;
  if (streak.lastDate === today || streak.lastDate === addDays(today, -1)) {
    return streak.days ?? 0;
  }
  return 0;
}

export function summarizeWeek(dailyStats = [], endDate = dateKey(), days = 7) {
  const byDate = new Map(
    dailyStats
      .filter((entry) => entry && typeof entry.date === 'string')
      .map((entry) => [entry.date, entry]),
  );

  const list = [];
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const date = addDays(endDate, -offset);
    const entry = byDate.get(date) ?? {};
    list.push({
      date,
      label: date === endDate ? '오늘' : `${weekdayLabel(date)}요일`,
      correct: entry.correct ?? 0,
      wrong: entry.wrong ?? 0,
      score: entry.score ?? 0,
      plays: entry.plays ?? 0,
      byOp: entry.byOp ?? {},
    });
  }

  const totals = list.reduce(
    (acc, day) => ({
      correct: acc.correct + day.correct,
      wrong: acc.wrong + day.wrong,
      score: acc.score + day.score,
      plays: acc.plays + day.plays,
    }),
    { correct: 0, wrong: 0, score: 0, plays: 0 },
  );

  const answered = totals.correct + totals.wrong;

  const byOp = {};
  for (const day of list) {
    for (const [op, counts] of Object.entries(day.byOp ?? {})) {
      const target = byOp[op] ?? { correct: 0, wrong: 0 };
      target.correct += counts.correct ?? 0;
      target.wrong += counts.wrong ?? 0;
      byOp[op] = target;
    }
  }

  let weakest = null;
  for (const [op, counts] of Object.entries(byOp)) {
    if (counts.wrong === 0) continue;
    if (!weakest || counts.wrong > weakest.wrong) weakest = { op, ...counts };
  }

  return {
    start: list[0].date,
    end: endDate,
    days: list,
    totals,
    byOp,
    weakest,
    accuracy: answered ? totals.correct / answered : 0,
    activeDays: list.filter((day) => day.plays > 0).length,
  };
}
