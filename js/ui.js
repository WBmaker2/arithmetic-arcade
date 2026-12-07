export function createUI(root = document) {
  const $ = (selector) => {
    const element = root.querySelector(selector);
    if (!element) throw new Error(`요소를 찾을 수 없어요: ${selector}`);
    return element;
  };

  const els = {
    screens: [...root.querySelectorAll('[data-screen]')],
    banner: $('#banner'),
    live: $('#live'),
    homeBest: $('#home-best'),
    homeStats: $('#home-stats'),
    hudLevel: $('#hud-level'),
    hudLives: $('#hud-lives'),
    hudTime: $('#hud-time'),
    hudTimeUnit: $('#hud-time-unit'),
    hudCombo: $('#hud-combo'),
    hudScore: $('#hud-score'),
    timebarFill: $('#timebar-fill'),
    problemCard: $('#problem-card'),
    problemText: $('#problem-text'),
    answerDisplay: $('#answer-display'),
    feedback: $('#feedback'),
    countdown: $('#countdown'),
    countdownValue: $('#countdown-value'),
    resultBadge: $('#result-badge'),
    resultTitle: $('#result-title'),
    resultScore: $('#result-score'),
    resultCombo: $('#result-combo'),
    resultAccuracy: $('#result-accuracy'),
    resultLevel: $('#result-level'),
    resultBest: $('#result-best'),
    resultBestRow: $('#result-best-row'),
    recordsList: $('#records-list'),
    recordsEmpty: $('#records-empty'),
    gameScreen: $('[data-screen="game"]'),
    app: $('#main'),
    skip: $('.skip'),
    pauseOverlay: $('#pause-overlay'),
    btnResume: $('#btn-resume'),
    settingsForm: $('#settings-form'),
    updatesList: $('#updates-list'),
  };

  let lastProblemId = 0;
  let lastCountdown = null;
  let announceTimer = 0;

  function screenElement(name) {
    return els.screens.find((element) => element.dataset.screen === name);
  }

  return {
    showScreen(name) {
      for (const element of els.screens) {
        element.hidden = element.dataset.screen !== name;
      }
      document.body.dataset.screen = name;
    },

    focusStart(name) {
      const target = screenElement(name)?.querySelector('[data-focus]');
      if (target) target.focus({ preventScroll: true });
    },

    resetProblem() {
      lastProblemId = 0;
      lastCountdown = null;
      els.problemText.textContent = '준비…';
      els.problemCard.classList.remove('is-correct', 'is-wrong', 'is-entering');
    },

    setBanner(text) {
      els.banner.hidden = !text;
      els.banner.textContent = text || '';
    },

    announce(text) {
      clearTimeout(announceTimer);
      els.live.textContent = '';
      announceTimer = setTimeout(() => {
        els.live.textContent = text;
      }, 60);
    },

    renderHome({ best, stats }) {
      els.homeBest.textContent = best > 0 ? best.toLocaleString('ko-KR') : '—';
      els.homeStats.textContent = stats.plays > 0
        ? `${stats.plays}판 · 정답 ${stats.totalCorrect}개 · 최고 콤보 ×${stats.bestCombo}`
        : '아직 기록이 없어요';
    },

    renderGame(state) {
      els.hudLevel.textContent = String(state.level);
      els.hudLives.textContent = '❤'.repeat(state.lives) + '♡'.repeat(Math.max(0, 3 - state.lives));
      els.hudLives.setAttribute('aria-label', `라이프 ${state.lives}개`);
      els.hudCombo.textContent = `×${Math.max(1, state.combo)}`;
      els.hudScore.textContent = state.score.toLocaleString('ko-KR');

      if (state.mode === 'practice') {
        els.hudTime.textContent = '∞';
        els.hudTimeUnit.textContent = '';
        els.timebarFill.style.transform = 'scaleX(0)';
      } else if (state.status === 'countdown' || state.status === 'idle') {
        els.hudTime.textContent = '—';
        els.hudTimeUnit.textContent = '';
        els.timebarFill.style.transform = 'scaleX(1)';
      } else {
        els.hudTime.textContent = (Math.max(0, state.timeLeftMs) / 1000).toFixed(1);
        els.hudTimeUnit.textContent = '초';
        const ratio = Math.min(1, Math.max(0, state.timeLeftMs / state.timeLimitMs));
        els.timebarFill.style.transform = `scaleX(${ratio})`;
      }

      if (state.problem && state.problem.id !== lastProblemId) {
        lastProblemId = state.problem.id;
        els.problemText.textContent = `${state.problem.a} ${state.problem.op} ${state.problem.b} = ?`;
        els.problemCard.classList.remove('is-entering');
        void els.problemCard.offsetWidth;
        els.problemCard.classList.add('is-entering');
      }
    },

    renderAnswer(value) {
      const empty = value === '' || value === undefined || value === null;
      els.answerDisplay.textContent = empty ? '—' : String(value);
      els.answerDisplay.classList.toggle('is-empty', empty);
    },

    setMode(mode) {
      els.gameScreen.dataset.mode = mode;
    },

    showPause(visible) {
      els.pauseOverlay.hidden = !visible;
      els.app.inert = visible;
      els.skip.inert = visible;
      if (visible) els.btnResume.focus({ preventScroll: true });
    },

    renderCountdown(state) {
      const visible = state.status === 'countdown';
      els.countdown.hidden = !visible;
      if (!visible) {
        lastCountdown = null;
        return;
      }
      const value = String(Math.max(1, Math.ceil(state.countdownMsLeft / 1000)));
      if (value !== lastCountdown) {
        lastCountdown = value;
        els.countdownValue.textContent = value;
      }
    },

    showFeedback({ correct, gained = 0, answer }) {
      els.problemCard.classList.remove('is-correct', 'is-wrong', 'is-entering');
      void els.problemCard.offsetWidth;
      els.problemCard.classList.add(correct ? 'is-correct' : 'is-wrong');
      els.feedback.hidden = false;
      els.feedback.textContent = correct ? `정답! +${gained}` : `정답은 ${answer}`;
    },

    clearFeedback() {
      els.problemCard.classList.remove('is-correct', 'is-wrong');
      els.feedback.hidden = true;
      els.feedback.textContent = '';
    },

    renderResult({ summary, isPersonalBest = false, best = 0, mode = 'arcade' }) {
      els.resultTitle.textContent = mode === 'practice' ? '연습 결과' : '게임 오버!';
      els.resultScore.textContent = summary.score.toLocaleString('ko-KR');
      els.resultCombo.textContent = `×${summary.maxCombo}`;
      els.resultAccuracy.textContent = `${Math.round(summary.accuracy * 100)}%`;
      els.resultLevel.textContent = String(summary.level);
      els.resultBest.textContent = best > 0 ? best.toLocaleString('ko-KR') : '—';
      els.resultBestRow.hidden = mode === 'practice';
      els.resultBadge.hidden = !isPersonalBest;
    },

    renderRecords(highScores) {
      els.recordsList.replaceChildren();
      els.recordsEmpty.hidden = highScores.length > 0;

      highScores.forEach((entry, index) => {
        const item = document.createElement('li');
        item.className = 'record';

        const rank = document.createElement('span');
        rank.className = 'record__rank';
        rank.textContent = `${index + 1}위`;

        const score = document.createElement('strong');
        score.className = 'record__score';
        score.textContent = entry.score.toLocaleString('ko-KR');

        const meta = document.createElement('span');
        meta.className = 'record__meta';
        meta.textContent = `Lv.${entry.level} · ×${entry.maxCombo} · ${Math.round(entry.accuracy * 100)}% · ${entry.date}`;

        item.append(rank, score, meta);
        els.recordsList.append(item);
      });
    },

    fillSettings(settings) {
      const form = els.settingsForm;
      form.elements.sound.checked = settings.sound !== false;
      form.elements.hardMode.checked = settings.hardMode === true;
      for (const input of form.querySelectorAll('input[name="ops"]')) {
        input.checked = settings.practiceOps.includes(input.value);
      }
    },

    readSettingsForm() {
      const form = els.settingsForm;
      const ops = [...form.querySelectorAll('input[name="ops"]:checked')].map((input) => input.value);
      return {
        sound: form.elements.sound.checked,
        hardMode: form.elements.hardMode.checked,
        practiceOps: ops.length ? ops : ['+', '-'],
      };
    },

    renderUpdates(updates) {
      els.updatesList.replaceChildren();

      for (const entry of updates) {
        const item = document.createElement('li');
        const date = document.createElement('p');
        date.className = 'updates__date';
        date.textContent = entry.date;

        const list = document.createElement('ul');
        list.className = 'updates__items';
        for (const text of entry.items) {
          const line = document.createElement('li');
          line.textContent = text;
          list.append(line);
        }

        item.append(date, list);
        els.updatesList.append(item);
      }
    },
  };
}
