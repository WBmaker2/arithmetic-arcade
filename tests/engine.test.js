import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COUNTDOWN_MS,
  createGame,
  FEEDBACK_CORRECT_MS,
  FEEDBACK_WRONG_MS,
  START_LIVES,
} from '../js/engine.js';
import { createSeededRng } from '../js/generator.js';
import { timeLimitMs } from '../js/scoring.js';

function setup(seed = 11) {
  let clock = 1000;
  const events = [];
  const game = createGame({
    rng: createSeededRng(seed),
    now: () => clock,
    onEvent: (event) => events.push(event),
  });
  return {
    game,
    events,
    advance(ms) {
      clock += ms;
      game.tick();
    },
  };
}

function startGame(harness) {
  harness.game.start({});
  harness.advance(COUNTDOWN_MS);
  return harness.game.getState();
}

test('카운트다운이 끝나면 첫 문제가 나온다', () => {
  const h = setup();
  h.game.start({});
  assert.equal(h.game.getState().status, 'countdown');

  h.advance(COUNTDOWN_MS - 1);
  assert.equal(h.game.getState().status, 'countdown');

  h.advance(1);
  const state = h.game.getState();
  assert.equal(state.status, 'playing');
  assert.ok(state.problem);
  assert.equal(state.timeLimitMs, timeLimitMs(1));
  assert.equal(state.timeLeftMs, timeLimitMs(1));
});

test('정답을 제출하면 점수와 콤보가 오르고 300ms 뒤 다음 문제로 넘어간다', () => {
  const h = setup();
  const state = startGame(h);
  const problemsBefore = h.events.filter((event) => event.type === 'problem').length;

  assert.deepEqual(h.game.submit(String(state.problem.answer)), { accepted: true, correct: true });

  const after = h.game.getState();
  assert.equal(after.status, 'feedback');
  assert.equal(after.correct, 1);
  assert.equal(after.combo, 1);
  assert.equal(after.score, 20);

  h.advance(FEEDBACK_CORRECT_MS - 1);
  assert.equal(h.game.getState().status, 'feedback');

  h.advance(1);
  const next = h.game.getState();
  assert.equal(next.status, 'playing');
  assert.notEqual(next.problem.id, state.problem.id);
  assert.equal(h.events.filter((event) => event.type === 'problem').length, problemsBefore + 1);
});

test('오답이면 라이프가 줄고 콤보가 0이 된다', () => {
  const h = setup();
  const state = startGame(h);
  h.game.submit(String(state.problem.answer + 1));

  const after = h.game.getState();
  assert.equal(after.wrong, 1);
  assert.equal(after.lives, START_LIVES - 1);
  assert.equal(after.combo, 0);
  assert.equal(after.status, 'feedback');
  assert.ok(h.events.some((event) => event.type === 'wrong' && event.reason === 'wrong'));
});

test('제한 시간이 지나면 시간 초과로 라이프가 줄어든다', () => {
  const h = setup();
  const state = startGame(h);
  h.advance(timeLimitMs(1));

  const after = h.game.getState();
  assert.equal(after.status, 'feedback');
  assert.equal(after.lives, START_LIVES - 1);
  assert.equal(after.combo, 0);
  assert.ok(
    h.events.some(
      (event) =>
        event.type === 'wrong' &&
        event.reason === 'timeout' &&
        event.answer === state.problem.answer,
    ),
  );
});

test('라이프 3개를 모두 잃으면 결과가 나온다', () => {
  const h = setup();
  startGame(h);

  for (let i = 0; i < START_LIVES; i += 1) {
    h.advance(timeLimitMs(h.game.getState().level));
    h.advance(FEEDBACK_WRONG_MS);
  }

  const state = h.game.getState();
  assert.equal(state.status, 'over');
  assert.equal(state.lives, 0);

  const over = h.events.find((event) => event.type === 'over');
  assert.ok(over);
  assert.equal(over.summary.score, 0);
  assert.equal(over.summary.accuracy, 0);
});

test('10문제를 맞히면 레벨이 오르고 제한 시간이 줄어든다', () => {
  const h = setup();
  startGame(h);

  for (let i = 0; i < 10; i += 1) {
    const state = h.game.getState();
    h.game.submit(String(state.problem.answer));
    h.advance(FEEDBACK_CORRECT_MS);
  }

  const after = h.game.getState();
  assert.equal(after.level, 2);
  assert.equal(after.score, 245);
  assert.equal(after.timeLimitMs, 9000);
  assert.ok(h.events.some((event) => event.type === 'levelup' && event.level === 2));
});

