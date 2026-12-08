import { createGame, DAILY_PROBLEMS } from './engine.js';
import { createStore } from './storage.js';
import { createUI } from './ui.js';
import { createAudio } from './audio.js';
import { UPDATES } from './updates.js';
import { createSeededRng, seedFromString } from './generator.js';
import { activeStreak, dateKey, summarizeWeek } from './report.js';
import { decodeSharedResult, encodeSharedResult } from './share.js';
import { ACHIEVEMENTS, evaluateAchievements, evaluateGoals } from './achievements.js';
import { shouldShowIosInstallHint } from './platform.js';

const DIFFICULTIES = {
  auto: { startLevel: 1, timeScale: 1 },
  easy: { startLevel: 1, timeScale: 1.4 },
  normal: { startLevel: 3, timeScale: 1 },
  hard: { startLevel: 5, timeScale: 0.7 },
};

const ui = createUI(document);
const game = createGame({ onEvent: handleEvent });
const store = createStore();
const settings = store.getSettings();
const audio = createAudio({ enabled: settings.sound, theme: settings.soundTheme });
const updatesDialog = document.querySelector('#updates-dialog');
const sharedDialog = document.querySelector('#shared-dialog');
const themeMedia = window.matchMedia('(prefers-color-scheme: light)');

let screen = 'home';
let input = '';
let frame = 0;
let autoPaused = false;
let lastMode = 'arcade';
let activeNumberMode = 'integer';
let lastSummary = null;
let lastMistakes = [];
let reviewQueue = [];

function applyTheme(theme = settings.theme) {
  const resolved = theme === 'system' ? (themeMedia.matches ? 'light' : 'dark') : theme;
  document.documentElement.dataset.theme = resolved;
  document.querySelector('meta[name="theme-color"]')?.setAttribute(
    'content',
    resolved === 'light' ? '#f3f5fd' : '#0f1222',
  );
}

function difficultyOptions() {
  return DIFFICULTIES[settings.difficulty] ?? DIFFICULTIES.auto;
}

function showScreen(name) {
  screen = name;
  ui.showScreen(name);
  ui.focusStart(name);
  if (name === 'game') startLoop();
  else stopLoop();
}

function startLoop() {
  stopLoop();
  const step = () => {
    frame = 0;
    game.tick();
    if (screen !== 'game') return;
    renderFrame();
    frame = requestAnimationFrame(step);
  };
  frame = requestAnimationFrame(step);
}

function stopLoop() {
  if (frame) cancelAnimationFrame(frame);
  frame = 0;
}

function renderFrame() {
  const state = game.getState();
  ui.renderGame(state);
  ui.renderCountdown(state);
}

function renderHome() {
  const today = store.getDaily()[dateKey()];
  ui.renderHome({
    best: store.bestScore(),
    stats: store.getStats(),
    dailyBest: today?.bestScore ?? 0,
    streak: activeStreak(store.getStreak(), dateKey()),
  });
}

function applyTextSize(size = settings.textSize) {
  document.documentElement.dataset.text = size;
}

function weakestOp(opStats) {
  let weakest = null;
  for (const [op, entry] of Object.entries(opStats)) {
    const total = entry.correct + entry.wrong;
    if (total < 5) continue;
    const ratio = entry.correct / total;
    if (!weakest || ratio < weakest.ratio) weakest = { op, ratio };
  }
  return weakest?.op ?? null;
}

function showRecords() {
  ui.renderRecords(store.getHighScores());
  ui.renderRecordsSummary({
    stats: store.getStats(),
    dailyBest: Math.max(0, ...Object.values(store.getDaily()).map((entry) => entry.bestScore)),
    versus: store.getVersus(),
  });
  const opStats = store.getOpStats();
  ui.renderOpStats(opStats, weakestOp(opStats));
  ui.renderGoals(evaluateGoals({
    opStats,
    stats: store.getStats(),
    highScores: store.getHighScores(),
  }));
  ui.renderMistakes(store.getMistakes(), dateKey());
  ui.renderBadges(ACHIEVEMENTS, store.getAchievements());
  showScreen('records');
}

