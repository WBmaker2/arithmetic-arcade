import { activeStreak } from './report.js';

export const ACHIEVEMENTS = [
  {
    id: 'first-play',
    emoji: '🎮',
    title: '첫 걸음',
    description: '첫 판을 플레이했어요',
    check: ({ data }) => (data.stats?.plays ?? 0) >= 1,
  },
  {
    id: 'combo-5',
    emoji: '🔥',
    title: '콤보 5',
    description: '한 판에서 콤보 5를 만들었어요',
    check: ({ summary }) => (summary?.maxCombo ?? 0) >= 5,
  },
  {
    id: 'combo-10',
    emoji: '⚡',
    title: '콤보 10',
    description: '한 판에서 콤보 10을 만들었어요',
    check: ({ summary }) => (summary?.maxCombo ?? 0) >= 10,
  },
  {
    id: 'score-500',
    emoji: '🌟',
    title: '500점',
    description: '한 판에서 500점을 넘었어요',
    check: ({ summary }) => (summary?.score ?? 0) >= 500,
  },
  {
    id: 'score-1000',
    emoji: '🏆',
    title: '1000점',
    description: '한 판에서 1000점을 넘었어요',
    check: ({ summary }) => (summary?.score ?? 0) >= 1000,
  },
  {
    id: 'level-5',
    emoji: '🚀',
    title: '레벨 5',
    description: '레벨 5에 도달했어요',
    check: ({ summary }) => (summary?.level ?? 0) >= 5,
  },
  {
    id: 'correct-100',
    emoji: '💯',
    title: '정답 100개',
    description: '누적으로 100문제를 맞혔어요',
    check: ({ data }) => (data.stats?.totalCorrect ?? 0) >= 100,
  },
  {
    id: 'daily-3',
    emoji: '📅',
    title: '도전 3일',
    description: '오늘의 도전을 3일 했어요',
    check: ({ data }) => Object.keys(data.daily ?? {}).length >= 3,
  },
  {
    id: 'versus-win',
    emoji: '🤝',
    title: '첫 승리',
    description: '2인 대전에서 이겼어요',
    check: ({ data }) => ((data.versus?.wins?.[0] ?? 0) + (data.versus?.wins?.[1] ?? 0)) >= 1,
  },
  {
    id: 'streak-3',
    emoji: '📆',
    title: '3일 연속',
    description: '3일 연속 플레이했어요',
    check: ({ data, today }) => activeStreak(data.streak, today) >= 3,
  },
];

export function evaluateAchievements(context) {
  return ACHIEVEMENTS.filter((achievement) => {
    try {
      return achievement.check(context);
    } catch {
      return false;
    }
  });
}

export const LEARNING_GOALS = [
  {
    id: 'beginner',
    title: '초급',
    description: '덧셈·뺄셈을 각각 10문제 맞히기',
    check: ({ opStats }) => (opStats['+']?.correct ?? 0) >= 10 && (opStats['-']?.correct ?? 0) >= 10,
  },
  {
    id: 'intermediate',
    title: '중급',
    description: '게임에서 레벨 3 도달하기',
    check: ({ highScores }) => Math.max(0, ...highScores.map((entry) => entry.level ?? 0)) >= 3,
  },
  {
    id: 'advanced',
    title: '고급',
    description: '곱셈·나눗셈을 각각 10문제 맞히기',
    check: ({ opStats }) => (opStats['×']?.correct ?? 0) >= 10 && (opStats['÷']?.correct ?? 0) >= 10,
  },
  {
    id: 'master',
    title: '숙련',
    description: '한 판에서 정답률 90% 넘기',
    check: ({ stats }) => (stats.bestAccuracy ?? 0) >= 0.9,
  },
];

export function evaluateGoals({ opStats = {}, stats = {}, highScores = [] } = {}) {
  return LEARNING_GOALS.map((goal) => {
    let achieved = false;
    try {
      achieved = goal.check({ opStats, stats, highScores });
    } catch {
      achieved = false;
    }
    return { id: goal.id, title: goal.title, description: goal.description, achieved };
  });
}
