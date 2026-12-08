// 플랫폼 판별 (iOS 설치 안내용). 순수 함수라 테스트할 수 있다.

export function isIosDevice(userAgent = '', maxTouchPoints = 0) {
  return /iPad|iPhone|iPod/.test(userAgent)
    || (maxTouchPoints > 1 && /Macintosh/.test(userAgent));
}

export function shouldShowIosInstallHint({
  userAgent = '',
  maxTouchPoints = 0,
  standalone = false,
  hasInstallPrompt = false,
} = {}) {
  if (hasInstallPrompt || standalone) return false;
  return isIosDevice(userAgent, maxTouchPoints);
}
