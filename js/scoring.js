export const BASE_POINTS = 10;
export const LEVEL_STEP = 10;
export const MIN_TIME_MS = 3000;

export function levelMultiplier(level) {
  return 1 + (Math.max(1, level) - 1) * 0.25;
}

export function comboMultiplier(combo) {
  return Math.min(1 + Math.max(0, combo) * 0.1, 2);
}

export function timeLimitMs(level, hardMode = false) {
  const seconds = Math.max(MIN_TIME_MS / 1000, 10 - Math.max(1, level) * 0.5);
  return Math.round((hardMode ? seconds * 0.7 : seconds) * 1000);
}

export function problemScore({ level, combo, timeLeftMs }) {
  const base = BASE_POINTS * levelMultiplier(level) * comboMultiplier(combo);
  const bonus = Math.floor(Math.max(0, timeLeftMs) / 1000);
  return Math.round(base) + bonus;
}

export function accuracy(correct, wrong) {
  const total = correct + wrong;
  if (total <= 0) return 0;
  return correct / total;
}