function showReport() {
  ui.renderReport(
    summarizeWeek(store.getDailyStats(), dateKey(), 7),
    activeStreak(store.getStreak(), dateKey()),
  );
  showScreen('report');
}

function modeForReview(problems) {
  const kinds = new Set(problems.map((problem) => problem.kind ?? 'integer'));
  if (kinds.size > 1) return 'review';
  const [kind] = kinds;
  if (kind === 'fraction') return 'fraction';
  if (kind === 'decimal') return 'decimal';
  return 'negative';
}

function startGame(mode = 'arcade', extra = {}) {
  lastMode = mode;
  autoPaused = false;
  lastSummary = null;
  lastMistakes = [];
  input = '';

  if (mode === 'daily') activeNumberMode = 'integer';
  else if (mode === 'review') activeNumberMode = modeForReview(extra.problems ?? []);
  else activeNumberMode = settings.numberMode;

  ui.renderAnswer('');
  ui.clearFeedback();
  ui.resetProblem();
  ui.setMode(mode);
  ui.setNumberMode(activeNumberMode);
  showScreen('game');

  const difficulty = mode === 'daily' ? { startLevel: 1, timeScale: 1 } : difficultyOptions();
  const options = {
    mode,
    numberMode: activeNumberMode,
    ops: mode === 'practice' ? (extra.ops ?? settings.practiceOps) : null,
    ...difficulty,
  };

  if (mode === 'daily') {
    // 모두 같은 문제를 풀도록 날짜를 시드로 쓴다.
    options.maxProblems = DAILY_PROBLEMS;
    options.rng = createSeededRng(seedFromString(dateKey()));
  }

  if (mode === 'review') {
    options.problems = extra.problems ?? [];
    reviewQueue = options.problems;
    options.startLevel = 1;
    options.timeScale = 1;
  } else {
    reviewQueue = [];
  }

  if (extra.column) options.twoDigit = true;

  game.start(options);
  audio.unlock();
  renderFrame();
}

function press(key) {
  if (key === 'back') {
    input = input.slice(0, -1);
    ui.renderAnswer(input);
    return;
  }
  if (key === 'submit') {
    submit();
    return;
  }

  const symbols = activeNumberMode === 'review'
    ? ['-', '.', '/']
    : [{ negative: '-', decimal: '.', fraction: '/' }[activeNumberMode]];
  if (!/^\d$/.test(key) && !symbols.includes(key)) return;
  if (game.getState().status !== 'playing') return;
  if (input.length >= 8) return;

  if (key === '-' || key === '.' || key === '/') {
    if (key === '-') {
      if (input.length > 0) return;
    } else if (!input || input.includes(key) || input.endsWith('-')) {
      return;
    }
    input += key;
  } else if (input === '0') {
    input = key;
  } else {
    input += key;
  }

  ui.renderAnswer(input);
}

function submit() {
  if (!input) return;
  const result = game.submit(input);
  if (result.accepted) {
    input = '';
    ui.renderAnswer('');
  }
}

function openPause() {
  document.querySelector('#btn-quit').textContent = lastMode === 'practice' ? '그만하기' : '홈으로';
  ui.showPause(true);
}

function closePause() {
  ui.showPause(false);
  ui.focusStart('game');
}

function togglePause() {
  const state = game.getState();
  if (state.status === 'playing' || state.status === 'feedback' || state.status === 'countdown') {
    if (game.pause()) openPause();
    return;
  }
  if (state.status === 'paused') {
    if (game.resume()) closePause();
  }
}

function quitFromPause() {
  autoPaused = false;
  ui.showPause(false);
  if (lastMode === 'practice') {
    game.end();
    return;
  }
  game.abandon();
  renderHome();
  showScreen('home');
}

function openSettings() {
  ui.fillSettings(settings);
  showScreen('settings');
}

