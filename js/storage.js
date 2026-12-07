import { dateKey } from './report.js';

export const STORAGE_KEY = 'arithmetic-arcade:v2';
export const LEGACY_KEY = 'arithmetic-arcade:v1';
const OPS = ['+', '-', '×', '÷'];
const NUMBER_MODES = ['integer', 'negative', 'decimal', 'fraction'];
const MAX_SCORES = 5;
const MAX_DAYS = 14;
const MAX_DAILY = 30;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export const DEFAULT_DATA = {
  version: 2,
  settings: { sound: true, hardMode: false, practiceOps: ['+', '-'], numberMode: 'integer' },
  highScores: [],
  stats: { totalCorrect: 0, totalWrong: 0, bestCombo: 0, plays: 0 },
  dailyStats: [],
  daily: {},
  versus: { wins: [0, 0], plays: 0 },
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

export function normalize(raw) {
  const data = clone(DEFAULT_DATA);
  if (!raw || typeof raw !== 'object') return data;

  const settings = raw.settings && typeof raw.settings === 'object' ? raw.settings : {};
  data.settings = {
    sound: settings.sound !== false,
    hardMode: settings.hardMode === true,
    practiceOps: normalizeOps(settings.practiceOps),
    numberMode: NUMBER_MODES.includes(settings.numberMode) ? settings.numberMode : 'integer',
  };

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
  };

  data.dailyStats = normalizeDailyStats(raw.dailyStats);
  data.daily = normalizeDaily(raw.daily);

  const versus = raw.versus && typeof raw.versus === 'object' ? raw.versus : {};
  const wins = Array.isArray(versus.wins) ? versus.wins : [];
  data.versus = {
    wins: [clampCount(wins[0]), clampCount(wins[1])],
    plays: clampCount(versus.plays),
  };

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
    bestScore() {
      return read().highScores[0]?.score ?? 0;
    },
    saveSettings(patch) {
      const data = read();
      const next = { ...data.settings, ...patch };
      data.settings = {
        sound: next.sound !== false,
        hardMode: next.hardMode === true,
        practiceOps: normalizeOps(next.practiceOps),
        numberMode: NUMBER_MODES.includes(next.numberMode) ? next.numberMode : 'integer',
      };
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

      const todayKey = today();
      let day = data.dailyStats.find((entry) => entry.date === todayKey);
      if (!day) {
        day = { date: todayKey, correct: 0, wrong: 0, score: 0, plays: 0 };
        data.dailyStats.push(day);
      }
      day.correct += clampCount(summary.correct);
      day.wrong += clampCount(summary.wrong);
      day.score += clampCount(summary.score);
      day.plays += 1;
      data.dailyStats.sort(byDate);
      trimDays(data);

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
  };
}