test('일시정지 중에는 시간이 흐르지 않는다', () => {
  const h = setup();
  startGame(h);

  h.advance(2000);
  assert.equal(h.game.getState().timeLeftMs, timeLimitMs(1) - 2000);
  assert.equal(h.game.pause(), true);
  assert.equal(h.game.getState().status, 'paused');

  h.advance(10000);
  assert.equal(h.game.getState().timeLeftMs, timeLimitMs(1) - 2000);
  assert.equal(h.game.submit('1').accepted, false);

  assert.equal(h.game.resume(), true);
  assert.equal(h.game.getState().status, 'playing');
  assert.equal(h.game.getState().timeLeftMs, timeLimitMs(1) - 2000);

  h.advance(1);
  assert.equal(h.game.getState().timeLeftMs, timeLimitMs(1) - 2001);
});

test('빈 입력, 문자, 소수, 다섯 자리는 제출되지 않는다', () => {
  const h = setup();
  startGame(h);

  assert.equal(h.game.submit('').accepted, false);
  assert.equal(h.game.submit('abc').accepted, false);
  assert.equal(h.game.submit('1.5').accepted, false);
  assert.equal(h.game.submit('12345').accepted, false);
  assert.equal(h.game.getState().status, 'playing');
});

test('연습 모드는 제한 시간이 없고 라이프가 줄지 않는다', () => {
  const h = setup();
  h.game.start({ mode: 'practice' });
  h.advance(COUNTDOWN_MS);

  const state = h.game.getState();
  assert.equal(state.mode, 'practice');
  assert.equal(state.timeLimitMs, 0);

  h.advance(120000);
  assert.equal(h.game.getState().status, 'playing');

  h.game.submit(String(state.problem.answer + 1));
  const after = h.game.getState();
  assert.equal(after.lives, START_LIVES);
  assert.equal(after.wrong, 1);
});

test('연습 모드 정답 점수는 무한대가 되지 않는다', () => {
  const h = setup();
  h.game.start({ mode: 'practice' });
  h.advance(COUNTDOWN_MS);

  const state = h.game.getState();
  h.game.submit(String(state.problem.answer));

  const after = h.game.getState();
  assert.ok(Number.isFinite(after.score));
  assert.equal(after.score, 11);
});

test('연습 모드는 end()로 결과를 낸다', () => {
  const h = setup();
  h.game.start({ mode: 'practice' });
  h.advance(COUNTDOWN_MS);

  assert.equal(h.game.end(), true);
  assert.equal(h.game.getState().status, 'over');
  assert.ok(h.events.some((event) => event.type === 'over'));
});

test('일일 도전은 정해진 문제 수를 모두 풀면 끝난다', () => {
  const h = setup();
  h.game.start({ mode: 'daily', maxProblems: 3 });
  h.advance(COUNTDOWN_MS);

  for (let i = 0; i < 3; i += 1) {
    const state = h.game.getState();
    h.game.submit(String(state.problem.answer));
    h.advance(FEEDBACK_CORRECT_MS);
  }

  const state = h.game.getState();
  assert.equal(state.status, 'over');
  const over = h.events.filter((event) => event.type === 'over').at(-1);
  assert.equal(over.summary.mode, 'daily');
  assert.equal(over.summary.correct, 3);
});

test('일일 도전은 오답이어도 라이프가 줄지 않는다', () => {
  const h = setup();
  h.game.start({ mode: 'daily', maxProblems: 10 });
  h.advance(COUNTDOWN_MS);

  const state = h.game.getState();
  h.game.submit(String(state.problem.answer + 1));
  assert.equal(h.game.getState().lives, START_LIVES);
});

test('일일 도전은 같은 시드면 같은 문제 순서다', () => {
  function sequence() {
    const h = setup(99);
    h.game.start({ mode: 'daily', maxProblems: 3, rng: createSeededRng(1234) });
    h.advance(COUNTDOWN_MS);
    const list = [];
    for (let i = 0; i < 3; i += 1) {
      const state = h.game.getState();
      list.push(`${state.problem.a}${state.problem.op}${state.problem.b}`);
      h.game.submit(String(state.problem.answer));
      h.advance(FEEDBACK_CORRECT_MS);
    }
    return list;
  }

  assert.deepEqual(sequence(), sequence());
});

test('2인 대전은 문제마다 차례가 바뀐다', () => {
  const h = setup();
  h.game.start({ mode: 'versus' });
  h.advance(COUNTDOWN_MS);

  assert.equal(h.game.getState().currentPlayer, 0);
  const first = h.game.getState();
  h.game.submit(String(first.problem.answer));
  h.advance(FEEDBACK_CORRECT_MS);

  const second = h.game.getState();
  assert.equal(second.currentPlayer, 1);
  assert.equal(second.players[0].score, 20);
  assert.equal(second.score, 0);

  h.game.submit(String(second.problem.answer));
  h.advance(FEEDBACK_CORRECT_MS);

  const third = h.game.getState();
  assert.equal(third.currentPlayer, 0);
  assert.equal(third.players[1].score, 20);
  assert.equal(third.score, 20);
});

