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

test('v1 저장 데이터를 v2로 옮기고 기존 기록을 보존한다', () => {
  const legacy = {
    settings: { sound: false, hardMode: true },
    highScores: [{ score: 320, maxCombo: 4, accuracy: 0.8, level: 3, date: '2026-12-01' }],
    stats: { totalCorrect: 12, totalWrong: 3, bestCombo: 4, plays: 2 },
  };
  const backend = memoryBackend({ 'arithmetic-arcade:v1': JSON.stringify(legacy) });
  const store = createStore({ backend });

  assert.equal(store.getSettings().sound, false);
  assert.equal(store.getSettings().hardMode, true);
  assert.equal(store.getSettings().numberMode, 'integer');
  assert.equal(store.bestScore(), 320);
  assert.equal(store.getStats().plays, 2);
  assert.ok(backend.map.has('arithmetic-arcade:v2'), 'v2 키로 저장되어야 한다');
});

test('플레이할 때마다 오늘의 통계가 쌓인다', () => {
  const store = createStore({ backend: memoryBackend(), today: () => '2026-12-07' });
  store.recordPlay(play({ correct: 3, wrong: 1, score: 40 }));
  store.recordPlay(play({ correct: 2, wrong: 2, score: 20 }));

  const [day] = store.getDailyStats();
  assert.equal(day.date, '2026-12-07');
  assert.equal(day.correct, 5);
  assert.equal(day.wrong, 3);
  assert.equal(day.score, 60);
  assert.equal(day.plays, 2);
});

test('일일 도전은 날짜별 최고 점수만 남긴다', () => {
  const store = createStore({ backend: memoryBackend() });
  const first = store.recordDaily('2026-12-07', play({ score: 120, correct: 8, wrong: 2 }));
  assert.equal(first.isPersonalBest, true);
  assert.equal(first.entry.bestScore, 120);

  const lower = store.recordDaily('2026-12-07', play({ score: 80 }));
  assert.equal(lower.isPersonalBest, false);
  assert.equal(lower.entry.bestScore, 120);
  assert.equal(lower.entry.attempts, 2);
  assert.equal(lower.entry.correct, 8);

  const higher = store.recordDaily('2026-12-07', play({ score: 200, correct: 10, wrong: 0 }));
  assert.equal(higher.isPersonalBest, true);
  assert.equal(higher.entry.bestScore, 200);
  assert.equal(higher.entry.correct, 10);
  assert.equal(store.getDaily()['2026-12-07'].bestScore, 200);
});

test('2인 대전 전적을 센다', () => {
  const store = createStore({ backend: memoryBackend() });
  store.recordVersus(0);
  store.recordVersus(1);
  store.recordVersus(0);
  assert.deepEqual(store.getVersus(), { wins: [2, 1], plays: 3 });
});

test('연속 플레이 일수를 센다', () => {
  const backend = memoryBackend();
  const first = createStore({ backend, today: () => '2026-12-05' });
  first.recordPlay(play());
  first.recordPlay(play());
  assert.deepEqual(first.getStreak(), { lastDate: '2026-12-05', days: 1, best: 1 });

  const nextDay = createStore({ backend, today: () => '2026-12-06' });
  nextDay.recordPlay(play());
  assert.deepEqual(nextDay.getStreak(), { lastDate: '2026-12-06', days: 2, best: 2 });

  const afterGap = createStore({ backend, today: () => '2026-12-09' });
  afterGap.recordPlay(play());
  assert.deepEqual(afterGap.getStreak(), { lastDate: '2026-12-09', days: 1, best: 2 });
});

test('배지는 한 번만 풀린다', () => {
  const store = createStore({ backend: memoryBackend(), today: () => '2026-12-07' });
  assert.deepEqual(store.unlockAchievements(['first-play', 'combo-5']), ['first-play', 'combo-5']);
  assert.deepEqual(store.unlockAchievements(['first-play', 'score-500']), ['score-500']);
  assert.deepEqual(store.getAchievements(), {
    'first-play': '2026-12-07',
    'combo-5': '2026-12-07',
    'score-500': '2026-12-07',
  });
});