function unlockBadges(summary) {
  const data = {
    stats: store.getStats(),
    daily: store.getDaily(),
    versus: store.getVersus(),
    dailyStats: store.getDailyStats(),
    streak: store.getStreak(),
  };
  const satisfied = evaluateAchievements({ summary, data, today: dateKey() });
  const known = store.getAchievements();
  const fresh = satisfied
    .filter((achievement) => !known[achievement.id])
    .map((achievement) => achievement.id);
  if (!fresh.length) return [];

  const unlocked = store.unlockAchievements(fresh);
  return ACHIEVEMENTS.filter((achievement) => unlocked.includes(achievement.id));
}

async function shareResult() {
  if (!lastSummary) return;
  const code = encodeSharedResult(lastSummary, dateKey());
  const url = `${location.origin}${location.pathname}#r=${code}`;
  try {
    await navigator.clipboard.writeText(url);
    ui.announce('공유 링크를 복사했어요.');
  } catch {
    window.prompt('이 링크를 복사해 공유하세요.', url);
  }
}

document.querySelector('#keypad').addEventListener('click', (event) => {
  const button = event.target.closest('button[data-key]');
  if (!button) return;
  press(button.dataset.key);
  // 마우스·터치 클릭(detail > 0)이면 포커스를 버튼에 남기지 않는다.
  // 그래야 이어서 Enter를 눌렀을 때 숫자가 한 번 더 들어가지 않고 제출된다.
  if (event.detail > 0) button.blur();
});

document.addEventListener('keydown', (event) => {
  if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;

  if (event.key === 'Escape') {
    if (screen === 'game') {
      event.preventDefault();
      togglePause();
    }
    return;
  }

  if (screen !== 'game') return;

  if (/^\d$/.test(event.key) || ['-', '.', '/'].includes(event.key)) {
    event.preventDefault();
    press(event.key);
    return;
  }
  if (event.key === 'Backspace') {
    event.preventDefault();
    press('back');
    return;
  }
  if (event.key === 'Enter') {
    const target = event.target;
    if (target instanceof Element && target.closest('button, a, input, select, textarea')) return;
    event.preventDefault();
    press('submit');
  }
});

document.addEventListener('visibilitychange', () => {
  if (screen !== 'game') return;

  if (document.hidden) {
    if (game.pause()) {
      autoPaused = true;
      openPause();
    }
    return;
  }

  if (autoPaused) {
    autoPaused = false;
    if (game.resume()) closePause();
  }
});

function handleEvent(event) {
  switch (event.type) {
    case 'problem':
      ui.clearFeedback();
      break;
    case 'correct':
      audio.correct(event.combo);
      ui.showFeedback({ correct: true, gained: event.gained });
      ui.announce(`정답! ${event.gained}점`);
      break;
    case 'wrong':
      audio.wrong();
      ui.showFeedback({ correct: false, answer: event.answer });
      ui.announce(
        event.reason === 'timeout'
          ? `시간 초과. 정답은 ${event.answer}`
          : `오답. 정답은 ${event.answer}`,
      );
      break;
    case 'levelup':
      audio.levelUp();
      ui.announce(`레벨 ${event.level}`);
      break;
    case 'over': {
      audio.over();
      const summary = event.summary;
      lastSummary = summary;
      lastMistakes = event.mistakes ?? [];

      let resultOptions;
      if (lastMode === 'versus') {
        store.recordPlay(summary, { ranked: false });
        store.recordVersus(summary.winner);
        resultOptions = { summary, mode: 'versus' };
      } else if (lastMode === 'daily') {
        store.recordPlay(summary, { ranked: false });
        const daily = store.recordDaily(dateKey(), summary);
        resultOptions = {
          summary,
          mode: 'daily',
          best: daily.entry.bestScore,
          isPersonalBest: daily.isPersonalBest,
        };
        renderHome();
      } else {
        const ranked = lastMode === 'arcade';
        const result = store.recordPlay(summary, { ranked });
        if (!result.saved) {
          ui.setBanner('이 브라우저에서는 기록을 저장할 수 없어요. 이번 판 기록만 남습니다.');
        }
        resultOptions = {
          summary,
          mode: lastMode,
          isPersonalBest: result.isPersonalBest,
          best: result.data.highScores[0]?.score ?? 0,
        };
      }

      resultOptions.newBadges = unlockBadges(summary);
      resultOptions.canReview = lastMistakes.length > 0 && lastMode !== 'versus';

      if (lastMode !== 'versus') {
        if (lastMode === 'review' && reviewQueue.length) {
          store.gradeMistakes(reviewQueue, event.outcomes ?? [], dateKey());
        } else {
          store.addMistakes(lastMistakes, dateKey());
        }
      }
      reviewQueue = [];

      ui.renderResult(resultOptions);
      showScreen('result');
      break;
    }
    default:
      break;
  }
}

