export const STORAGE_KEY = 'arithmetic-arcade:v1';
const OPS = ['+', '-', '×', '÷'];

export const DEFAULT_DATA = {
  settings: { sound: true, hardMode: false, practiceOps: ['+', '-'] },
  highScores: [],
  stats: { totalCorrect: 0, totalWrong: 0, bestCombo: 0, plays: 0 },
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

export function normalize(raw) {
  const data = clone(DEFAULT_DATA);
  if (!raw || typeof raw !== 'object') return data;

  const settings = raw.settings && typeof raw.settings === 'object' ? raw.settings : {};
  data.settings = {
    sound: settings.sound !== false,
    hardMode: settings.hardMode === true,
    practiceOps: normalizeOps(settings.practiceOps),
  };

  if (Array.isArray(raw.highScores)) {
    data.highScores = raw.highScores
      .filter((entry) => entry && Number.isFinite(Number(entry.score)))
      .map(normalizeScore)
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);
  }

  const stats = raw.stats && typeof raw.stats === 'object' ? raw.stats : {};
  data.stats = {
    totalCorrect: clampCount(stats.totalCorrect),
    totalWrong: clampCount(stats.totalWrong),
    bestCombo: clampCount(stats.bestCombo),
    plays: clampCount(stats.plays),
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
  today = () => new Date().toISOString().slice(0, 10),
} = {}) {
  let memoryMode = backend === null;
  let cache = null;

  function read() {
    if (cache) return cache;
    if (!backend) {
      cache = clone(DEFAULT_DATA);
      return cache;
    }
    try {
      const raw = backend.getItem(key);
      cache = raw ? normalize(JSON.parse(raw)) : clone(DEFAULT_DATA);
    } catch {
      cache = clone(DEFAULT_DATA);
    }
    return cache;
  }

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

      if (ranked) {
        data.highScores = [...data.highScores, normalizeScore({ ...summary, date: today() })]
          .sort((a, b) => b.score - a.score)
          .slice(0, 5);
      }

      persist();
      return {
        data: clone(data),
        isPersonalBest: ranked && summary.score > previousBest,
        saved: !memoryMode,
      };
    },
  };
}
