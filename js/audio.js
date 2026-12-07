function defaultFactory() {
  const Ctx = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  if (!Ctx) throw new Error('Web Audio를 지원하지 않습니다.');
  return new Ctx();
}

export function createAudio({ enabled = true, factory = defaultFactory } = {}) {
  let context = null;
  let soundOn = enabled !== false;
  let unavailable = false;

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
    unlock() {
      if (!soundOn) return;
      const audioContext = ensure();
      if (audioContext && audioContext.state === 'suspended' && typeof audioContext.resume === 'function') {
        audioContext.resume();
      }
    },
    correct(combo = 0) {
      const step = Math.min(Math.max(combo, 0), 8);
      tone({ freq: 520 + step * 40, duration: 0.09, type: 'triangle' });
      tone({ freq: 780 + step * 40, duration: 0.12, type: 'triangle', delay: 0.07 });
    },
    wrong() {
      tone({ freq: 220, to: 140, duration: 0.28, type: 'square', volume: 0.09 });
    },
    levelUp() {
      [523, 659, 784, 1046].forEach((freq, index) => {
        tone({ freq, duration: 0.12, type: 'sine', delay: index * 0.08 });
      });
    },
    over() {
      [392, 330, 262].forEach((freq, index) => {
        tone({ freq, duration: 0.22, type: 'triangle', delay: index * 0.14 });
      });
    },
    click() {
      tone({ freq: 660, duration: 0.04, type: 'sine', volume: 0.05 });
    },
  };
}