document.querySelector('#btn-start').addEventListener('click', () => startGame('arcade'));
document.querySelector('#btn-practice').addEventListener('click', () => startGame('practice'));
document.querySelector('#btn-drill').addEventListener('click', () => showScreen('drill'));
document.querySelector('#btn-daily').addEventListener('click', () => startGame('daily'));
document.querySelector('#btn-versus').addEventListener('click', () => startGame('versus'));

for (const button of document.querySelectorAll('[data-drill]')) {
  button.addEventListener('click', () => {
    if (button.dataset.drill === 'column') {
      startGame('practice', { column: true, ops: ['+', '-'] });
    } else {
      startGame('practice', { ops: [button.dataset.drill] });
    }
  });
}

document.querySelector('#btn-drill-back').addEventListener('click', () => {
  renderHome();
  showScreen('home');
});
document.querySelector('#btn-restart').addEventListener('click', () => {
  startGame(lastMode === 'review' ? 'practice' : lastMode);
});
document.querySelector('#btn-review').addEventListener('click', () => {
  if (lastMistakes.length) startGame('review', { problems: lastMistakes });
});
document.querySelector('#btn-mistakes-practice').addEventListener('click', () => {
  const all = store.getMistakes();
  if (!all.length) return;
  const today = dateKey();
  const due = all.filter((item) => !item.dueDate || item.dueDate <= today);
  startGame('review', { problems: due.length ? due : all });
});
document.querySelector('#btn-weak-practice').addEventListener('click', (event) => {
  const op = event.currentTarget.dataset.op;
  if (op) startGame('practice', { ops: [op] });
});
document.querySelector('#btn-share').addEventListener('click', shareResult);
document.querySelector('#btn-home').addEventListener('click', () => {
  game.abandon();
  renderHome();
  showScreen('home');
});
document.querySelector('#btn-records').addEventListener('click', showRecords);
document.querySelector('#btn-records-back').addEventListener('click', () => {
  renderHome();
  showScreen('home');
});
document.querySelector('#btn-report').addEventListener('click', showReport);
document.querySelector('#btn-report-back').addEventListener('click', () => {
  renderHome();
  showScreen('home');
});
document.querySelector('#btn-settings').addEventListener('click', openSettings);
document.querySelector('#btn-settings-back').addEventListener('click', () => {
  renderHome();
  showScreen('home');
});
document.querySelector('#btn-reset').addEventListener('click', () => {
  const ok = window.confirm('점수, 배지, 오답 노트가 모두 지워져요. 설정은 그대로 남아요. 계속할까요?');
  if (!ok) return;
  store.resetProgress();
  renderHome();
  showScreen('home');
  ui.announce('기록을 모두 지웠어요.');
});
document.querySelector('#btn-pause').addEventListener('click', togglePause);
document.querySelector('#btn-resume').addEventListener('click', () => {
  if (game.resume()) closePause();
});
document.querySelector('#btn-quit').addEventListener('click', quitFromPause);
document.querySelector('#btn-updates').addEventListener('click', () => {
  updatesDialog.showModal();
});

