import test from 'node:test';
import assert from 'node:assert/strict';
import { isIosDevice, shouldShowIosInstallHint } from '../js/platform.js';

test('iOS 기기를 알아본다', () => {
  assert.equal(isIosDevice('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)'), true);
  assert.equal(isIosDevice('Mozilla/5.0 (iPad; CPU OS 16_0 like Mac OS X)'), true);
  assert.equal(isIosDevice('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5), true);
  assert.equal(isIosDevice('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0), false);
  assert.equal(isIosDevice('Mozilla/5.0 (Windows NT 10.0; Win64; x64)'), false);
});

test('iOS 설치 안내는 필요한 경우에만 보인다', () => {
  const iPhone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)';
  assert.equal(shouldShowIosInstallHint({ userAgent: iPhone }), true);
  assert.equal(shouldShowIosInstallHint({ userAgent: iPhone, standalone: true }), false);
  assert.equal(shouldShowIosInstallHint({ userAgent: iPhone, hasInstallPrompt: true }), false);
  assert.equal(shouldShowIosInstallHint({ userAgent: 'Mozilla/5.0 (X11; Linux x86_64)' }), false);
});