test('오답 노트는 중복을 합치고 최근 20개만 남긴다', () => {
  const store = createStore({ backend: memoryBackend(), today: () => '2026-12-08' });
  const mistake = (n) => ({ a: n, b: 2, op: '+', answer: n + 2, given: String(n + 3), kind: 'integer', level: 1 });

  store.addMistakes([mistake(1), mistake(2)]);
  store.addMistakes([mistake(1)]);
  assert.equal(store.getMistakes().length, 2);
  assert.equal(store.getMistakes()[0].date, '2026-12-08');

  for (let i = 3; i <= 25; i += 1) store.addMistakes([mistake(i)]);
  const kept = store.getMistakes();
  assert.equal(kept.length, 20);
  assert.equal(kept.at(-1).a, 25);

  store.clearMistakes();
  assert.deepEqual(store.getMistakes(), []);
});

test('기록 초기화는 설정은 두고 진행 기록만 지운다', () => {
  const store = createStore({ backend: memoryBackend(), today: () => '2026-12-08' });
  store.saveSettings({ theme: 'light', soundTheme: 'soft' });
  store.recordPlay(play());
  store.recordVersus(0);
  store.recordDaily('2026-12-08', play());
  store.unlockAchievements(['first-play']);
  store.addMistakes([{ a: 1, b: 2, op: '+', answer: 3 }]);

  store.resetProgress();

  assert.equal(store.getSettings().theme, 'light');
  assert.equal(store.getSettings().soundTheme, 'soft');
  assert.deepEqual(store.getHighScores(), []);
  assert.equal(store.getStats().plays, 0);
  assert.deepEqual(store.getVersus(), { wins: [0, 0], plays: 0 });
  assert.deepEqual(store.getDaily(), {});
  assert.deepEqual(store.getAchievements(), {});
  assert.deepEqual(store.getStreak(), { lastDate: '', days: 0, best: 0 });
  assert.deepEqual(store.getMistakes(), []);
});

test('연산별 통계를 요약에서 누적한다', () => {
  const store = createStore({ backend: memoryBackend(), today: () => '2026-12-08' });
  store.recordPlay({
    ...play(),
    byOp: { '+': { correct: 3, wrong: 1 }, '÷': { correct: 0, wrong: 2 } },
  });

  const stats = store.getOpStats();
  assert.deepEqual(stats['+'], { correct: 3, wrong: 1 });
  assert.deepEqual(stats['÷'], { correct: 0, wrong: 2 });
  assert.deepEqual(stats['×'], { correct: 0, wrong: 0 });
  assert.deepEqual(store.getDailyStats()[0].byOp['+'], { correct: 3, wrong: 1 });
});

test('오답 노트는 복습 결과에 따라 다음 복습일을 정한다', () => {
  const store = createStore({ backend: memoryBackend(), today: () => '2026-12-08' });
  store.addMistakes([{ a: 3, b: 4, op: '+', answer: 7, given: '8', kind: 'integer', level: 1 }]);

  let [entry] = store.getMistakes();
  assert.equal(entry.box, 1);
  assert.equal(entry.dueDate, '2026-12-09');

  store.gradeMistakes([entry], [{ id: 1, correct: true, accepted: true }], '2026-12-09');
  [entry] = store.getMistakes();
  assert.equal(entry.box, 2);
  assert.equal(entry.dueDate, '2026-12-12');

  store.gradeMistakes([entry], [{ id: 1, correct: false, accepted: true }], '2026-12-12');
  [entry] = store.getMistakes();
  assert.equal(entry.box, 1);
  assert.equal(entry.dueDate, '2026-12-13');
});

test('내보낸 기록을 다시 가져올 수 있다', () => {
  const store = createStore({ backend: memoryBackend(), today: () => '2026-12-08' });
  store.recordPlay(play({ score: 120 }));
  store.saveSettings({ theme: 'light' });
  const exported = store.exportData();

  const other = createStore({ backend: memoryBackend() });
  assert.equal(other.importData(exported).settings.theme, 'light');
  assert.equal(other.bestScore(), 120);
  assert.equal(other.importData({ nope: true }), null);
});

test('글자 크기와 플레이어 이름을 저장한다', () => {
  const store = createStore({ backend: memoryBackend() });
  store.saveSettings({ textSize: 'large', playerNames: ['민수', '지희'] });
  assert.equal(store.getSettings().textSize, 'large');
  assert.deepEqual(store.getSettings().playerNames, ['민수', '지희']);

  store.saveSettings({ playerNames: ['아주아주긴이름입니다요', 7] });
  const names = store.getSettings().playerNames;
  assert.equal(names[0].length, 10);
  assert.equal(names[1], '');
});
