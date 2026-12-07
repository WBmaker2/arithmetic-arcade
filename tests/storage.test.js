import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore, DEFAULT_DATA, STORAGE_KEY } from '../js/storage.js';

function memoryBackend(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      map.set(key, String(value));
    },
    removeItem(key) {
      map.delete(key);
    },
  };
}

function play(overrides = {}) {
  return {
    score: 100,
    maxCombo: 3,
    accuracy: 0.5,
    correct: 5,
    wrong: 5,
    level: 2,
    ...overrides,
  };
}

test('저장된 값이 없으면 기본값을 쓴다', () => {
  const store = createStore({ backend: memoryBackend() });
  assert.deepEqual(store.getSettings(), DEFAULT_DATA.settings);
  assert.deepEqual(store.getHighScores(), []);
  assert.equal(store.bestScore(), 0);
});

test('설정은 같은 저장소를 쓰는 다음 인스턴스에도 남는다', () => {
  const backend = memoryBackend();
  const first = createStore({ backend });
  first.saveSettings({ sound: false, hardMode: true, practiceOps: ['×'] });

  const second = createStore({ backend });
  assert.equal(second.getSettings().sound, false);
  assert.equal(second.getSettings().hardMode, true);
  assert.deepEqual(second.getSettings().practiceOps, ['×']);
});

test('망가진 JSON은 기본값으로 복구한다', () => {
  const backend = memoryBackend({ [STORAGE_KEY]: '{nope' });
  const store = createStore({ backend });
  assert.equal(store.getStats().plays, 0);
  assert.equal(store.isMemoryMode(), false);
});

test('기록은 상위 5개만 남기고 통계는 누적한다', () => {
  const store = createStore({
    backend: memoryBackend(),
    today: () => '2026-12-07',
  });
  for (let i = 1; i <= 7; i += 1) {
    store.recordPlay(play({ score: i * 100, maxCombo: i, level: i }));
  }
  assert.deepEqual(store.getHighScores().map((entry) => entry.score), [700, 600, 500, 400, 300]);
  assert.equal(store.getStats().plays, 7);
  assert.equal(store.getStats().totalCorrect, 35);
  assert.equal(store.getStats().bestCombo, 7);
  assert.equal(store.getHighScores()[0].date, '2026-12-07');
});

test('이전 최고 점수보다 높을 때만 개인 최고 기록이다', () => {
  const store = createStore({ backend: memoryBackend() });
  assert.equal(store.recordPlay(play({ score: 100 })).isPersonalBest, true);
  assert.equal(store.recordPlay(play({ score: 50 })).isPersonalBest, false);
  assert.equal(store.recordPlay(play({ score: 200 })).isPersonalBest, true);
});

test('연습 기록은 순위표에 들어가지 않는다', () => {
  const store = createStore({ backend: memoryBackend() });
  const result = store.recordPlay(play({ score: 999, maxCombo: 99 }), { ranked: false });
  assert.equal(store.getHighScores().length, 0);
  assert.equal(store.getStats().plays, 1);
  assert.equal(result.isPersonalBest, false);
});

test('저장에 실패하면 메모리 모드로 계속 동작한다', () => {
  const backend = {
    getItem: () => null,
    setItem() {
      throw new Error('quota exceeded');
    },
  };
  const store = createStore({ backend });
  store.saveSettings({ sound: false });
  assert.equal(store.isMemoryMode(), true);
  assert.equal(store.getSettings().sound, false);
  assert.equal(store.recordPlay(play()).saved, false);
});
