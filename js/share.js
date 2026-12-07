// 결과 요약을 URL 해시로 주고받는다. 개인정보 없이 점수만 담는다.

export function encodeSharedResult(summary, date) {
  const payload = JSON.stringify({
    s: Math.max(0, Math.round(summary.score)),
    c: Math.max(0, Math.round(summary.maxCombo)),
    a: Math.round(summary.accuracy * 100),
    l: Math.max(1, Math.round(summary.level)),
    d: date,
  });
  return btoa(payload).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeSharedResult(code) {
  if (typeof code !== 'string' || !/^[A-Za-z0-9_-]+$/.test(code)) return null;
  try {
    const base64 = code.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const data = JSON.parse(atob(padded));
    if (!data || typeof data !== 'object') return null;

    const score = Number(data.s);
    const maxCombo = Number(data.c);
    const accuracy = Number(data.a);
    const level = Number(data.l);
    if (![score, maxCombo, accuracy, level].every(Number.isFinite)) return null;

    return {
      score: Math.max(0, Math.round(score)),
      maxCombo: Math.max(0, Math.round(maxCombo)),
      accuracy: Math.min(100, Math.max(0, Math.round(accuracy))),
      level: Math.max(1, Math.round(level)),
      date: /^\d{4}-\d{2}-\d{2}$/.test(data.d) ? data.d : '',
    };
  } catch {
    return null;
  }
}
