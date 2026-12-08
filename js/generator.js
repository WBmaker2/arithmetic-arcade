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
const DENOMINATORS = [2, 3, 4, 5, 6, 8, 10];

export function createSeededRng(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seedFromString(text) {
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function randInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

export function difficultyFor(level) {
  const index = Math.min(Math.max(1, Math.floor(level)) - 1, DIFFICULTY_TABLE.length - 1);
  return DIFFICULTY_TABLE[index];
}

function gcd(x, y) {
  let a = Math.abs(x);
  let b = Math.abs(y);
  while (b) {
    [a, b] = [b, a % b];
  }
  return a || 1;
}

export function isTrivial(problem) {
  const { op, a, b } = problem;
  if (problem.kind === 'fraction') {
    return problem.numerator === 0 || (op === '-' && a === b);
  }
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

  function finish(problem, level) {
    problem.id = nextId;
    nextId += 1;
    problem.level = level;
    problem.createdAt = now();
    history.push(signature(problem));
    while (history.length > HISTORY_SIZE) history.shift();
    return problem;
  }

  function buildInteger(op, min, max, allowNegative) {
    let a;
    let b;
    let answer;

    if (op === '+') {
      a = randInt(rng, min, max);
      b = randInt(rng, min, max);
      answer = a + b;
    } else if (op === '-') {
      a = randInt(rng, min, max);
      b = allowNegative ? randInt(rng, min, max) : randInt(rng, min, a);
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

    return { a, b, op, answer, kind: 'integer' };
  }

  function buildDecimal(op, min, max) {
    const low = Math.max(0, min) * 10;
    const high = Math.max(1, max) * 10;
    const first = randInt(rng, low, high);
    const second = randInt(rng, low, high);
    const [highTenths, lowTenths] = op === '-' ? [Math.max(first, second), Math.min(first, second)] : [first, second];
    const tenths = op === '-' ? highTenths - lowTenths : highTenths + lowTenths;

    return {
      a: highTenths / 10,
      b: lowTenths / 10,
      op,
      answer: tenths / 10,
      kind: 'decimal',
    };
  }

  function randomFraction() {
    const denominator = DENOMINATORS[randInt(rng, 0, DENOMINATORS.length - 1)];
    return { n: randInt(rng, 1, denominator - 1), d: denominator };
  }

  function buildFraction(op) {
    let first = randomFraction();
    let second = randomFraction();

    if (op === '-' && first.n / first.d < second.n / second.d) {
      [first, second] = [second, first];
    }

    let numerator;
    let denominator;
    if (op === '+') {
      numerator = first.n * second.d + second.n * first.d;
      denominator = first.d * second.d;
    } else if (op === '-') {
      numerator = first.n * second.d - second.n * first.d;
      denominator = first.d * second.d;
    } else if (op === '×') {
      numerator = first.n * second.n;
      denominator = first.d * second.d;
    } else {
      numerator = first.n * second.d;
      denominator = first.d * second.n;
    }

    if (denominator < 0) {
      numerator = -numerator;
      denominator = -denominator;
    }
    const divisor = gcd(numerator, denominator);

    return {
      a: `${first.n}/${first.d}`,
      b: `${second.n}/${second.d}`,
      op,
      answer: numerator / denominator,
      numerator: numerator / divisor,
      denominator: denominator / divisor,
      kind: 'fraction',
    };
  }

  function buildColumn(op) {
    for (let attempt = 0; attempt < 60; attempt += 1) {
      const first = randInt(rng, 10, 99);
      const second = randInt(rng, 10, 99);
      if (op === '+' && (first % 10) + (second % 10) < 10) continue;
      if (op === '-' && (first < second || first % 10 >= second % 10)) continue;
      return {
        a: first,
        b: second,
        op,
        answer: op === '+' ? first + second : first - second,
        kind: 'integer',
        layout: 'column',
      };
    }

    let first = randInt(rng, 10, 99);
    let second = randInt(rng, 10, 99);
    if (op === '-' && first < second) [first, second] = [second, first];
    return {
      a: first,
      b: second,
      op,
      answer: op === '+' ? first + second : first - second,
      kind: 'integer',
      layout: 'column',
    };
  }

  function build(op, level, min, max, numberMode, twoDigit) {
    if (twoDigit && (op === '+' || op === '-')) return buildColumn(op);
    if (numberMode === 'fraction') return buildFraction(op);
    if (numberMode === 'decimal') return buildDecimal(op, min, max);
    return buildInteger(op, min, max, numberMode === 'negative');
  }

  function next(level, { ops, avoidTrivial = true, numberMode = 'integer', twoDigit = false } = {}) {
    const row = difficultyFor(level);
    const allowed = Array.isArray(ops) && ops.length
      ? row.ops.filter((op) => ops.includes(op))
      : row.ops;
    let pool = allowed.length ? allowed : row.ops;
    if (!allowed.length && Array.isArray(ops) && ops.length) pool = ops;

    if (numberMode === 'decimal') {
      const exact = pool.filter((op) => op === '+' || op === '-');
      if (exact.length) pool = exact;
    }

    let problem = null;
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
      const op = pool[randInt(rng, 0, pool.length - 1)];
      const candidate = build(op, level, row.min, row.max, numberMode, twoDigit);
      if (avoidTrivial && isTrivial(candidate)) continue;
      if (history.includes(signature(candidate))) continue;
      problem = candidate;
      break;
    }

    if (!problem) {
      const op = pool[randInt(rng, 0, pool.length - 1)];
      problem = build(op, level, row.min, row.max, numberMode, twoDigit);
    }

    return finish(problem, level);
  }

  return { next, reset };
}