let installPrompt = null;
const installButton = document.querySelector('#btn-install');
const iosDialog = document.querySelector('#ios-dialog');
const standalone = window.matchMedia('(display-mode: standalone)').matches
  || window.navigator.standalone === true;
const iosInstallHint = shouldShowIosInstallHint({
  userAgent: navigator.userAgent,
  maxTouchPoints: navigator.maxTouchPoints ?? 0,
  standalone,
});

if (iosInstallHint) installButton.hidden = false;

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  installPrompt = event;
  installButton.hidden = false;
});

installButton.addEventListener('click', async () => {
  if (!installPrompt) {
    if (iosInstallHint) iosDialog.showModal();
    return;
  }
  installPrompt.prompt();
  await installPrompt.userChoice;
  installPrompt = null;
  installButton.hidden = true;
});

document.querySelector('#btn-export').addEventListener('click', () => {
  const data = store.exportData();
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `arithmetic-arcade-${dateKey()}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  ui.announce('기록 파일을 내보냈어요.');
});

const importFile = document.querySelector('#import-file');
document.querySelector('#btn-import').addEventListener('click', () => importFile.click());
importFile.addEventListener('change', async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;
  let raw = null;
  try {
    raw = JSON.parse(await file.text());
  } catch {
    raw = null;
  }
  event.target.value = '';
  if (!raw || typeof raw !== 'object') {
    ui.setBanner('가져올 수 없는 파일이에요. 내보낸 기록 파일(.json)을 골라 주세요.');
    return;
  }
  if (!window.confirm('지금 기록을 이 파일의 기록으로 바꿀까요?')) return;

  const data = store.importData(raw);
  if (!data) {
    ui.setBanner('가져올 수 없는 파일이에요. 내보낸 기록 파일(.json)을 골라 주세요.');
    return;
  }
  Object.assign(settings, data.settings);
  audio.setEnabled(settings.sound);
  audio.setTheme(settings.soundTheme);
  applyTheme(settings.theme);
  applyTextSize(settings.textSize);
  ui.setPlayerNames(settings.playerNames);
  ui.fillSettings(settings);
  renderHome();
  showScreen('home');
  ui.announce('기록을 가져왔어요.');
});

window.addEventListener('appinstalled', () => {
  installPrompt = null;
  installButton.hidden = true;
  ui.announce('홈 화면에 추가했어요.');
});

document.querySelector('#settings-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const saved = store.saveSettings(ui.readSettingsForm());
  Object.assign(settings, saved);
  audio.setEnabled(saved.sound);
  audio.setTheme(saved.soundTheme);
  applyTheme(saved.theme);
  applyTextSize(saved.textSize);
  ui.setPlayerNames(saved.playerNames);
  ui.fillSettings(saved);
  ui.announce('설정을 저장했어요.');
  renderHome();
  showScreen('home');
});

updatesDialog.addEventListener('click', (event) => {
  if (event.target === updatesDialog) updatesDialog.close();
});

sharedDialog.addEventListener('click', (event) => {
  if (event.target === sharedDialog) sharedDialog.close();
});

sharedDialog.addEventListener('close', () => {
  history.replaceState(null, '', `${location.pathname}${location.search}`);
});

themeMedia.addEventListener('change', () => {
  if (settings.theme === 'system') applyTheme('system');
});

const sharedCode = location.hash.match(/^#r=([A-Za-z0-9_-]+)$/)?.[1];
if (sharedCode) {
  const shared = decodeSharedResult(sharedCode);
  if (shared) {
    ui.renderShared(shared);
    sharedDialog.showModal();
  }
}

if (store.isMemoryMode()) {
  ui.setBanner('이 브라우저에서는 기록을 저장할 수 없어요. 이번 판 기록만 남습니다.');
}

applyTheme();
applyTextSize();
ui.setPlayerNames(settings.playerNames);
ui.fillSettings(settings);
ui.renderUpdates(UPDATES);
renderHome();
ui.showScreen('home');
ui.focusStart('home');

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
}
