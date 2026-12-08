import { addDays, dateKey } from './report.js';

export const STORAGE_KEY = 'arithmetic-arcade:v2';
export const LEGACY_KEY = 'arithmetic-arcade:v1';
const OPS = ['+', '-', '×', '÷'];
const NUMBER_MODES = ['integer', 'negative', 'decimal', 'fraction'];
const DIFFICULTIES = ['auto', 'easy', 'normal', 'hard'];
const THEMES = ['dark', 'light', 'system'];
const SOUND_THEMES = ['classic', 'soft', 'retro'];
const TEXT_SIZES = ['normal', 'large', 'xlarge'];
const BOX_INTERVALS = [1, 3, 7, 14, 30];
const MAX_SCORES = 5;
const MAX_DAYS = 14;
const MAX_DAILY = 30;
const MAX_MISTAKES = 20;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export const DEFAULT_DATA = {
  version: 2,
  settings: {
    sound: true,
    hardMode: false,
    practiceOps: ['+', '-'],
    numberMode: 'integer',
    difficulty: 'auto',
    theme: 'dark',
    soundTheme: 'classic',
    textSize: 'normal',
    playerNames: ['', ''],
  },
  highScores: [],
  stats: { totalCorrect: 0, totalWrong: 0, bestCombo: 0, plays: 0, bestAccuracy: 0 },
  dailyStats: [],
  daily: {},
  versus: { wins: [0, 0], plays: 0 },
  achievements: {},
  streak: { lastDate: '', days: 0, best: 0 },
  mistakes: [],
  opStats: {
    '+': { correct: 0, wrong: 0 },
    '-': { correct: 0, wrong: 0 },
    '×': { correct: 0, wrong: 0 },
    '÷': { correct: 0, wrong: 0 },
  },
};

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function clampCount(value) {
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0) return 0;
  return Math.floor(number);
}

function normalizeOps(value) {
  if (!Array.isArray(value)) return clone(DEFAULT_DATA.settings.practiceOps);
  const picked = OPS.filter((op) => value.includes(op));
  return picked.length ? picked : clone(DEFAULT_DATA.settings.practiceOps);
}

function normalizeScore(entry) {
  return {
    score: clampCount(entry.score),
    maxCombo: clampCount(entry.maxCombo),
    accuracy: Math.min(1, Math.max(0, Number(entry.accuracy) || 0)),
    level: Math.max(1, clampCount(entry.level)),
    date: typeof entry.date === 'string' ? entry.date : '',
  };
}

function byDate(a, b) {
  return a.date < b.date ? -1 : a.date > b.date ? 1 : 0;
}

function normalizeMistake(entry) {
  if (!entry || typeof entry !== 'object') return null;
  const op = OPS.includes(entry.op) ? entry.op : null;
  const answer = Number(entry.answer);
  if (!op || !Number.isFinite(answer)) return null;

  const problem = {
    a: entry.a,
    b: entry.b,
    op,
    answer,
    kind: ['integer', 'decimal', 'fraction'].includes(entry.kind) ? entry.kind : 'integer',
    level: Math.max(1, clampCount(entry.level)),
    given: typeof entry.given === 'string' ? entry.given.slice(0, 8) : '',
    date: DATE_PATTERN.test(entry.date ?? '') ? entry.date : '',
    box: Math.min(BOX_INTERVALS.length, Math.max(1, clampCount(entry.box) || 1)),
    dueDate: DATE_PATTERN.test(entry.dueDate ?? '') ? entry.dueDate : '',
  };

  if (problem.kind === 'fraction') {
    problem.numerator = Number(entry.numerator);
    problem.denominator = Number(entry.denominator);
    if (!Number.isFinite(problem.numerator) || !(problem.denominator > 0)) return null;
  }

  return problem;
}

function normalizeMistakes(value) {
  if (!Array.isArray(value)) return [];
  const map = new Map();
  for (const entry of value) {
    const problem = normalizeMistake(entry);
    if (problem) map.set(`${problem.a}${problem.op}${problem.b}`, problem);
  }
  return [...map.values()].slice(-MAX_MISTAKES);
}

