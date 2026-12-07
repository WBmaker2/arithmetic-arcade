import { createGenerator } from './generator.js';
import { accuracy, LEVEL_STEP, problemScore, timeLimitMs } from './scoring.js';

export const START_LIVES = 3;
export const COUNTDOWN_MS = 3000;
export const FEEDBACK_CORRECT_MS = 300;
export const FEEDBACK_WRONG_MS = 900;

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
  };
}

export function createGame({
  rng = Math.random,
  now = () => performance.now(),
  onEvent = () => {},
} = {}) {
  const generator = createGenerator({ rng });
  let session = { mode: 'arcade', hardMode: false, ops: null };
  let state = createState();

  const emit = (event) => onEvent(event);

  function beginProblem() {
    state.problem = generator.next(state.level, { ops: session.ops ?? undefined });
    state.timeLimitMs = session.mode === 'practice' ? 0 : timeLimitMs(state.level, session.hardMode);
    state.deadline = session.mode === 'practice' ? Infinity : now() + state.timeLimitMs;
    state.status = 'playing';
    state.lastResult = null;
    emit({ type: 'problem', problem: state.problem, timeLimitMs: state.timeLimitMs });
  }

  function getSummary() {
    return {
      score: state.score,
      maxCombo: state.maxCombo,
      correct: state.correct,
      wrong: state.wrong,
      accuracy: accuracy(state.correct, state.wrong),
      level: state.level,
    };
  }

  function finish() {
    state.status = 'over';
    state.lastResult = null;
    emit({ type: 'over', summary: getSummary() });
  }

  function resolve(correct, reason) {
    const problem = state.problem;
    const timeLeftMs = Number.isFinite(state.deadline)
      ? Math.max(0, state.deadline - now())
      : 0;

    if (correct) {
      state.correct += 1;
      state.combo += 1;
      state.maxCombo = Math.max(state.maxCombo, state.combo);
      const gained = problemScore({ level: state.level, combo: state.combo, timeLeftMs });
      state.score += gained;
      state.solvedInLevel += 1;
      state.lastResult = { correct: true, answer: problem.answer, gained };
      state.status = 'feedback';
      state.feedbackEndsAt = now() + FEEDBACK_CORRECT_MS;
      emit({
        type: 'correct',
        problem,
        answer: problem.answer,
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
    if (session.mode !== 'practice') {
      state.lives = Math.max(0, state.lives - 1);
      state.pendingOver = state.lives === 0;
    }
    state.lastResult = { correct: false, answer: problem.answer, gained: 0, reason };
    state.status = 'feedback';
    state.feedbackEndsAt = now() + FEEDBACK_WRONG_MS;
    emit({ type: 'wrong', problem, answer: problem.answer, reason, lives: state.lives });
  }

  function start(options = {}) {
    session = {
      mode: options.mode === 'practice' ? 'practice' : 'arcade',
      hardMode: options.hardMode === true,
      ops: Array.isArray(options.ops) && options.ops.length ? [...options.ops] : null,
    };
    generator.reset();
    state = createState();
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
        if (state.pendingOver) finish();
        else beginProblem();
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
    if (!/^\d{1,4}$/.test(text)) return { accepted: false, correct: false };
    const correct = Number(text) === state.problem.answer;
    resolve(correct, correct ? 'correct' : 'wrong');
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
    };
  }

  return { start, tick, submit, pause, resume, end, abandon, getState };
}
