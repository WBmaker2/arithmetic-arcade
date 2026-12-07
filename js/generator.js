export const DIFFICULTY_TABLE = [
  { ops: ['+'], max: 9, min: 0 },
  { ops: ['+', '-'], max: 9, min: 0 },
  { ops: ['+', '-'], max: 19, min: 0 },
  { ops: ['+', '-', '×'], max: 9, min: 1 },
  { ops: ['+', '-', '×', '÷'], max: 9, min: 1 },
  { ops: ['+', '-', '×', '÷'], max: 19, min: 1 },
];

const HISTORY_SIZE = 5;
const MAX_ATTEMPTS = 40;

export function createSeededRng(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

export function difficultyFor(level) {
  const index = Math.min(Math.max(1, Math.floor(level)) - 1, DIFFICULTY_TABLE.length - 1);
  return DIFFICULTY_TABLE[index];
}

export function isTrivial(problem) {
  const { op, a, b } = problem;
  if (op === '+') return a === 0 || b === 0;
  if (op === '-') return b === 0 || a === b;
  if (op === '×') return a <= 1 || b <= 1;
  return b === 1 || a === b || a === 0;
}

function signature(problem) {
  return `${problem.a}${problem.op}${problem.b}`;
}

export function createGenerator({ rng = Math.random, now = Date.now } = {}) {
  let nextId = 1;
  const history = [];

  function reset() {
    nextId = 1;
    history.length = 0;
  }

  function build(op, level, min, max) {
    let a;
    let b;
    let answer;

    if (op === '+') {
      a = randInt(rng, min, max);
      b = randInt(rng, min, max);
      answer = a + b;
    } else if (op === '-') {
      a = randInt(rng, min, max);
      b = randInt(rng, min, a);
      answer = a - b;
    } else if (op === '×') {
      a = randInt(rng, min, max);
      b = randInt(rng, min, max);
      answer = a * b;
    } else {
      const low = Math.max(min, 1);
      b = randInt(rng, low, max);
      answer = randInt(rng, low, max);
      a = b * answer;
    }

    return { a, b, op, answer, level, createdAt: now() };
  }

  function next(level, { ops, avoidTrivial = true } = {}) {
    const row = difficultyFor(level);
    const allowed = Array.isArray(ops) && ops.length
      ? row.ops.filter((op) => ops.includes(op))
      : row.ops;
    const pool = allowed.length ? allowed : row.ops;

    let problem = null;
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
      const op = pool[randInt(rng, 0, pool.length - 1)];
      const candidate = build(op, level, row.min, row.max);
      if (avoidTrivial && isTrivial(candidate)) continue;
      if (history.includes(signature(candidate))) continue;
      problem = candidate;
      break;
    }

    if (!problem) {
      const op = pool[randInt(rng, 0, pool.length - 1)];
      problem = build(op, level, row.min, row.max);
    }

    problem.id = nextId;
    nextId += 1;
    history.push(signature(problem));
    while (history.length > HISTORY_SIZE) history.shift();
    return problem;
  }

  return { next, reset };
}
