import { createGame, DAILY_PROBLEMS } from './engine.js';
import { createStore } from './storage.js';
import { createUI } from './ui.js';
import { createAudio } from './audio.js';
import { UPDATES } from './updates.js';
import { createSeededRng, seedFromString } from './generator.js';
import { dateKey, summarizeWeek } from './report.js';
import { decodeSharedResult, encodeSharedResult } from './share.js';

const ui = createUI(document);
const game = createGame({ onEvent: handleEvent });
const store = createStore();
const settings = store.getSettings();
const audio = createAudio({ enabled: settings.sound });
const updatesDialog = document.querySelector('#updates-dialog');
const sharedDialog = document.querySelector('#shared-dialog');

let screen = 'home';
let input = '';
let frame = 0;
let autoPaused = false;
let lastMode = 'arcade';
let activeNumberMode = 'integer';
let lastSummary = null;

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
  });
}

function showRecords() {
  ui.renderRecords(store.getHighScores());
  showScreen('records');
}

function showReport() {
  ui.renderReport(summarizeWeek(store.getDailyStats(), dateKey(), 7));
  showScreen('report');
}

function startGame(mode = 'arcade') {
  lastMode = mode;
  autoPaused = false;
  lastSummary = null;
  input = '';
  activeNumberMode = mode === 'daily' ? 'integer' : settings.numberMode;
  ui.renderAnswer('');
  ui.clearFeedback();
  ui.resetProblem();
  ui.setMode(mode);
  ui.setNumberMode(activeNumberMode);
  showScreen('game');

  const options = {
    mode,
    hardMode: mode === 'daily' ? false : settings.hardMode,
    numberMode: activeNumberMode,
    ops: mode === 'practice' ? settings.practiceOps : null,
  };

  if (mode === 'daily') {
    // 모두 같은 문제를 풀도록 날짜를 시드로 쓴다.
    options.maxProblems = DAILY_PROBLEMS;
    options.rng = createSeededRng(seedFromString(dateKey()));
  }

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

  const symbol = { negative: '-', decimal: '.', fraction: '/' }[activeNumberMode];
  if (!/^\d$/.test(key) && key !== symbol) return;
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

      if (lastMode === 'versus') {
        store.recordPlay(summary, { ranked: false });
        store.recordVersus(summary.winner);
        ui.renderResult({ summary, mode: 'versus' });
      } else if (lastMode === 'daily') {
        store.recordPlay(summary, { ranked: false });
        const daily = store.recordDaily(dateKey(), summary);
        ui.renderResult({
          summary,
          mode: 'daily',
          best: daily.entry.bestScore,
          isPersonalBest: daily.isPersonalBest,
        });
        renderHome();
      } else {
        const ranked = lastMode === 'arcade';
        const result = store.recordPlay(summary, { ranked });
        if (!result.saved) {
          ui.setBanner('이 브라우저에서는 기록을 저장할 수 없어요. 이번 판 기록만 남습니다.');
        }
        ui.renderResult({
          summary,
          isPersonalBest: result.isPersonalBest,
          best: result.data.highScores[0]?.score ?? 0,
          mode: lastMode,
        });
      }

      showScreen('result');
      break;
    }
    default:
      break;
  }
}

document.querySelector('#btn-start').addEventListener('click', () => startGame('arcade'));
document.querySelector('#btn-practice').addEventListener('click', () => startGame('practice'));
document.querySelector('#btn-daily').addEventListener('click', () => startGame('daily'));
document.querySelector('#btn-versus').addEventListener('click', () => startGame('versus'));
document.querySelector('#btn-restart').addEventListener('click', () => startGame(lastMode));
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

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  installPrompt = event;
  installButton.hidden = false;
});

installButton.addEventListener('click', async () => {
  if (!installPrompt) return;
  installPrompt.prompt();
  await installPrompt.userChoice;
  installPrompt = null;
  installButton.hidden = true;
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
