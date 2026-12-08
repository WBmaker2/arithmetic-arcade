import { evaluateAnswer } from './answer.js';
import { createGenerator } from './generator.js';
import { accuracy, LEVEL_STEP, problemScore, timeLimitMs } from './scoring.js';

export const START_LIVES = 3;
export const COUNTDOWN_MS = 3000;
export const FEEDBACK_CORRECT_MS = 300;
export const FEEDBACK_WRONG_MS = 900;
export const DAILY_PROBLEMS = 10;
export const MAX_ANSWER_LENGTH = 8;

function createPlayer() {
  return { score: 0, lives: START_LIVES, combo: 0, maxCombo: 0, correct: 0, wrong: 0 };
}

function createState() {
  return {
    status: 'idle',
    score: 0,
    combo: 0,
    maxCombo: 0,
    level: 1,
    lives: START_LIVES,
    correct: 0,
    wrong: 0,
    solvedInLevel: 0,
    problem: null,
    lastResult: null,
    timeLimitMs: 0,
    deadline: 0,
    countdownEndsAt: 0,
    feedbackEndsAt: 0,
    pendingOver: false,
    resumeStatus: null,
    frozenProblemMs: 0,
    frozenCountdownMs: 0,
    frozenFeedbackMs: 0,
    players: null,
    currentPlayer: 0,
    mistakes: [],
    opStats: {},
    outcomes: [],
  };
}

