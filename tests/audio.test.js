import test from 'node:test';
import assert from 'node:assert/strict';
import { createAudio } from '../js/audio.js';

function fakeFactory() {
  const calls = { created: 0, started: 0, frequencies: [] };
  const audioContext = {
    state: 'running',
    currentTime: 0,
    destination: {},
    createOscillator() {
      calls.created += 1;
      return {
        type: 'sine',
        frequency: {
          setValueAtTime(value) {
            calls.frequencies.push(value);
          },
          exponentialRampToValueAtTime() {},
        },
        connect() {},
        start() {
          calls.started += 1;
        },
        stop() {},
      };
    },
    createGain() {
      return {
        gain: {
          setValueAtTime() {},
          exponentialRampToValueAtTime() {},
        },
        connect() {},
      };
    },
    resume() {},
  };
  return { audioContext, calls };
}

test('효과음을 끄면 오디오 컨텍스트를 만들지 않는다', () => {
  let created = 0;
  const audio = createAudio({
    enabled: false,
    factory: () => {
      created += 1;
      return fakeFactory().audioContext;
    },
  });
  audio.correct(3);
  audio.click();
  assert.equal(created, 0);
});

test('정답 효과음은 콤보에 따라 높은 음을 낸다', () => {
  const { audioContext, calls } = fakeFactory();
  const audio = createAudio({ factory: () => audioContext });
  audio.correct(4);
  assert.equal(calls.created, 2);
  assert.equal(calls.frequencies[0], 680);
  assert.equal(calls.started, 2);
});

test('오디오를 만들 수 없으면 조용히 넘어간다', () => {
  const audio = createAudio({
    factory: () => {
      throw new Error('no audio');
    },
  });
  assert.doesNotThrow(() => audio.wrong());
});

test('사운드 테마를 바꾸면 다른 음이 난다', () => {
  const { audioContext, calls } = fakeFactory();
  const audio = createAudio({ factory: () => audioContext, theme: 'soft' });
  audio.correct(0);
  assert.equal(calls.frequencies[0], 440);

  calls.frequencies.length = 0;
  audio.setTheme('retro');
  audio.correct(0);
  assert.equal(calls.frequencies[0], 660);

  calls.frequencies.length = 0;
  audio.setTheme('없는테마');
  audio.correct(0);
  assert.equal(calls.frequencies[0], 660);
});
