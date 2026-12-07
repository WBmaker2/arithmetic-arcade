function defaultFactory() {
  const Ctx = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  if (!Ctx) throw new Error('Web Audio를 지원하지 않습니다.');
  return new Ctx();
}

const THEMES = {
  classic: {
    type: 'triangle',
    volume: 0.12,
    correctFreqs: (step) => [520 + step * 40, 780 + step * 40],
    correctDurations: [0.09, 0.12],
    wrong: { freq: 220, to: 140, duration: 0.28, type: 'square', volume: 0.09 },
    level: [523, 659, 784, 1046],
    over: [392, 330, 262],
  },
  soft: {
    type: 'sine',
    volume: 0.08,
    correctFreqs: (step) => [440 + step * 25, 660 + step * 25],
    correctDurations: [0.16, 0.2],
    wrong: { freq: 200, to: 160, duration: 0.4, type: 'sine', volume: 0.07 },
    level: [440, 554, 659, 880],
    over: [349, 294, 220],
  },
  retro: {
    type: 'square',
    volume: 0.06,
    correctFreqs: (step) => [660 + step * 60, 990 + step * 60],
    correctDurations: [0.05, 0.07],
    wrong: { freq: 160, to: 110, duration: 0.18, type: 'square', volume: 0.08 },
    level: [659, 784, 988, 1319],
    over: [523, 392, 262],
  },
};

export const SOUND_THEMES = Object.keys(THEMES);

export function createAudio({ enabled = true, theme = 'classic', factory = defaultFactory } = {}) {
  let context = null;
  let soundOn = enabled !== false;
  let themeName = SOUND_THEMES.includes(theme) ? theme : 'classic';
  let unavailable = false;

  const currentTheme = () => THEMES[themeName];

  function ensure() {
    if (unavailable) return null;
    if (context) return context;
    try {
      context = factory();
    } catch {
      unavailable = true;
      return null;
    }
    return context;
  }

  function tone({ freq, to, duration = 0.12, type = 'sine', volume = 0.12, delay = 0 }) {
    if (!soundOn) return;
    const audioContext = ensure();
    if (!audioContext) return;
    if (audioContext.state === 'suspended' && typeof audioContext.resume === 'function') {
      audioContext.resume();
    }

    const start = (audioContext.currentTime ?? 0) + delay;
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();

    oscillator.type = type;
    oscillator.frequency.setValueAtTime(freq, start);
    if (to) oscillator.frequency.exponentialRampToValueAtTime(to, start + duration);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.02);
  }

  return {
    setEnabled(next) {
      soundOn = Boolean(next);
    },
    setTheme(next) {
      if (SOUND_THEMES.includes(next)) themeName = next;
    },
    unlock() {
      if (!soundOn) return;
      const audioContext = ensure();
      if (audioContext && audioContext.state === 'suspended' && typeof audioContext.resume === 'function') {
        audioContext.resume();
      }
    },
    correct(combo = 0) {
      const step = Math.min(Math.max(combo, 0), 8);
      const theme = currentTheme();
      const [low, high] = theme.correctFreqs(step);
      tone({ freq: low, duration: theme.correctDurations[0], type: theme.type, volume: theme.volume });
      tone({ freq: high, duration: theme.correctDurations[1], type: theme.type, volume: theme.volume, delay: 0.07 });
    },
    wrong() {
      tone({ ...currentTheme().wrong });
    },
    levelUp() {
      const theme = currentTheme();
      theme.level.forEach((freq, index) => {
        tone({ freq, duration: 0.12, type: theme.type, delay: index * 0.08 });
      });
    },
    over() {
      const theme = currentTheme();
      theme.over.forEach((freq, index) => {
        tone({ freq, duration: 0.22, type: theme.type, delay: index * 0.14 });
      });
    },
    click() {
      tone({ freq: 660, duration: 0.04, type: 'sine', volume: 0.05 });
    },
  };
}
