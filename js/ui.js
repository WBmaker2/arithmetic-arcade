import { formatKoreanDate } from './report.js';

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
    dailyHint: $('#daily-hint'),
    hudLevel: $('#hud-level'),
    hudLives: $('#hud-lives'),
    hudTime: $('#hud-time'),
    hudTimeUnit: $('#hud-time-unit'),
    hudCombo: $('#hud-combo'),
    hudScore: $('#hud-score'),
    timebarFill: $('#timebar-fill'),
    versusHud: $('#versus-hud'),
    versusP1: $('#versus-p1'),
    versusP2: $('#versus-p2'),
    versusTurn: $('#versus-turn'),
    problemCard: $('#problem-card'),
    problemText: $('#problem-text'),
    answerDisplay: $('#answer-display'),
    feedback: $('#feedback'),
    countdown: $('#countdown'),
    countdownValue: $('#countdown-value'),
    extraKeys: [...root.querySelectorAll('.key--extra')],
    resultBadge: $('#result-badge'),
    resultTitle: $('#result-title'),
    resultScore: $('#result-score'),
    resultCombo: $('#result-combo'),
    resultAccuracy: $('#result-accuracy'),
    resultLevel: $('#result-level'),
    resultBest: $('#result-best'),
    resultBestRow: $('#result-best-row'),
    resultBestLabel: $('#result-best-label'),
    resultBadges: $('#result-badges'),
    btnReview: $('#btn-review'),
    badgeList: $('#badge-list'),
    badgesEmpty: $('#badges-empty'),
    soloStats: $('#solo-stats'),
    versusStats: $('#versus-stats'),
    versusResult1: $('#versus-result-1'),
    versusResult2: $('#versus-result-2'),
    recordsList: $('#records-list'),
    recordsEmpty: $('#records-empty'),
    recordsPlays: $('#records-plays'),
    recordsAccuracy: $('#records-accuracy'),
    recordsCombo: $('#records-combo'),
    recordsDaily: $('#records-daily'),
    recordsVersus: $('#records-versus'),
    mistakesList: $('#mistakes-list'),
    mistakesEmpty: $('#mistakes-empty'),
    btnMistakesPractice: $('#btn-mistakes-practice'),
    opStats: $('#op-stats'),
    goalList: $('#goal-list'),
    btnWeakPractice: $('#btn-weak-practice'),
    reportWeakRow: $('#report-weak-row'),
    reportWeak: $('#report-weak'),
    versusName1: $('#versus-name-1'),
    versusName2: $('#versus-name-2'),
    reportRange: $('#report-range'),
    reportPlays: $('#report-plays'),
    reportCorrect: $('#report-correct'),
    reportWrong: $('#report-wrong'),
    reportAccuracy: $('#report-accuracy'),
    reportScore: $('#report-score'),
    reportStreak: $('#report-streak'),
    reportDays: $('#report-days'),
    reportEmpty: $('#report-empty'),
    gameScreen: $('[data-screen="game"]'),
    app: $('#main'),
    skip: $('.skip'),
    pauseOverlay: $('#pause-overlay'),
    btnResume: $('#btn-resume'),
    settingsForm: $('#settings-form'),
    updatesList: $('#updates-list'),
    sharedContent: $('#shared-content'),
    btnShare: $('#btn-share'),
  };

  let lastProblemId = 0;
  let lastCountdown = null;
  let announceTimer = 0;
  let playerNames = ['', ''];

  function screenElement(name) {
    return els.screens.find((element) => element.dataset.screen === name);
  }

  function formatScore(value) {
    return value.toLocaleString('ko-KR');
  }

  return {
    showScreen(name) {
      for (const element of els.screens) {
        const active = element.dataset.screen === name;
        element.hidden = !active;
        element.classList.remove('is-active');
        if (active) {
          void element.offsetWidth;
          element.classList.add('is-active');
        }
      }
      document.body.dataset.currentScreen = name;
    },

    focusStart(name) {
      const target = screenElement(name)?.querySelector('[data-focus]');
      if (target) target.focus({ preventScroll: true });
    },

    resetProblem() {
      lastProblemId = 0;
      lastCountdown = null;
      els.problemText.textContent = '준비…';
      els.problemText.classList.remove('is-column');
      els.problemCard.classList.remove('is-correct', 'is-wrong', 'is-entering');
    },

    setPlayerNames(names) {
      playerNames = [names?.[0] ?? '', names?.[1] ?? ''];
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

    renderHome({ best, stats, dailyBest = 0, streak = 0 }) {
      els.homeBest.textContent = best > 0 ? formatScore(best) : '—';
      const parts = [];
      if (stats.plays > 0) {
        parts.push(`${stats.plays}판 · 정답 ${stats.totalCorrect}개 · 최고 콤보 ×${stats.bestCombo}`);
      }
      if (streak > 0) parts.push(`🔥 ${streak}일 연속`);
      els.homeStats.textContent = parts.length ? parts.join(' · ') : '아직 기록이 없어요';
      els.dailyHint.hidden = dailyBest <= 0;
      els.dailyHint.textContent = dailyBest > 0 ? `오늘 도전 최고 ${formatScore(dailyBest)}점` : '';
    },

    renderGame(state) {
      els.hudLevel.textContent = String(state.level);
      els.hudLives.textContent = '❤'.repeat(state.lives) + '♡'.repeat(Math.max(0, 3 - state.lives));
      els.hudLives.setAttribute('aria-label', `라이프 ${state.lives}개`);
      els.hudCombo.textContent = `×${Math.max(1, state.combo)}`;
      els.hudScore.textContent = formatScore(state.score);

      if (state.status === 'countdown' || state.status === 'idle') {
        els.hudTime.textContent = '—';
        els.hudTimeUnit.textContent = '';
        els.timebarFill.style.transform = 'scaleX(1)';
      } else if (state.mode === 'practice' || state.mode === 'review') {
        els.hudTime.textContent = '∞';
        els.hudTimeUnit.textContent = '';
        els.timebarFill.style.transform = 'scaleX(0)';
      } else {
        els.hudTime.textContent = (Math.max(0, state.timeLeftMs) / 1000).toFixed(1);
        els.hudTimeUnit.textContent = '초';
        const ratio = Math.min(1, Math.max(0, state.timeLeftMs / state.timeLimitMs));
        els.timebarFill.style.transform = `scaleX(${ratio})`;
      }

      if (state.mode === 'versus' && state.players) {
        els.versusHud.hidden = false;
        const [p1, p2] = state.players;
        const name1 = playerNames[0] || 'P1';
        const name2 = playerNames[1] || 'P2';
        els.versusP1.textContent = `${name1} · ${formatScore(p1.score)}점 · ${'❤'.repeat(p1.lives)}`;
        els.versusP2.textContent = `${name2} · ${formatScore(p2.score)}점 · ${'❤'.repeat(p2.lives)}`;
        els.versusTurn.textContent = `${state.currentPlayer === 0 ? name1 : name2} 차례`;
      } else {
        els.versusHud.hidden = true;
      }

      if (state.problem && state.problem.id !== lastProblemId) {
        lastProblemId = state.problem.id;
        if (state.problem.layout === 'column') {
          const a = String(state.problem.a);
          const b = String(state.problem.b);
          const width = Math.max(a.length, b.length) + 1;
          els.problemText.textContent = [
            a.padStart(width),
            `${state.problem.op === '+' ? '+' : '−'}${b.padStart(width - 1)}`,
            '─'.repeat(width),
          ].join('\n');
          els.problemText.classList.add('is-column');
        } else {
          els.problemText.textContent = `${state.problem.a} ${state.problem.op} ${state.problem.b} = ?`;
          els.problemText.classList.remove('is-column');
        }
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

    setNumberMode(mode) {
      const symbol = { negative: '-', decimal: '.', fraction: '/' }[mode];
      for (const key of els.extraKeys) {
        key.hidden = mode === 'review' ? false : key.dataset.key !== symbol;
      }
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

    renderResult({ summary, isPersonalBest = false, best = 0, mode = 'arcade', canReview = false, newBadges = [] }) {
      const versus = mode === 'versus';
      if (versus) {
        els.resultTitle.textContent = summary.winner === null
          ? '무승부!'
          : `플레이어 ${summary.winner + 1} 승리!`;
      } else if (mode === 'practice') {
        els.resultTitle.textContent = '연습 결과';
      } else if (mode === 'review') {
        els.resultTitle.textContent = '복습 결과';
      } else if (mode === 'daily') {
        els.resultTitle.textContent = '오늘의 도전';
      } else {
        els.resultTitle.textContent = '게임 오버!';
      }

      els.resultScore.textContent = formatScore(summary.score);
      els.resultCombo.textContent = `×${summary.maxCombo}`;
      els.resultAccuracy.textContent = `${Math.round(summary.accuracy * 100)}%`;
      els.resultLevel.textContent = String(summary.level);

      els.soloStats.hidden = versus;
      els.versusStats.hidden = !versus;
      if (versus) {
        const [p1, p2] = summary.players;
        els.versusName1.textContent = playerNames[0] || '플레이어 1';
        els.versusName2.textContent = playerNames[1] || '플레이어 2';
        els.versusResult1.textContent = `${formatScore(p1.score)}점 · 정답 ${p1.correct} · 라이프 ${p1.lives}`;
        els.versusResult2.textContent = `${formatScore(p2.score)}점 · 정답 ${p2.correct} · 라이프 ${p2.lives}`;
      }

      const showBest = mode === 'arcade' || mode === 'daily';
      els.resultBestRow.hidden = !showBest;
      if (showBest) {
        els.resultBestLabel.textContent = mode === 'daily' ? '오늘 최고' : '최고 점수';
        els.resultBest.textContent = best > 0 ? formatScore(best) : '—';
      }

      els.resultBadge.hidden = !isPersonalBest;
      els.resultBadge.textContent = mode === 'daily' ? '오늘 최고 점수!' : '새 최고 점수!';
      els.btnShare.hidden = versus || mode === 'practice' || mode === 'review';
      els.btnReview.hidden = !canReview;

      els.resultBadges.hidden = newBadges.length === 0;
      els.resultBadges.replaceChildren();
      for (const badge of newBadges) {
        const chip = document.createElement('span');
        chip.className = 'badge-chip';
        chip.textContent = `${badge.emoji} ${badge.title}`;
        els.resultBadges.append(chip);
      }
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
        score.textContent = formatScore(entry.score);

        const meta = document.createElement('span');
        meta.className = 'record__meta';
        meta.textContent = `Lv.${entry.level} · ×${entry.maxCombo} · ${Math.round(entry.accuracy * 100)}% · ${entry.date}`;

        item.append(rank, score, meta);
        els.recordsList.append(item);
      });
    },

    renderRecordsSummary({ stats, dailyBest = 0, versus = { wins: [0, 0], plays: 0 } }) {
      const answered = stats.totalCorrect + stats.totalWrong;
      els.recordsPlays.textContent = `${stats.plays}판`;
      els.recordsAccuracy.textContent = `${answered ? Math.round((stats.totalCorrect / answered) * 100) : 0}%`;
      els.recordsCombo.textContent = `×${stats.bestCombo}`;
      els.recordsDaily.textContent = `${formatScore(dailyBest)}점`;
      els.recordsVersus.textContent = versus.plays > 0
        ? `${versus.plays}판 (${versus.wins[0]}:${versus.wins[1]})`
        : '0판';
    },

    renderMistakes(list, today = '') {
      els.mistakesList.replaceChildren();
      els.mistakesEmpty.hidden = list.length > 0;
      els.btnMistakesPractice.hidden = list.length === 0;

      const due = list.filter((item) => !item.dueDate || !today || item.dueDate <= today).length;
      els.btnMistakesPractice.textContent = due > 0
        ? `오늘 복습 ${due}개 풀기`
        : `전체 ${list.length}개 풀기`;

      const shown = list.slice(-6).reverse();
      for (const item of shown) {
        const row = document.createElement('li');
        row.className = 'mistake';

        const problem = document.createElement('span');
        problem.textContent = `${item.a} ${item.op} ${item.b} = ?`;

        const given = document.createElement('span');
        given.className = 'mistake__given';
        const parts = [item.given ? `내 답 ${item.given}` : '시간 초과'];
        if (item.dueDate) {
          parts.push(item.dueDate <= today ? '오늘 복습' : `${item.dueDate.slice(5).replace('-', '/')} 복습`);
        }
        given.textContent = parts.join(' · ');

        row.append(problem, given);
        els.mistakesList.append(row);
      }

      if (list.length > shown.length) {
        const more = document.createElement('li');
        more.className = 'mistake mistake--more';
        more.textContent = `외 ${list.length - shown.length}개`;
        els.mistakesList.append(more);
      }
    },

    renderOpStats(opStats, weakestOp = null) {
      els.opStats.replaceChildren();

      for (const op of ['+', '-', '×', '÷']) {
        const entry = opStats[op] ?? { correct: 0, wrong: 0 };
        const total = entry.correct + entry.wrong;
        const ratio = total ? entry.correct / total : 0;

        const item = document.createElement('li');
        item.className = 'op-stat';

        const label = document.createElement('span');
        label.className = 'op-stat__op';
        label.textContent = op;

        const track = document.createElement('span');
        track.className = 'op-stat__track';
        const fill = document.createElement('span');
        fill.className = 'op-stat__fill';
        fill.style.width = `${Math.round(ratio * 100)}%`;
        track.append(fill);

        const value = document.createElement('span');
        value.className = 'op-stat__value';
        value.textContent = total ? `${Math.round(ratio * 100)}% (${entry.correct}/${total})` : '기록 없음';

        item.append(label, track, value);
        els.opStats.append(item);
      }

      els.btnWeakPractice.hidden = !weakestOp;
      els.btnWeakPractice.dataset.op = weakestOp ?? '';
    },

    renderGoals(goals) {
      els.goalList.replaceChildren();

      for (const goal of goals) {
        const item = document.createElement('li');
        item.className = `goal${goal.achieved ? ' is-done' : ''}`;

        const title = document.createElement('p');
        title.className = 'goal__title';
        title.textContent = `${goal.achieved ? '✅' : '⬜'} ${goal.title}`;

        const desc = document.createElement('p');
        desc.className = 'goal__desc';
        desc.textContent = goal.description;

        item.append(title, desc);
        els.goalList.append(item);
      }
    },

    renderBadges(achievements, unlocked = {}) {
      els.badgeList.replaceChildren();
      let earned = 0;

      for (const achievement of achievements) {
        const owned = Boolean(unlocked[achievement.id]);
        if (owned) earned += 1;

        const item = document.createElement('li');
        item.className = `badge-item${owned ? '' : ' is-locked'}`;

        const emoji = document.createElement('span');
        emoji.className = 'badge-item__emoji';
        emoji.setAttribute('aria-hidden', 'true');
        emoji.textContent = owned ? achievement.emoji : '🔒';

        const body = document.createElement('span');
        const title = document.createElement('p');
        title.className = 'badge-item__title';
        title.textContent = achievement.title;
        const desc = document.createElement('p');
        desc.className = 'badge-item__desc';
        desc.textContent = owned ? achievement.description : '아직 잠겨 있어요';
        body.append(title, desc);

        item.append(emoji, body);
        els.badgeList.append(item);
      }

      els.badgesEmpty.hidden = earned > 0;
    },

    renderReport(report, streak = 0) {
      els.reportRange.textContent = `${formatKoreanDate(report.start)} ~ ${formatKoreanDate(report.end)}`;
      els.reportPlays.textContent = `${report.totals.plays}판`;
      els.reportCorrect.textContent = `${report.totals.correct}개`;
      els.reportWrong.textContent = `${report.totals.wrong}개`;
      els.reportAccuracy.textContent = `${Math.round(report.accuracy * 100)}%`;
      els.reportScore.textContent = formatScore(report.totals.score);
      els.reportStreak.textContent = streak > 0 ? `${streak}일` : '0일';

      if (report.weakest) {
        const names = { '+': '덧셈', '-': '뺄셈', '×': '곱셈', '÷': '나눗셈' };
        els.reportWeakRow.hidden = false;
        els.reportWeak.textContent = `${names[report.weakest.op] ?? report.weakest.op} · 오답 ${report.weakest.wrong}개`;
      } else {
        els.reportWeakRow.hidden = true;
      }
      els.reportEmpty.hidden = report.activeDays > 0;
      els.reportDays.replaceChildren();

      for (const day of report.days) {
        const item = document.createElement('li');
        item.className = 'report-day';
        if (day.plays === 0) item.classList.add('is-empty');

        const label = document.createElement('span');
        label.className = 'report-day__label';
        label.textContent = day.label;

        const track = document.createElement('span');
        track.className = 'report-day__track';
        const fill = document.createElement('span');
        fill.className = 'report-day__fill';
        const answered = day.correct + day.wrong;
        fill.style.width = `${answered ? Math.round((day.correct / answered) * 100) : 0}%`;
        track.append(fill);

        const value = document.createElement('span');
        value.className = 'report-day__value';
        value.textContent = day.plays > 0
          ? `정답 ${day.correct} · 오답 ${day.wrong} · ${formatScore(day.score)}점`
          : '기록 없음';

        item.append(label, track, value);
        els.reportDays.append(item);
      }
    },

    renderShared(result) {
      els.sharedContent.replaceChildren();
      const rows = [
        ['점수', formatScore(result.score)],
        ['최고 콤보', `×${result.maxCombo}`],
        ['정답률', `${result.accuracy}%`],
        ['도달 레벨', String(result.level)],
        ['날짜', result.date || '—'],
      ];

      for (const [label, value] of rows) {
        const row = document.createElement('div');
        row.className = 'stats__row';
        const term = document.createElement('dt');
        term.textContent = label;
        const detail = document.createElement('dd');
        detail.textContent = value;
        row.append(term, detail);
        els.sharedContent.append(row);
      }
    },

    fillSettings(settings) {
      const form = els.settingsForm;
      form.elements.sound.checked = settings.sound !== false;
      for (const input of form.querySelectorAll('input[name="ops"]')) {
        input.checked = settings.practiceOps.includes(input.value);
      }
      for (const input of form.querySelectorAll('input[name="numberMode"]')) {
        input.checked = input.value === settings.numberMode;
      }
      for (const input of form.querySelectorAll('input[name="difficulty"]')) {
        input.checked = input.value === settings.difficulty;
      }
      for (const input of form.querySelectorAll('input[name="theme"]')) {
        input.checked = input.value === settings.theme;
      }
      for (const input of form.querySelectorAll('input[name="soundTheme"]')) {
        input.checked = input.value === settings.soundTheme;
      }
      for (const input of form.querySelectorAll('input[name="textSize"]')) {
        input.checked = input.value === settings.textSize;
      }
      form.elements.player1.value = settings.playerNames?.[0] ?? '';
      form.elements.player2.value = settings.playerNames?.[1] ?? '';
    },

    readSettingsForm() {
      const form = els.settingsForm;
      const ops = [...form.querySelectorAll('input[name="ops"]:checked')].map((input) => input.value);
      return {
        sound: form.elements.sound.checked,
        practiceOps: ops.length ? ops : ['+', '-'],
        numberMode: form.querySelector('input[name="numberMode"]:checked')?.value ?? 'integer',
        difficulty: form.querySelector('input[name="difficulty"]:checked')?.value ?? 'auto',
        theme: form.querySelector('input[name="theme"]:checked')?.value ?? 'dark',
        soundTheme: form.querySelector('input[name="soundTheme"]:checked')?.value ?? 'classic',
        textSize: form.querySelector('input[name="textSize"]:checked')?.value ?? 'normal',
        playerNames: [form.elements.player1.value, form.elements.player2.value],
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