function normalizeDailyStats(value) {
  if (!Array.isArray(value)) return [];
  const map = new Map();
  for (const entry of value) {
    if (!entry || !DATE_PATTERN.test(entry.date ?? '')) continue;
    map.set(entry.date, {
      date: entry.date,
      correct: clampCount(entry.correct),
      wrong: clampCount(entry.wrong),
      score: clampCount(entry.score),
      plays: clampCount(entry.plays),
      byOp: normalizeByOp(entry.byOp),
    });
  }
  return [...map.values()].sort(byDate).slice(-MAX_DAYS);
}

function normalizeDaily(value) {
  if (!value || typeof value !== 'object') return {};
  const entries = Object.entries(value)
    .filter(([date, entry]) => DATE_PATTERN.test(date) && entry && typeof entry === 'object')
    .map(([date, entry]) => [
      date,
      {
        bestScore: clampCount(entry.bestScore),
        attempts: clampCount(entry.attempts),
        correct: clampCount(entry.correct),
        wrong: clampCount(entry.wrong),
      },
    ])
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .slice(-MAX_DAILY);
  return Object.fromEntries(entries);
}

function normalizeSettings(raw) {
  const settings = raw && typeof raw === 'object' ? raw : {};
  return {
    sound: settings.sound !== false,
    hardMode: settings.hardMode === true,
    practiceOps: normalizeOps(settings.practiceOps),
    numberMode: NUMBER_MODES.includes(settings.numberMode) ? settings.numberMode : 'integer',
    difficulty: DIFFICULTIES.includes(settings.difficulty)
      ? settings.difficulty
      : settings.hardMode === true
        ? 'hard'
        : 'auto',
    theme: THEMES.includes(settings.theme) ? settings.theme : 'dark',
    soundTheme: SOUND_THEMES.includes(settings.soundTheme) ? settings.soundTheme : 'classic',
    textSize: TEXT_SIZES.includes(settings.textSize) ? settings.textSize : 'normal',
    playerNames: normalizeNames(settings.playerNames),
  };
}

function normalizeNames(value) {
  const list = Array.isArray(value) ? value : [];
  return [0, 1].map((index) => (
    typeof list[index] === 'string' ? list[index].trim().slice(0, 10) : ''
  ));
}

function normalizeByOp(value) {
  const source = value && typeof value === 'object' ? value : {};
  const result = {};
  for (const op of OPS) {
    const entry = source[op];
    if (!entry) continue;
    const correct = clampCount(entry.correct);
    const wrong = clampCount(entry.wrong);
    if (correct || wrong) result[op] = { correct, wrong };
  }
  return result;
}

function normalizeOpStats(value) {
  const sparse = normalizeByOp(value);
  return Object.fromEntries(OPS.map((op) => [op, sparse[op] ?? { correct: 0, wrong: 0 }]));
}

export function normalize(raw) {
  const data = clone(DEFAULT_DATA);
  if (!raw || typeof raw !== 'object') return data;

  data.settings = normalizeSettings(raw.settings);

  if (Array.isArray(raw.highScores)) {
    data.highScores = raw.highScores
      .filter((entry) => entry && Number.isFinite(Number(entry.score)))
      .map(normalizeScore)
      .sort((a, b) => b.score - a.score)
      .slice(0, MAX_SCORES);
  }

  const stats = raw.stats && typeof raw.stats === 'object' ? raw.stats : {};
  data.stats = {
    totalCorrect: clampCount(stats.totalCorrect),
    totalWrong: clampCount(stats.totalWrong),
    bestCombo: clampCount(stats.bestCombo),
    plays: clampCount(stats.plays),
    bestAccuracy: Math.min(1, Math.max(0, Number(stats.bestAccuracy) || 0)),
  };

  data.opStats = normalizeOpStats(raw.opStats);

  data.dailyStats = normalizeDailyStats(raw.dailyStats);
  data.daily = normalizeDaily(raw.daily);

  const versus = raw.versus && typeof raw.versus === 'object' ? raw.versus : {};
  const wins = Array.isArray(versus.wins) ? versus.wins : [];
  data.versus = {
    wins: [clampCount(wins[0]), clampCount(wins[1])],
    plays: clampCount(versus.plays),
  };

  if (raw.achievements && typeof raw.achievements === 'object') {
    data.achievements = Object.fromEntries(
      Object.entries(raw.achievements)
        .filter(([id, date]) => typeof id === 'string' && typeof date === 'string')
        .slice(-60),
    );
  }

  const streak = raw.streak && typeof raw.streak === 'object' ? raw.streak : {};
  data.streak = {
    lastDate: DATE_PATTERN.test(streak.lastDate ?? '') ? streak.lastDate : '',
    days: clampCount(streak.days),
    best: clampCount(streak.best),
  };

  data.mistakes = normalizeMistakes(raw.mistakes);

  return data;
}

