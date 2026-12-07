import { createGame } from './engine.js';
import { createStore } from './storage.js';
import { createUI } from './ui.js';
import { createAudio } from './audio.js';
import { UPDATES } from './updates.js';

const ui = createUI(document);
const game = createGame({ onEvent: handleEvent });
const store = createStore();
const settings = store.getSettings();
const audio = createAudio({ enabled: settings.sound });
const updatesDialog = document.querySelector('#updates-dialog');

let screen = 'home';
let input = '';
let frame = 0;
let autoPaused = false;
let lastMode = 'arcade';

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
  ui.renderHome({ best: store.bestScore(), stats: store.getStats() });
}

function showRecords() {
  ui.renderRecords(store.getHighScores());
  showScreen('records');
}

function startGame(mode = 'arcade') {
  lastMode = mode;
  autoPaused = false;
  input = '';
  ui.renderAnswer('');
  ui.clearFeedback();
  ui.resetProblem();
  ui.setMode(mode);
  showScreen('game');
  game.start({
    mode,
    hardMode: settings.hardMode,
    ops: mode === 'practice' ? settings.practiceOps : null,
  });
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
  if (!/^\d$/.test(key)) return;
  if (game.getState().status !== 'playing') return;
  if (input.length >= 4) return;
  input = input === '0' ? key : input + key;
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
  if (/^\d$/.test(event.key)) {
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
      const ranked = lastMode === 'arcade';
      const result = store.recordPlay(event.summary, { ranked });
      if (!result.saved) {
        ui.setBanner('이 브라우저에서는 기록을 저장할 수 없어요. 이번 판 기록만 남습니다.');
      }
      ui.renderResult({
        summary: event.summary,
        isPersonalBest: result.isPersonalBest,
        best: result.data.highScores[0]?.score ?? 0,
        mode: lastMode,
      });
      showScreen('result');
      break;
    }
    default:
      break;
  }
}

document.querySelector('#btn-start').addEventListener('click', () => startGame('arcade'));
document.querySelector('#btn-practice').addEventListener('click', () => startGame('practice'));
document.querySelector('#btn-restart').addEventListener('click', () => startGame(lastMode));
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

if (store.isMemoryMode()) {
  ui.setBanner('이 브라우저에서는 기록을 저장할 수 없어요. 이번 판 기록만 남습니다.');
}

ui.fillSettings(settings);
ui.renderUpdates(UPDATES);
renderHome();
ui.showScreen('home');
ui.focusStart('home');