test('2인 대전은 한 플레이어의 라이프가 0이 되면 끝난다', () => {
  const h = setup();
  h.game.start({ mode: 'versus' });
  h.advance(COUNTDOWN_MS);

  for (let i = 0; i < 6; i += 1) {
    const state = h.game.getState();
    if (state.status !== 'playing') break;
    if (state.currentPlayer === 0) h.game.submit('9999');
    else h.game.submit(String(state.problem.answer));
    h.advance(FEEDBACK_WRONG_MS);
  }

  assert.equal(h.game.getState().status, 'over');
  const over = h.events.filter((event) => event.type === 'over').at(-1);
  assert.equal(over.summary.winner, 1);
  assert.equal(over.summary.players[0].lives, 0);
  assert.equal(over.summary.players[1].lives, START_LIVES);
});

test('분수 모드 문제는 분수 문자열로 제출한다', () => {
  const h = setup();
  h.game.start({ numberMode: 'fraction' });
  h.advance(COUNTDOWN_MS);

  const state = h.game.getState();
  assert.equal(state.problem.kind, 'fraction');
  const answer = `${state.problem.numerator}/${state.problem.denominator}`;
  assert.equal(h.game.submit(answer).correct, true);
  assert.equal(h.game.getState().correct, 1);
});

test('잘못된 형식은 제출되지 않아 라이프를 잃지 않는다', () => {
  const h = setup();
  h.game.start({ numberMode: 'fraction' });
  h.advance(COUNTDOWN_MS);

  assert.equal(h.game.submit('1/').accepted, false);
  assert.equal(h.game.submit('abc').accepted, false);
  assert.equal(h.game.getState().lives, START_LIVES);
  assert.equal(h.game.getState().status, 'playing');
});

function sampleProblem(overrides = {}) {
  return {
    id: 900,
    a: 2,
    b: 3,
    op: '+',
    answer: 5,
    kind: 'integer',
    level: 1,
    createdAt: 0,
    ...overrides,
  };
}

test('시작 레벨과 시간 배율을 지정할 수 있다', () => {
  const h = setup();
  h.game.start({ startLevel: 5, timeScale: 1.4 });
  h.advance(COUNTDOWN_MS);

  const state = h.game.getState();
  assert.equal(state.level, 5);
  assert.equal(state.problem.level, 5);
  assert.equal(state.timeLimitMs, Math.round(timeLimitMs(5) * 1.4));
});

test('복습 모드는 받은 문제만 순서대로 내고 끝난다', () => {
  const h = setup();
  const problems = [
    sampleProblem({ id: 801 }),
    sampleProblem({ id: 802, a: 4, b: 1, answer: 3 }),
  ];
  h.game.start({ mode: 'review', problems });
  h.advance(COUNTDOWN_MS);

  assert.equal(h.game.getState().timeLimitMs, 0);
  assert.equal(h.game.getState().problem.answer, 5);

  h.game.submit('5');
  h.advance(FEEDBACK_CORRECT_MS);
  assert.equal(h.game.getState().problem.answer, 3);

  h.game.submit('3');
  h.advance(FEEDBACK_CORRECT_MS);
  assert.equal(h.game.getState().status, 'over');
  const over = h.events.filter((event) => event.type === 'over').at(-1);
  assert.equal(over.summary.mode, 'review');
});

test('틀린 문제는 입력한 답과 함께 결과 이벤트로 돌려준다', () => {
  const h = setup();
  h.game.start({ mode: 'daily', maxProblems: 1 });
  h.advance(COUNTDOWN_MS);

  const state = h.game.getState();
  h.game.submit(String(state.problem.answer + 1));
  h.advance(FEEDBACK_WRONG_MS);

  const over = h.events.filter((event) => event.type === 'over').at(-1);
  assert.equal(over.mistakes.length, 1);
  assert.equal(over.mistakes[0].id, state.problem.id);
  assert.equal(over.mistakes[0].given, String(state.problem.answer + 1));
  assert.equal(h.game.getState().mistakes.length, 1);
});

test('연산별 정답·오답과 문제 결과를 요약에 담는다', () => {
  const h = setup();
  h.game.start({ mode: 'daily', maxProblems: 2 });
  h.advance(COUNTDOWN_MS);

  const first = h.game.getState().problem;
  h.game.submit(String(first.answer));
  h.advance(FEEDBACK_CORRECT_MS);

  const second = h.game.getState().problem;
  h.game.submit(String(second.answer + 1));
  h.advance(FEEDBACK_WRONG_MS);

  const over = h.events.filter((event) => event.type === 'over').at(-1);
  assert.deepEqual(over.summary.byOp['+'], { correct: 1, wrong: 1 });
  assert.deepEqual(over.outcomes, [
    { id: 1, correct: true, accepted: true },
    { id: 2, correct: false, accepted: true },
  ]);
});