function defaultBackend() {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const probe = '__arithmetic_arcade_probe__';
    window.localStorage.setItem(probe, '1');
    window.localStorage.removeItem(probe);
    return window.localStorage;
  } catch {
    return null;
  }
}

export function createStore({
  backend = defaultBackend(),
  key = STORAGE_KEY,
  legacyKey = LEGACY_KEY,
  today = () => dateKey(),
} = {}) {
  let memoryMode = backend === null;
  let cache = null;

  function persist() {
    if (!backend) {
      memoryMode = true;
      return false;
    }
    try {
      backend.setItem(key, JSON.stringify(cache));
      return true;
    } catch {
      memoryMode = true;
      return false;
    }
  }

  function read() {
    if (cache) return cache;
    if (!backend) {
      cache = clone(DEFAULT_DATA);
      return cache;
    }
    try {
      const raw = backend.getItem(key);
      if (raw) {
        cache = normalize(JSON.parse(raw));
        return cache;
      }
      const legacy = backend.getItem(legacyKey);
      cache = legacy ? normalize(JSON.parse(legacy)) : clone(DEFAULT_DATA);
      if (legacy) persist(); // v1 데이터를 v2 키로 옮긴다
    } catch {
      cache = clone(DEFAULT_DATA);
    }
    return cache;
  }

  function trimDays(data) {
    if (data.dailyStats.length > MAX_DAYS) {
      data.dailyStats = data.dailyStats.slice(-MAX_DAYS);
    }
  }

  return {
    isMemoryMode() {
      return memoryMode;
    },
    getSettings() {
      return clone(read().settings);
    },
    getHighScores() {
      return clone(read().highScores);
    },
    getStats() {
      return clone(read().stats);
    },
    getDailyStats() {
      return clone(read().dailyStats);
    },
    getDaily() {
      return clone(read().daily);
    },
    getVersus() {
      return clone(read().versus);
    },
    getAchievements() {
      return clone(read().achievements);
    },
    getStreak() {
      return clone(read().streak);
    },
    getMistakes() {
      return clone(read().mistakes);
    },
    getOpStats() {
      return clone(read().opStats);
    },
    addMistakes(list, date = today()) {
      const data = read();
      const map = new Map(data.mistakes.map((item) => [`${item.a}${item.op}${item.b}`, item]));
      for (const entry of list ?? []) {
        const problem = normalizeMistake({
          ...entry,
          date,
          box: 1,
          dueDate: addDays(date, BOX_INTERVALS[0]),
        });
        if (!problem) continue;
        const key = `${problem.a}${problem.op}${problem.b}`;
        const existing = map.get(key);
        if (existing) {
          existing.given = problem.given;
          existing.date = date;
          existing.box = 1;
          existing.dueDate = problem.dueDate;
        } else {
          map.set(key, problem);
        }
      }
      data.mistakes = [...map.values()].slice(-MAX_MISTAKES);
      persist();
      return clone(data.mistakes);
    },
    gradeMistakes(problems, outcomes, date = today()) {
      const data = read();
      const queue = new Map((problems ?? []).map((problem, index) => [index + 1, problem]));
      const map = new Map(data.mistakes.map((item) => [`${item.a}${item.op}${item.b}`, item]));

      for (const outcome of outcomes ?? []) {
        const problem = queue.get(outcome.id);
        if (!problem || !outcome.accepted) continue;
        const entry = map.get(`${problem.a}${problem.op}${problem.b}`);
        if (!entry) continue;
        entry.box = outcome.correct ? Math.min(BOX_INTERVALS.length, entry.box + 1) : 1;
        entry.dueDate = addDays(date, BOX_INTERVALS[entry.box - 1]);
        entry.date = date;
      }

      data.mistakes = [...map.values()];
      persist();
      return clone(data.mistakes);
    },
    clearMistakes() {
      read().mistakes = [];
      persist();
    },
    exportData() {
      return clone(read());
    },
    importData(raw) {
      if (!raw || typeof raw !== 'object') return null;
      if (!raw.settings && !raw.stats && !raw.highScores) return null;
      cache = normalize(raw);
      persist();
      return clone(cache);
    },
    resetProgress() {
      const data = read();
      data.highScores = [];
      data.stats = { ...DEFAULT_DATA.stats };
      data.dailyStats = [];
      data.daily = {};
      data.versus = { wins: [0, 0], plays: 0 };
      data.achievements = {};
      data.streak = { lastDate: '', days: 0, best: 0 };
      data.mistakes = [];
      data.opStats = normalizeOpStats({});
      persist();
      return clone(data);
    },
    bestScore() {
      return read().highScores[0]?.score ?? 0;
    },
    saveSettings(patch) {
      const data = read();
      data.settings = normalizeSettings({ ...data.settings, ...patch });
      persist();
      return clone(data.settings);
    },
    recordPlay(summary, { ranked = true } = {}) {
      const data = read();
      const previousBest = data.highScores[0]?.score ?? 0;
      data.stats.plays += 1;
      data.stats.totalCorrect += clampCount(summary.correct);
      data.stats.totalWrong += clampCount(summary.wrong);
      data.stats.bestCombo = Math.max(data.stats.bestCombo, clampCount(summary.maxCombo));
      data.stats.bestAccuracy = Math.max(
        data.stats.bestAccuracy,
        Math.min(1, Math.max(0, Number(summary.accuracy) || 0)),
      );

      const todayKey = today();
      let day = data.dailyStats.find((entry) => entry.date === todayKey);
      if (!day) {
        day = { date: todayKey, correct: 0, wrong: 0, score: 0, plays: 0, byOp: {} };
        data.dailyStats.push(day);
      }
      day.correct += clampCount(summary.correct);
      day.wrong += clampCount(summary.wrong);
      day.score += clampCount(summary.score);
      day.plays += 1;

      const byOp = summary.byOp && typeof summary.byOp === 'object' ? summary.byOp : {};
      for (const op of OPS) {
        const entry = byOp[op];
        if (!entry) continue;
        const correct = clampCount(entry.correct);
        const wrong = clampCount(entry.wrong);
        if (!correct && !wrong) continue;

        data.opStats[op].correct += correct;
        data.opStats[op].wrong += wrong;

        const dayOp = day.byOp[op] ?? { correct: 0, wrong: 0 };
        dayOp.correct += correct;
        dayOp.wrong += wrong;
        day.byOp[op] = dayOp;
      }

      data.dailyStats.sort(byDate);
      trimDays(data);

      const streak = data.streak;
      if (streak.lastDate !== todayKey) {
        streak.days = streak.lastDate === addDays(todayKey, -1) ? streak.days + 1 : 1;
        streak.lastDate = todayKey;
        streak.best = Math.max(streak.best, streak.days);
      }

      if (ranked) {
        data.highScores = [...data.highScores, normalizeScore({ ...summary, date: todayKey })]
          .sort((a, b) => b.score - a.score)
          .slice(0, MAX_SCORES);
      }

      persist();
      return {
        data: clone(data),
        isPersonalBest: ranked && summary.score > previousBest,
        saved: !memoryMode,
      };
    },
    recordDaily(date, summary) {
      const data = read();
      const entry = data.daily[date] ?? { bestScore: 0, attempts: 0, correct: 0, wrong: 0 };
      const score = clampCount(summary.score);
      const isPersonalBest = score > entry.bestScore;
      entry.attempts += 1;
      if (isPersonalBest) {
        entry.bestScore = score;
        entry.correct = clampCount(summary.correct);
        entry.wrong = clampCount(summary.wrong);
      }
      data.daily[date] = entry;

      const dates = Object.keys(data.daily).sort();
      while (dates.length > MAX_DAILY) {
        delete data.daily[dates.shift()];
      }

      persist();
      return { entry: clone(entry), isPersonalBest, saved: !memoryMode };
    },
    recordVersus(winner) {
      const data = read();
      data.versus.plays += 1;
      if (winner === 0 || winner === 1) data.versus.wins[winner] += 1;
      persist();
      return clone(data.versus);
    },
    unlockAchievements(ids, date = today()) {
      const data = read();
      const unlocked = [];
      for (const id of ids) {
        if (typeof id !== 'string' || data.achievements[id]) continue;
        data.achievements[id] = date;
        unlocked.push(id);
      }
      if (unlocked.length) persist();
      return unlocked;
    },
  };
}
