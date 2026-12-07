// 사용자가 입력한 답을 채점한다. 잘못된 형식은 'invalid'로 돌려 라이프를 잃지 않게 한다.

function parseFraction(text) {
  const match = /^(\d{1,4})\/(\d{1,4})$/.exec(text);
  if (!match) return null;
  const denominator = Number(match[2]);
  if (!denominator) return null;
  return { numerator: Number(match[1]), denominator };
}

const DECIMAL_SHAPE = /^-?\d{1,4}(\.\d{1,4})?$/;
const INTEGER_SHAPE = /^-?\d{1,4}$/;

export function evaluateAnswer(problem, raw) {
  const text = String(raw ?? '').trim();
  if (!text) return 'invalid';

  if (problem.kind === 'fraction') {
    const exact = parseFraction(text);
    if (exact) {
      return exact.numerator * problem.denominator === problem.numerator * exact.denominator
        ? 'correct'
        : 'wrong';
    }
    if (DECIMAL_SHAPE.test(text)) {
      return Math.abs(Number(text) - problem.answer) < 1e-9 ? 'correct' : 'wrong';
    }
    return 'invalid';
  }

  if (problem.kind === 'decimal') {
    if (!DECIMAL_SHAPE.test(text)) return 'invalid';
    return Math.abs(Number(text) - problem.answer) < 1e-9 ? 'correct' : 'wrong';
  }

  if (!INTEGER_SHAPE.test(text)) return 'invalid';
  return Number(text) === problem.answer ? 'correct' : 'wrong';
}