export function createGame({
  rng = Math.random,
  now = () => performance.now(),
  onEvent = () => {},
} = {}) {
  let generator = createGenerator({ rng });
  let session = {
    mode: 'arcade',
    hardMode: false,
    ops: null,
    maxProblems: 0,
    numberMode: 'integer',
    timeScale: 1,
    queue: null,
    twoDigit: false,
  };
  let state = createState();

  const emit = (event) => onEvent(event);

  function beginProblem() {
    state.problem = session.queue && session.queue.length
      ? session.queue.shift()
      : generator.next(state.level, {
          ops: session.ops ?? undefined,
          numberMode: session.numberMode,
          twoDigit: session.twoDigit,
        });
    const untimed = session.mode === 'practice' || session.mode === 'review';
    state.timeLimitMs = untimed
      ? 0
      : Math.round(timeLimitMs(state.level, false) * session.timeScale);
    state.deadline = untimed ? Infinity : now() + state.timeLimitMs;
    state.status = 'playing';
    state.lastResult = null;
    emit({ type: 'problem', problem: state.problem, timeLimitMs: state.timeLimitMs });
  }

  function saveCurrentPlayer() {
    if (!state.players) return;
    state.players[state.currentPlayer] = {
      score: state.score,
      lives: state.lives,
      combo: state.combo,
      maxCombo: state.maxCombo,
      correct: state.correct,
      wrong: state.wrong,
    };
  }

  function loadPlayer(index) {
    const player = state.players[index];
    state.score = player.score;
    state.lives = player.lives;
    state.combo = player.combo;
    state.maxCombo = player.maxCombo;
    state.correct = player.correct;
    state.wrong = player.wrong;
  }

  function playersView() {
    if (!state.players) return null;
    return state.players.map((player, index) => (
      index === state.currentPlayer
        ? {
            ...player,
            score: state.score,
            lives: state.lives,
            combo: state.combo,
            maxCombo: state.maxCombo,
            correct: state.correct,
            wrong: state.wrong,
          }
        : { ...player }
    ));
  }

  function getSummary() {
    const summary = {
      score: state.score,
      maxCombo: state.maxCombo,
      correct: state.correct,
      wrong: state.wrong,
      accuracy: accuracy(state.correct, state.wrong),
      level: state.level,
      mode: session.mode,
      byOp: JSON.parse(JSON.stringify(state.opStats)),
    };

    if (session.mode === 'versus' && state.players) {
      const players = state.players;
      summary.winner = players[0].lives === 0 ? 1 : players[1].lives === 0 ? 0 : null;
      summary.players = players.map((player) => ({ ...player }));
      summary.score = players[0].score + players[1].score;
      summary.maxCombo = Math.max(players[0].maxCombo, players[1].maxCombo);
      summary.correct = players[0].correct + players[1].correct;
      summary.wrong = players[0].wrong + players[1].wrong;
      summary.accuracy = accuracy(summary.correct, summary.wrong);
    }

    return summary;
  }

  function finish() {
    if (session.mode === 'versus') saveCurrentPlayer();
    state.status = 'over';
    state.lastResult = null;
    emit({
      type: 'over',
      summary: getSummary(),
      mistakes: state.mistakes.map((item) => ({ ...item })),
      outcomes: state.outcomes.map((item) => ({ ...item })),
    });
  }

  function resolve(correct, reason, given = '') {
    const problem = state.problem;
    const timeLeftMs = Number.isFinite(state.deadline)
      ? Math.max(0, state.deadline - now())
      : 0;

    const bucket = state.opStats[problem.op] ?? { correct: 0, wrong: 0 };
    bucket[correct ? 'correct' : 'wrong'] += 1;
    state.opStats[problem.op] = bucket;
    state.outcomes.push({ id: problem.id, correct, accepted: true });

    if (correct) {
      state.correct += 1;
      state.combo += 1;
      state.maxCombo = Math.max(state.maxCombo, state.combo);
      const gained = problemScore({ level: state.level, combo: state.combo, timeLeftMs });
      state.score += gained;
      state.solvedInLevel += 1;
      state.lastResult = { correct: true, answer: problem.answerText ?? problem.answer, gained };
      state.status = 'feedback';
      state.feedbackEndsAt = now() + FEEDBACK_CORRECT_MS;
      emit({
        type: 'correct',
        problem,
        answer: problem.answerText ?? problem.answer,
        gained,
        combo: state.combo,
        timeLeftMs,
      });

      if (state.solvedInLevel >= LEVEL_STEP) {
        state.solvedInLevel = 0;
        state.level += 1;
        emit({ type: 'levelup', level: state.level });
      }
      return;
    }

    state.wrong += 1;
    state.combo = 0;
    state.mistakes.push({ ...problem, given });
    while (state.mistakes.length > 20) state.mistakes.shift();
    if (session.mode === 'arcade' || session.mode === 'versus') {
      state.lives = Math.max(0, state.lives - 1);
      state.pendingOver = state.lives === 0;
    }
    state.lastResult = { correct: false, answer: problem.answerText ?? problem.answer, gained: 0, reason };
    state.status = 'feedback';
    state.feedbackEndsAt = now() + FEEDBACK_WRONG_MS;
    emit({
      type: 'wrong',
      problem,
      answer: problem.answerText ?? problem.answer,
      reason,
      lives: state.lives,
    });
  }

  function start(options = {}) {
    const mode = ['practice', 'daily', 'versus', 'review'].includes(options.mode)
      ? options.mode
      : 'arcade';
    session = {
      mode,
      hardMode: options.hardMode === true,
      ops: Array.isArray(options.ops) && options.ops.length ? [...options.ops] : null,
      maxProblems: Number.isFinite(options.maxProblems)
        ? Math.max(0, Math.floor(options.maxProblems))
        : 0,
      numberMode: options.numberMode ?? 'integer',
      timeScale: Number.isFinite(options.timeScale)
        ? Math.max(0.1, options.timeScale)
        : options.hardMode === true
          ? 0.7
          : 1,
      queue: Array.isArray(options.problems)
        ? options.problems.map((item, index) => ({ ...item, id: index + 1 }))
        : null,
      twoDigit: options.twoDigit === true,
    };
    if (session.queue) session.maxProblems = session.queue.length;
    generator = createGenerator({ rng: options.rng ?? rng });
    state = createState();
    state.level = Number.isFinite(options.startLevel)
      ? Math.max(1, Math.floor(options.startLevel))
      : 1;
    if (mode === 'versus') {
      state.players = [createPlayer(), createPlayer()];
      state.currentPlayer = 0;
    }
    state.status = 'countdown';
    state.countdownEndsAt = now() + COUNTDOWN_MS;
  }

  function tick() {
    const time = now();

    if (state.status === 'countdown') {
      if (time >= state.countdownEndsAt) beginProblem();
      return;
    }

    if (state.status === 'feedback') {
      if (time >= state.feedbackEndsAt) {
        if (state.pendingOver) {
          finish();
          return;
        }
        if (session.maxProblems > 0 && state.correct + state.wrong >= session.maxProblems) {
          finish();
          return;
        }
        if (session.mode === 'versus') {
          saveCurrentPlayer();
          state.currentPlayer = 1 - state.currentPlayer;
          loadPlayer(state.currentPlayer);
        }
        beginProblem();
      }
      return;
    }

    if (state.status === 'playing' && Number.isFinite(state.deadline) && time >= state.deadline) {
      resolve(false, 'timeout');
    }
  }

  function submit(raw) {
    if (state.status !== 'playing') return { accepted: false, correct: false };
    const text = String(raw ?? '').trim();
    if (!text || text.length > MAX_ANSWER_LENGTH) return { accepted: false, correct: false };
    const verdict = evaluateAnswer(state.problem, text);
    if (verdict === 'invalid') return { accepted: false, correct: false };
    const correct = verdict === 'correct';
    resolve(correct, correct ? 'correct' : 'wrong', text);
    return { accepted: true, correct };
  }

  function pause() {
    if (!['countdown', 'playing', 'feedback'].includes(state.status)) return false;
    const time = now();
    state.resumeStatus = state.status;
    state.frozenProblemMs = Math.max(0, state.deadline - time);
    state.frozenCountdownMs = Math.max(0, state.countdownEndsAt - time);
    state.frozenFeedbackMs = Math.max(0, state.feedbackEndsAt - time);
    state.status = 'paused';
    emit({ type: 'pause' });
    return true;
  }

  function resume() {
    if (state.status !== 'paused') return false;
    const time = now();
    state.deadline = time + state.frozenProblemMs;
    state.countdownEndsAt = time + state.frozenCountdownMs;
    state.feedbackEndsAt = time + state.frozenFeedbackMs;
    state.status = state.resumeStatus;
    state.resumeStatus = null;
    emit({ type: 'resume' });
    return true;
  }

  function end() {
    if (state.status === 'idle' || state.status === 'over') return false;
    finish();
    return true;
  }

  function abandon() {
    state = createState();
  }

  function getState() {
    const time = now();
    let timeLeftMs = 0;
    let countdownMsLeft = 0;

    if (state.status === 'playing' || state.status === 'feedback') {
      timeLeftMs = Number.isFinite(state.deadline) ? Math.max(0, state.deadline - time) : Infinity;
    }
    if (state.status === 'paused') timeLeftMs = state.frozenProblemMs;
    if (state.status === 'countdown') countdownMsLeft = Math.max(0, state.countdownEndsAt - time);
    if (state.status === 'paused' && state.resumeStatus === 'countdown') {
      countdownMsLeft = state.frozenCountdownMs;
    }

    return {
      status: state.status,
      mode: session.mode,
      numberMode: session.numberMode,
      score: state.score,
      combo: state.combo,
      maxCombo: state.maxCombo,
      level: state.level,
      lives: state.lives,
      correct: state.correct,
      wrong: state.wrong,
      problem: state.problem,
      lastResult: state.lastResult,
      timeLimitMs: state.timeLimitMs,
      timeLeftMs,
      countdownMsLeft,
      players: playersView(),
      currentPlayer: state.currentPlayer,
      maxProblems: session.maxProblems,
      mistakes: state.mistakes.map((item) => ({ ...item })),
    };
  }

  return { start, tick, submit, pause, resume, end, abandon, getState };
}
