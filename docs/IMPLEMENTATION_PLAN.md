# 사칙연산 아케이드 구현 계획

> **에이전트 작업자용:** 이 계획은 `superpowers:subagent-driven-development`(권장) 또는 `superpowers:executing-plans`로 태스크 단위 실행한다. 각 단계는 체크박스(`- [ ]`)로 진행 상황을 추적한다.

**목표:** 초등 1~4학년이 제한 시간 안에 사칙연산을 풀며 콤보를 쌓는 정적 웹 게임을, 서버·외부 라이브러리 없이 완성한다.

**아키텍처:** 순수 함수 모듈(`generator`, `scoring`)과 상태 머신(`engine`)이 게임 규칙을 담당하고, `ui`/`app`은 DOM 렌더링과 입력만 담당한다. 저장은 `localStorage` 래퍼(`storage`)가 실패 시 메모리 모드로 폴백한다. 효과음은 Web Audio 오실레이터로 합성하므로 오디오 파일이 없다.

**기술 스택:** HTML5, CSS3(변수·애니메이션), Vanilla JavaScript(ES Modules), Web Audio API, localStorage, Node.js `node:test`(개발용, 런타임 의존성 아님)

**설계 문서:** [`arithmetic-arcade.md`](../arithmetic-arcade.md) — 이 계획의 원본 요구사항. 실행자는 두 문서를 함께 읽는다.

## 작업 순서

| 순서 | 태스크 | 끝났을 때 확인할 수 있는 것 |
| --- | --- | --- |
| 1 | 문제 생성기 | 같은 시드에서 같은 문제, 음수·나머지·중복 없음 |
| 2 | 점수·타이머 규칙 | 점수·콤보·제한 시간 공식 |
| 3 | 로컬 저장소 | 새로고침 후 기록 유지, 저장 실패 시 폴백 |
| 4 | 게임 엔진 | 카운트다운·라이프·레벨·일시정지 상태 머신 |
| 5 | 첫 플레이 화면 | 홈 → 게임 → 결과를 실제로 플레이 |
| 6 | 기록 저장 | 최고 점수·기록 화면·통계 |
| 7 | 효과음·피드백 | 합성 효과음, 카드 애니메이션, 라이브 안내 |
| 8 | 일시정지 | ESC·버튼·탭 전환 자동 정지/재개 |
| 9 | 설정 | 효과음·어려움 모드·연산 선택 |
| 10 | 연습 모드 | 제한 시간 없는 연습과 "그만하기" |
| 11 | 업데이트 내역 | 홈의 업데이트 내역 모달 |
| 12 | 접근성 마감 | 키보드·스크린리더·200% 확대 |
| 13 | QA·번들·문서 | 전체 테스트, 크기 예산, README |

---

## 0. 전제와 범위

- 이 저장소에는 현재 설계 문서만 있다. 설계 문서의 `- [x]` 표시는 "구현 완료"가 아니라 "MVP 범위"를 뜻한다. 모든 코드를 새로 만든다.
- 저장소 루트가 설계 문서의 `apps/arithmetic-arcade/`에 해당한다. 모든 경로는 저장소 루트 기준이다.
- 이 계획은 **Phase 1(MVP) + Phase 2(설정·연습 모드·접근성)** 완료를 목표로 한다. Phase 3(PWA·일일 챌린지·2인 대전·학부모 리포트)는 §14 로드맵으로 미룬다.
- 로컬 실행은 ES Modules 때문에 `file://`이 아니라 정적 서버로 연다: `python3 -m http.server 4173`.
- 커밋은 태스크마다 한 번씩 한다. 저장소가 아직 git이 아니므로 Task 1에서 `git init`을 한다.
- 배포(호스팅 업로드)는 이 계획에 포함하지 않는다. 사용자가 배포를 요청하면 그때 대상 호스트를 정한다.

## 전역 제약 (모든 태스크에 적용)

- **외부 요청 0건.** CDN, 웹폰트, 분석 도구, 외부 이미지, 외부 오디오 파일을 쓰지 않는다. 폰트는 시스템 폰트 스택만 쓴다.
- **런타임 의존성 0개.** `package.json`에는 `"type": "module"`과 테스트/실행 스크립트만 둔다. `dependencies`/`devDependencies`를 추가하지 않는다.
- **빌드 도구 없음.** 브라우저가 `js/*.js`를 ES Module로 직접 로드한다.
- **번들 예산.** `index.html` + `styles.css` + `js/*.js` 원본 바이트 합계 ≤ 100KB (gzip ≤ 60KB 권장).
- **입력 지연.** 키 입력 → 정답 판정 < 50ms. 판정 경로에서 DOM 조회나 렌더링을 기다리지 않는다.
- **첫 화면.** 3G 기준 2초 이내. 외부 요청이 0건이므로 정적 파일 크기만 관리한다.
- **지원 환경.** 최신 Chrome/Edge/Safari/Firefox, iOS/Android, 뷰포트 320px~데스크톱. 세로 화면 우선.
- **저장 키.** `localStorage` 키는 정확히 `arithmetic-arcade:v1`.
- **접근성.** WCAG 2.1 AA. 키보드만으로 홈 → 게임 → 결과 전체 플레이, 터치 타깃 48×48px 이상, `prefers-reduced-motion` 대응, 200% 확대 시 가로 스크롤 없음, 색 + 아이콘 + 텍스트로 피드백 중복 표현.
- **문구.** UI 문구는 한국어, 초등학생이 혼자 읽을 수 있는 짧은 문장. 로그인·개인정보 입력 없음.
- **업데이트 내역.** 홈(랜딩)에 `업데이트 내역` 버튼과 모달을 두고, `docs/UPDATELOG.md`의 앱 변경 내용을 날짜순(오래된 것부터)으로 보여준다. 앱을 수정할 때마다 두 곳을 함께 갱신한다.
- **비밀 정보 없음.** API 키, 토큰, 계정 정보는 이 앱에 존재하지 않으며 문서에도 쓰지 않는다.

## 파일 지도

```
arithmetic-arcade/
├── arithmetic-arcade.md          # 설계 문서 (수정하지 않음)
├── docs/
│   ├── IMPLEMENTATION_PLAN.md    # 이 문서
│   └── UPDATELOG.md              # 사용자용 업데이트 내역
├── index.html                    # 앱 셸, 모든 화면의 정적 마크업
├── styles.css                    # 디자인 토큰, 레이아웃, 애니메이션
├── package.json                  # "type": "module", test/start 스크립트만
├── .gitignore
├── README.md                     # 실행·테스트·문서 안내 (Task 13)
├── js/
│   ├── generator.js              # 문제 생성 (순수 함수, rng 주입)
│   ├── scoring.js                # 점수·콤보·제한 시간 (순수 함수)
│   ├── storage.js                # localStorage 래퍼 + 메모리 폴백
│   ├── engine.js                 # 게임 상태 머신 (DOM 없음, 시계 주입)
│   ├── audio.js                  # Web Audio 효과음 합성
│   ├── ui.js                     # DOM 캐시 + 렌더 함수
│   ├── updates.js                # 업데이트 내역 데이터 (Task 11)
│   └── app.js                    # 부트스트랩, 화면 전환, 입력, 이벤트 연결
└── tests/
    ├── generator.test.js
    ├── scoring.test.js
    ├── storage.test.js
    ├── engine.test.js
    └── audio.test.js
```

**책임 경계**

- `engine.js`는 DOM도 `performance.now()`도 직접 알지 못한다. `rng`와 `now`를 주입받아 테스트에서 시간을 마음대로 돌린다.
- `ui.js`는 상태를 만들지 않는다. 전달받은 값만 그린다.
- `app.js`만 `engine`, `ui`, `audio`, `storage`를 서로 연결한다.
- 화면 전환은 `<section data-screen="...">`의 `hidden` 속성으로만 한다(라우터 없음).

## 모듈 인터페이스 요약

| 모듈 | 내보내기 | 핵심 계약 |
| --- | --- | --- |
| `generator.js` | `createGenerator`, `createSeededRng`, `randInt`, `difficultyFor`, `isTrivial`, `DIFFICULTY_TABLE` | `next(level, { ops, avoidTrivial }) → Problem` |
| `scoring.js` | `levelMultiplier`, `comboMultiplier`, `timeLimitMs`, `problemScore`, `accuracy`, `LEVEL_STEP` | 모두 순수 함수, 입력을 바꾸지 않음 |
| `storage.js` | `createStore`, `normalize`, `DEFAULT_DATA`, `STORAGE_KEY` | `createStore({ backend, today }) → Store` |
| `engine.js` | `createGame`, `START_LIVES`, `COUNTDOWN_MS`, `FEEDBACK_CORRECT_MS`, `FEEDBACK_WRONG_MS` | `createGame({ rng, now, onEvent }) → Game` |
| `audio.js` | `createAudio` | `createAudio({ enabled, factory }) → Audio` |
| `ui.js` | `createUI` | `createUI(root) → UI` |
| `updates.js` | `UPDATES` | `[{ date, items: string[] }]`, 오래된 날짜부터 |

**Problem 형태**

```js
{
  id: number,
  a: number,
  b: number,
  op: '+' | '-' | '×' | '÷',
  answer: number,
  level: number,
  createdAt: number, // epoch ms
}
```

**Game 이벤트 형태**

```js
{ type: 'problem', problem, timeLimitMs }
{ type: 'correct', problem, answer, gained, combo, timeLeftMs }
{ type: 'wrong', problem, answer, reason: 'wrong' | 'timeout', lives }
{ type: 'levelup', level }
{ type: 'over', summary }
{ type: 'pause' }
{ type: 'resume' }
```

**summary 형태**

```js
{ score, maxCombo, correct, wrong, accuracy, level }
```

---

### Task 1: 문제 생성기

**Files:**
- Create: `package.json`
- Create: `.gitignore`
- Create: `js/generator.js`
- Test: `tests/generator.test.js`

**Interfaces:**
- Consumes: 없음 (첫 태스크)
- Produces: `createSeededRng(seed) → () => number`, `createGenerator({ rng, now }) → { next(level, options), reset() }`, `difficultyFor(level) → { ops, min, max }`, `randInt(rng, min, max) → number`, `isTrivial(problem) → boolean`

- [ ] **Step 1: 저장소 뼈대를 만든다**

`package.json`:

```json
{
  "name": "arithmetic-arcade",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "engines": {
    "node": ">=20"
  },
  "scripts": {
    "test": "node --test",
    "start": "python3 -m http.server 4173"
  }
}
```

`.gitignore`:

```
node_modules/
.DS_Store
```

- [ ] **Step 2: 실패하는 테스트를 쓴다**

`tests/generator.test.js`:

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSeededRng, createGenerator, difficultyFor } from '../js/generator.js';

test('같은 시드에서 같은 수열이 나온다', () => {
  const a = createSeededRng(42);
  const b = createSeededRng(42);
  const seqA = Array.from({ length: 5 }, () => a());
  const seqB = Array.from({ length: 5 }, () => b());
  assert.deepEqual(seqA, seqB);
  for (const n of seqA) assert.ok(n >= 0 && n < 1);
});

test('레벨 7 이상은 마지막 난이도 행을 쓴다', () => {
  assert.deepEqual(difficultyFor(1).ops, ['+']);
  assert.equal(difficultyFor(1).max, 9);
  assert.equal(difficultyFor(7), difficultyFor(6));
  assert.equal(difficultyFor(99), difficultyFor(6));
});

test('레벨 1은 덧셈만, 피연산자는 0~9', () => {
  const gen = createGenerator({ rng: createSeededRng(1) });
  for (let i = 0; i < 50; i += 1) {
    const p = gen.next(1);
    assert.equal(p.op, '+');
    assert.ok(p.a >= 0 && p.a <= 9);
    assert.ok(p.b >= 0 && p.b <= 9);
    assert.equal(p.answer, p.a + p.b);
  }
});

test('뺄셈 결과는 음수가 아니다', () => {
  const gen = createGenerator({ rng: createSeededRng(2) });
  for (let i = 0; i < 200; i += 1) {
    const p = gen.next(3);
    if (p.op !== '-') continue;
    assert.ok(p.answer >= 0);
    assert.equal(p.answer, p.a - p.b);
  }
});

test('나눗셈은 나머지가 0이고 피제수는 b×q다', () => {
  const gen = createGenerator({ rng: createSeededRng(3) });
  let seen = 0;
  for (let i = 0; i < 300; i += 1) {
    const p = gen.next(5);
    if (p.op !== '÷') continue;
    seen += 1;
    assert.equal(p.a % p.b, 0);
    assert.equal(p.answer, p.a / p.b);
    assert.ok(Number.isInteger(p.answer));
  }
  assert.ok(seen > 20, `나눗셈 문제가 ${seen}개뿐`);
});

test('직전 5문제와 같은 문제가 나오지 않는다', () => {
  const gen = createGenerator({ rng: createSeededRng(4) });
  const recent = [];
  for (let i = 0; i < 300; i += 1) {
    const p = gen.next(6);
    const key = `${p.a}${p.op}${p.b}`;
    assert.ok(!recent.includes(key), `중복: ${key}`);
    recent.push(key);
    if (recent.length > 5) recent.shift();
  }
});

test('사소한 문제(0 더하기, 1 곱하기)는 나오지 않는다', () => {
  const gen = createGenerator({ rng: createSeededRng(5) });
  for (let i = 0; i < 300; i += 1) {
    const p = gen.next(6);
    if (p.op === '+') assert.ok(p.a > 0 && p.b > 0);
    if (p.op === '×') assert.ok(p.a > 1 && p.b > 1);
    if (p.op === '÷') assert.ok(p.b > 1 && p.answer > 1);
    if (p.op === '-') assert.ok(p.a > p.b);
  }
});

test('ops 옵션으로 연산을 제한한다', () => {
  const gen = createGenerator({ rng: createSeededRng(6) });
  for (let i = 0; i < 50; i += 1) {
    const p = gen.next(6, { ops: ['×'] });
    assert.equal(p.op, '×');
  }
});

test('문제에는 id, level, createdAt이 채워진다', () => {
  const gen = createGenerator({ rng: createSeededRng(7), now: () => 1700000000000 });
  const p1 = gen.next(2);
  const p2 = gen.next(2);
  assert.notEqual(p1.id, p2.id);
  assert.equal(p1.level, 2);
  assert.equal(p1.createdAt, 1700000000000);
});
```

- [ ] **Step 3: 테스트가 실패하는지 확인한다**

Run: `node --test tests/generator.test.js`
Expected: FAIL — `ERR_MODULE_NOT_FOUND` (js/generator.js가 없음)

- [ ] **Step 4: 생성기를 구현한다**

`js/generator.js`:

```js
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
```

> 설계 문서의 "사소한 문제는 일정 확률로 재생성"은 기본값에서 **항상 제외**로 구현한다. 아이들이 `n + 0`, `n × 1`로 점수를 버는 일을 막기 위해서다. 필요하면 `next(level, { avoidTrivial: false })`로 끌 수 있다.

- [ ] **Step 5: 테스트가 통과하는지 확인한다**

Run: `node --test tests/generator.test.js`
Expected: PASS (9 tests)

- [ ] **Step 6: 커밋한다**

```bash
git init
git add -A
git commit -m "feat: add arithmetic problem generator"
```

---

### Task 2: 점수·타이머 규칙

**Files:**
- Create: `js/scoring.js`
- Test: `tests/scoring.test.js`

**Interfaces:**
- Consumes: 없음
- Produces: `levelMultiplier(level) → number`, `comboMultiplier(combo) → number`, `timeLimitMs(level, hardMode) → number`, `problemScore({ level, combo, timeLeftMs }) → number`, `accuracy(correct, wrong) → number`, `LEVEL_STEP = 10`

- [ ] **Step 1: 실패하는 테스트를 쓴다**

`tests/scoring.test.js`:

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  accuracy,
  comboMultiplier,
  levelMultiplier,
  problemScore,
  timeLimitMs,
} from '../js/scoring.js';

test('레벨 배수는 레벨마다 0.25씩 오른다', () => {
  assert.equal(levelMultiplier(1), 1);
  assert.equal(levelMultiplier(5), 2);
  assert.equal(levelMultiplier(0), 1);
});

test('콤보 배수는 2.0에서 멈춘다', () => {
  assert.equal(comboMultiplier(0), 1);
  assert.equal(comboMultiplier(4), 1.4);
  assert.equal(comboMultiplier(10), 2);
  assert.equal(comboMultiplier(25), 2);
});

test('문제당 제한 시간은 3초 밑으로 내려가지 않는다', () => {
  assert.equal(timeLimitMs(1), 9500);
  assert.equal(timeLimitMs(2), 9000);
  assert.equal(timeLimitMs(14), 3000);
  assert.equal(timeLimitMs(30), 3000);
  assert.equal(timeLimitMs(2, true), 6300);
});

test('점수는 기본 점수 + 남은 시간 보너스다', () => {
  assert.equal(problemScore({ level: 1, combo: 1, timeLeftMs: 9500 }), 20);
  assert.equal(problemScore({ level: 5, combo: 10, timeLeftMs: 0 }), 40);
});

test('남은 시간이 음수여도 보너스는 0이다', () => {
  assert.equal(problemScore({ level: 1, combo: 0, timeLeftMs: -500 }), 10);
});

test('정답률은 0~1 사이 값이다', () => {
  assert.equal(accuracy(0, 0), 0);
  assert.equal(accuracy(9, 1), 0.9);
  assert.equal(accuracy(0, 3), 0);
});
```

- [ ] **Step 2: 테스트가 실패하는지 확인한다**

Run: `node --test tests/scoring.test.js`
Expected: FAIL — `ERR_MODULE_NOT_FOUND` (js/scoring.js가 없음)

- [ ] **Step 3: 규칙을 구현한다**

`js/scoring.js`:

```js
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
```

- [ ] **Step 4: 테스트가 통과하는지 확인한다**

Run: `node --test tests/scoring.test.js`
Expected: PASS (6 tests)

- [ ] **Step 5: 커밋한다**

```bash
git add js/scoring.js tests/scoring.test.js
git commit -m "feat: add scoring and time limit rules"
```

---

### Task 3: 로컬 저장소

**Files:**
- Create: `js/storage.js`
- Test: `tests/storage.test.js`

**Interfaces:**
- Consumes: 없음
- Produces: `createStore({ backend, key, today }) → Store`
- Store 메서드: `isMemoryMode()`, `getSettings()`, `getHighScores()`, `getStats()`, `bestScore()`, `saveSettings(patch)`, `recordPlay(summary, { ranked })`
- 저장 형태:

```js
{
  settings: { sound: true, hardMode: false, practiceOps: ['+', '-'] },
  highScores: [{ score, maxCombo, accuracy, level, date }], // 최대 5개, 내림차순
  stats: { totalCorrect, totalWrong, bestCombo, plays }
}
```

- [ ] **Step 1: 실패하는 테스트를 쓴다**

`tests/storage.test.js`:

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore, DEFAULT_DATA, STORAGE_KEY } from '../js/storage.js';

function memoryBackend(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      map.set(key, String(value));
    },
    removeItem(key) {
      map.delete(key);
    },
  };
}

function play(overrides = {}) {
  return {
    score: 100,
    maxCombo: 3,
    accuracy: 0.5,
    correct: 5,
    wrong: 5,
    level: 2,
    ...overrides,
  };
}

test('저장된 값이 없으면 기본값을 쓴다', () => {
  const store = createStore({ backend: memoryBackend() });
  assert.deepEqual(store.getSettings(), DEFAULT_DATA.settings);
  assert.deepEqual(store.getHighScores(), []);
  assert.equal(store.bestScore(), 0);
});

test('설정은 같은 저장소를 쓰는 다음 인스턴스에도 남는다', () => {
  const backend = memoryBackend();
  const first = createStore({ backend });
  first.saveSettings({ sound: false, hardMode: true, practiceOps: ['×'] });

  const second = createStore({ backend });
  assert.equal(second.getSettings().sound, false);
  assert.equal(second.getSettings().hardMode, true);
  assert.deepEqual(second.getSettings().practiceOps, ['×']);
});

test('망가진 JSON은 기본값으로 복구한다', () => {
  const backend = memoryBackend({ [STORAGE_KEY]: '{nope' });
  const store = createStore({ backend });
  assert.equal(store.getStats().plays, 0);
  assert.equal(store.isMemoryMode(), false);
});

test('기록은 상위 5개만 남기고 통계는 누적한다', () => {
  const store = createStore({
    backend: memoryBackend(),
    today: () => '2026-12-07',
  });
  for (let i = 1; i <= 7; i += 1) {
    store.recordPlay(play({ score: i * 100, maxCombo: i, level: i }));
  }
  assert.deepEqual(store.getHighScores().map((entry) => entry.score), [700, 600, 500, 400, 300]);
  assert.equal(store.getStats().plays, 7);
  assert.equal(store.getStats().totalCorrect, 35);
  assert.equal(store.getStats().bestCombo, 7);
  assert.equal(store.getHighScores()[0].date, '2026-12-07');
});

test('이전 최고 점수보다 높을 때만 개인 최고 기록이다', () => {
  const store = createStore({ backend: memoryBackend() });
  assert.equal(store.recordPlay(play({ score: 100 })).isPersonalBest, true);
  assert.equal(store.recordPlay(play({ score: 50 })).isPersonalBest, false);
  assert.equal(store.recordPlay(play({ score: 200 })).isPersonalBest, true);
});

test('연습 기록은 순위표에 들어가지 않는다', () => {
  const store = createStore({ backend: memoryBackend() });
  const result = store.recordPlay(play({ score: 999, maxCombo: 99 }), { ranked: false });
  assert.equal(store.getHighScores().length, 0);
  assert.equal(store.getStats().plays, 1);
  assert.equal(result.isPersonalBest, false);
});

test('저장에 실패하면 메모리 모드로 계속 동작한다', () => {
  const backend = {
    getItem: () => null,
    setItem() {
      throw new Error('quota exceeded');
    },
  };
  const store = createStore({ backend });
  store.saveSettings({ sound: false });
  assert.equal(store.isMemoryMode(), true);
  assert.equal(store.getSettings().sound, false);
  assert.equal(store.recordPlay(play()).saved, false);
});
```

- [ ] **Step 2: 테스트가 실패하는지 확인한다**

Run: `node --test tests/storage.test.js`
Expected: FAIL — `ERR_MODULE_NOT_FOUND` (js/storage.js가 없음)

- [ ] **Step 3: 저장소를 구현한다**

`js/storage.js`:

```js
export const STORAGE_KEY = 'arithmetic-arcade:v1';
const OPS = ['+', '-', '×', '÷'];

export const DEFAULT_DATA = {
  settings: { sound: true, hardMode: false, practiceOps: ['+', '-'] },
  highScores: [],
  stats: { totalCorrect: 0, totalWrong: 0, bestCombo: 0, plays: 0 },
};

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function clampCount(value) {
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0) return 0;
  return Math.floor(number);
}

function normalizeOps(value) {
  if (!Array.isArray(value)) return clone(DEFAULT_DATA.settings.practiceOps);
  const picked = OPS.filter((op) => value.includes(op));
  return picked.length ? picked : clone(DEFAULT_DATA.settings.practiceOps);
}

function normalizeScore(entry) {
  return {
    score: clampCount(entry.score),
    maxCombo: clampCount(entry.maxCombo),
    accuracy: Math.min(1, Math.max(0, Number(entry.accuracy) || 0)),
    level: Math.max(1, clampCount(entry.level)),
    date: typeof entry.date === 'string' ? entry.date : '',
  };
}

export function normalize(raw) {
  const data = clone(DEFAULT_DATA);
  if (!raw || typeof raw !== 'object') return data;

  const settings = raw.settings && typeof raw.settings === 'object' ? raw.settings : {};
  data.settings = {
    sound: settings.sound !== false,
    hardMode: settings.hardMode === true,
    practiceOps: normalizeOps(settings.practiceOps),
  };

  if (Array.isArray(raw.highScores)) {
    data.highScores = raw.highScores
      .filter((entry) => entry && Number.isFinite(Number(entry.score)))
      .map(normalizeScore)
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);
  }

  const stats = raw.stats && typeof raw.stats === 'object' ? raw.stats : {};
  data.stats = {
    totalCorrect: clampCount(stats.totalCorrect),
    totalWrong: clampCount(stats.totalWrong),
    bestCombo: clampCount(stats.bestCombo),
    plays: clampCount(stats.plays),
  };

  return data;
}

function defaultBackend() {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const probe = '__arithmetic_arcade_probe__';
    window.localStorage.setItem(probe, '1');
    window.localStorage.removeItem(probe);
    return window.localStorage;
  } catch {
    return null;
  }
}

export function createStore({
  backend = defaultBackend(),
  key = STORAGE_KEY,
  today = () => new Date().toISOString().slice(0, 10),
} = {}) {
  let memoryMode = backend === null;
  let cache = null;

  function read() {
    if (cache) return cache;
    if (!backend) {
      cache = clone(DEFAULT_DATA);
      return cache;
    }
    try {
      const raw = backend.getItem(key);
      cache = raw ? normalize(JSON.parse(raw)) : clone(DEFAULT_DATA);
    } catch {
      cache = clone(DEFAULT_DATA);
    }
    return cache;
  }

  function persist() {
    if (!backend) {
      memoryMode = true;
      return false;
    }
    try {
      backend.setItem(key, JSON.stringify(cache));
      return true;
    } catch {
      memoryMode = true;
      return false;
    }
  }

  return {
    isMemoryMode() {
      return memoryMode;
    },
    getSettings() {
      return clone(read().settings);
    },
    getHighScores() {
      return clone(read().highScores);
    },
    getStats() {
      return clone(read().stats);
    },
    bestScore() {
      return read().highScores[0]?.score ?? 0;
    },
    saveSettings(patch) {
      const data = read();
      const next = { ...data.settings, ...patch };
      data.settings = {
        sound: next.sound !== false,
        hardMode: next.hardMode === true,
        practiceOps: normalizeOps(next.practiceOps),
      };
      persist();
      return clone(data.settings);
    },
    recordPlay(summary, { ranked = true } = {}) {
      const data = read();
      const previousBest = data.highScores[0]?.score ?? 0;
      data.stats.plays += 1;
      data.stats.totalCorrect += clampCount(summary.correct);
      data.stats.totalWrong += clampCount(summary.wrong);
      data.stats.bestCombo = Math.max(data.stats.bestCombo, clampCount(summary.maxCombo));

      if (ranked) {
        data.highScores = [...data.highScores, normalizeScore({ ...summary, date: today() })]
          .sort((a, b) => b.score - a.score)
          .slice(0, 5);
      }

      persist();
      return {
        data: clone(data),
        isPersonalBest: ranked && summary.score > previousBest,
        saved: !memoryMode,
      };
    },
  };
}
```

- [ ] **Step 4: 테스트가 통과하는지 확인한다**

Run: `node --test tests/storage.test.js`
Expected: PASS (7 tests)

- [ ] **Step 5: 커밋한다**

```bash
git add js/storage.js tests/storage.test.js
git commit -m "feat: add local storage with memory fallback"
```

---

### Task 4: 게임 엔진

**Files:**
- Create: `js/engine.js`
- Test: `tests/engine.test.js`

**Interfaces:**
- Consumes: `createGenerator` (Task 1), `problemScore`, `accuracy`, `timeLimitMs`, `LEVEL_STEP` (Task 2)
- Produces: `createGame({ rng, now, onEvent }) → Game`
- Game 메서드: `start({ mode, hardMode, ops })`, `tick()`, `submit(raw)`, `pause()`, `resume()`, `end()`, `abandon()`, `getState()`
- 상태 값: `status: 'idle' | 'countdown' | 'playing' | 'feedback' | 'paused' | 'over'`
- 상수: `START_LIVES = 3`, `COUNTDOWN_MS = 3000`, `FEEDBACK_CORRECT_MS = 300`, `FEEDBACK_WRONG_MS = 900`

**동작 규칙**

1. `start()`는 3초 카운트다운을 시작한다. `tick()`이 카운트다운 종료를 감지하면 첫 문제를 낸다.
2. 정답이면 콤보 +1, 점수 계산, 300ms 피드백 후 다음 문제. 10문제마다 레벨 +1.
3. 오답·시간 초과면 라이프 -1, 콤보 0, 900ms 동안 정답을 보여준 뒤 다음 문제.
4. 라이프 0이면 마지막 피드백이 끝난 뒤 `over` 이벤트와 함께 끝난다.
5. 연습 모드(`mode: 'practice'`)는 제한 시간이 없고(`timeLimitMs = 0`, `deadline = Infinity`), 라이프가 줄지 않으며, `end()`로 직접 끝낸다.
6. 일시정지 중에는 `deadline`이 흐르지 않는다. 재개하면 남은 시간이 그대로 이어진다.
7. 콤보 배수는 방금 만든 콤보(첫 정답이면 1)를 기준으로 계산한다. 첫 정답 점수는 레벨 1에서 `10 × 1 × 1.1 + 남은 초 = 20`이다(9.5초 남았을 때).

- [ ] **Step 1: 실패하는 테스트를 쓴다**

`tests/engine.test.js`:

```js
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

test('연습 모드는 end()로 결과를 낸다', () => {
  const h = setup();
  h.game.start({ mode: 'practice' });
  h.advance(COUNTDOWN_MS);

  assert.equal(h.game.end(), true);
  assert.equal(h.game.getState().status, 'over');
  assert.ok(h.events.some((event) => event.type === 'over'));
});
```

- [ ] **Step 2: 테스트가 실패하는지 확인한다**

Run: `node --test tests/engine.test.js`
Expected: FAIL — `ERR_MODULE_NOT_FOUND` (js/engine.js가 없음)

- [ ] **Step 3: 엔진을 구현한다**

`js/engine.js`:

```js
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
      : Infinity;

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
```

- [ ] **Step 4: 테스트가 통과하는지 확인한다**

Run: `node --test tests/engine.test.js`
Expected: PASS (10 tests)

- [ ] **Step 5: 전체 테스트를 한 번 돌린다**

Run: `node --test`
Expected: PASS (32 tests)

- [ ] **Step 6: 커밋한다**

```bash
git add js/engine.js tests/engine.test.js
git commit -m "feat: add game state machine"
```

---

### Task 5: 첫 플레이 가능한 화면

**Files:**
- Create: `index.html`
- Create: `styles.css`
- Create: `js/ui.js`
- Create: `js/app.js`

**Interfaces:**
- Consumes: `createGame` (Task 4)
- Produces: `createUI(root) → UI`
- UI 메서드(이 태스크): `showScreen(name)`, `focusStart(name)`, `setBanner(text)`, `announce(text)`, `renderHome({ best, stats })`, `renderGame(state)`, `renderAnswer(value)`, `renderCountdown(state)`, `showFeedback({ correct, gained, answer })`, `clearFeedback()`, `renderResult({ summary, isPersonalBest, best, mode })`

**이 태스크의 결과물:** 홈 → 카운트다운 → 문제 → 정답/오답 → 라이프 0 → 결과 → 다시 시작까지 실제로 플레이된다. 저장·효과음·일시정지는 아직 없다. 홈의 `기록`/`설정`/`연습 모드` 버튼은 다음 태스크에서 쓰도록 `hidden`으로만 넣어 둔다(화면에 보이지 않으므로 죽은 버튼이 아니다).

- [ ] **Step 1: `index.html`을 만든다**

```html
<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="theme-color" content="#0f1222">
  <meta name="description" content="제한 시간 안에 사칙연산을 풀며 콤보를 쌓는 암산 아케이드 게임">
  <title>사칙연산 아케이드</title>
  <link rel="stylesheet" href="styles.css">
  <script type="module" src="js/app.js"></script>
</head>
<body>
  <a class="skip" href="#main">본문으로 건너뛰기</a>
  <p class="banner" id="banner" role="status" hidden></p>

  <main class="app" id="main" tabindex="-1">
    <section class="screen screen--home" data-screen="home" aria-labelledby="home-title">
      <div class="panel">
        <p class="eyebrow">암산 스피드 게임</p>
        <h1 class="logo" id="home-title">사칙연산<br><span>아케이드</span></h1>
        <p class="best">
          <span class="best__label">최고 점수</span>
          <strong class="best__value" id="home-best">—</strong>
        </p>
        <p class="muted" id="home-stats">아직 기록이 없어요</p>
        <div class="actions">
          <button class="btn btn--primary btn-pulse" id="btn-start" type="button" data-focus>
            <span aria-hidden="true">▶</span> 시작
          </button>
          <button class="btn" id="btn-practice" type="button" hidden>연습 모드</button>
          <div class="actions__row">
            <button class="btn btn--ghost" id="btn-records" type="button" hidden>기록</button>
            <button class="btn btn--ghost" id="btn-settings" type="button" hidden>설정</button>
          </div>
        </div>
      </div>
    </section>

    <section class="screen screen--game" data-screen="game" hidden aria-labelledby="game-title">
      <h2 class="sr-only" id="game-title" tabindex="-1" data-focus>게임 진행 중</h2>
      <header class="hud">
        <p class="hud__cell"><span class="hud__label">레벨</span><strong id="hud-level">1</strong></p>
        <p class="hud__cell">
          <span class="sr-only">라이프</span>
          <span id="hud-lives" role="img" aria-label="라이프 3개">❤❤❤</span>
        </p>
        <p class="hud__cell">
          <span class="sr-only">남은 시간</span>
          <strong id="hud-time">9.5</strong><span class="hud__unit">초</span>
        </p>
      </header>
      <div class="timebar" aria-hidden="true">
        <span class="timebar__fill" id="timebar-fill"></span>
      </div>
      <p class="scoreline">
        <span>콤보 <strong id="hud-combo">×1</strong></span>
        <span>점수 <strong id="hud-score">0</strong></span>
      </p>
      <div class="card" id="problem-card">
        <p class="problem" id="problem-text" aria-live="polite" aria-atomic="true">준비…</p>
        <output class="answer is-empty" id="answer-display" aria-label="입력한 답">—</output>
        <p class="feedback" id="feedback" hidden></p>
      </div>
      <div class="keypad" id="keypad" role="group" aria-label="숫자 키패드" aria-describedby="problem-text">
        <button class="key" type="button" data-key="1">1</button>
        <button class="key" type="button" data-key="2">2</button>
        <button class="key" type="button" data-key="3">3</button>
        <button class="key" type="button" data-key="4">4</button>
        <button class="key" type="button" data-key="5">5</button>
        <button class="key" type="button" data-key="6">6</button>
        <button class="key" type="button" data-key="7">7</button>
        <button class="key" type="button" data-key="8">8</button>
        <button class="key" type="button" data-key="9">9</button>
        <button class="key" type="button" data-key="back" aria-label="한 글자 지우기">⌫</button>
        <button class="key" type="button" data-key="0">0</button>
        <button class="key key--submit" type="button" data-key="submit" aria-label="정답 제출">✓</button>
      </div>
      <div class="countdown" id="countdown" hidden aria-hidden="true">
        <span id="countdown-value">3</span>
      </div>
    </section>

    <section class="screen screen--result" data-screen="result" hidden aria-labelledby="result-title">
      <div class="panel">
        <p class="badge" id="result-badge" hidden>새 최고 점수!</p>
        <h2 class="title" id="result-title" tabindex="-1" data-focus>게임 오버!</h2>
        <dl class="stats">
          <div class="stats__row"><dt>점수</dt><dd id="result-score">0</dd></div>
          <div class="stats__row"><dt>최고 콤보</dt><dd id="result-combo">×0</dd></div>
          <div class="stats__row"><dt>정답률</dt><dd id="result-accuracy">0%</dd></div>
          <div class="stats__row"><dt>도달 레벨</dt><dd id="result-level">1</dd></div>
          <div class="stats__row" id="result-best-row"><dt>최고 점수</dt><dd id="result-best">—</dd></div>
        </dl>
        <div class="actions">
          <button class="btn btn--primary btn-pulse" id="btn-restart" type="button">다시 시작</button>
          <button class="btn btn--ghost" id="btn-home" type="button">홈으로</button>
        </div>
      </div>
    </section>
  </main>

  <p class="sr-only" id="live" role="status" aria-live="polite" aria-atomic="true"></p>
</body>
</html>
```

- [ ] **Step 2: `styles.css`를 만든다**

```css
:root {
  color-scheme: dark;
  --bg: #0f1222;
  --bg-deep: #090b16;
  --surface: #1b2040;
  --surface-2: #242a52;
  --line: #343b6b;
  --text: #f2f4ff;
  --muted: #a7aedb;
  --mint: #5ee0b5;
  --mint-ink: #05291f;
  --amber: #ffc857;
  --coral: #ff7a7a;
  --focus: #a8b8ff;
  --radius: 18px;
  --shadow: 0 18px 40px rgb(0 0 0 / 35%);
  --font: system-ui, -apple-system, 'Apple SD Gothic Neo', 'Malgun Gothic', 'Noto Sans KR', sans-serif;
}

* { box-sizing: border-box; }

html { -webkit-text-size-adjust: 100%; }

body {
  margin: 0;
  min-height: 100dvh;
  font-family: var(--font);
  color: var(--text);
  background:
    radial-gradient(900px 600px at 50% -15%, #2a3160 0%, transparent 62%),
    linear-gradient(180deg, var(--bg) 0%, var(--bg-deep) 100%);
  background-attachment: fixed;
}

button, input { font: inherit; }
button { cursor: pointer; }

.skip {
  position: absolute;
  left: -9999px;
  top: 8px;
  padding: 10px 16px;
  background: var(--amber);
  color: #241a00;
  border-radius: 10px;
  z-index: 50;
}
.skip:focus { left: 8px; }

.banner {
  margin: 0;
  padding: 10px 16px;
  background: #4a3610;
  color: #ffe9b8;
  text-align: center;
  font-size: 14px;
}
.banner[hidden] { display: none; }

.app {
  width: min(100%, 540px);
  min-height: 100dvh;
  margin: 0 auto;
  padding: 16px 16px calc(16px + env(safe-area-inset-bottom));
  display: flex;
}

.screen {
  position: relative;
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 14px;
  min-height: 0;
}
.screen[hidden] { display: none; }

.panel {
  margin: auto;
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 14px;
  text-align: center;
}

.eyebrow {
  margin: 0;
  color: var(--mint);
  font-size: 14px;
  font-weight: 700;
  letter-spacing: 0.18em;
}

.logo {
  margin: 0;
  font-size: clamp(42px, 13vw, 64px);
  line-height: 1.02;
  letter-spacing: -0.035em;
}
.logo span { color: var(--mint); }

.best {
  margin: 8px 0 0;
  padding: 14px 18px;
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius);
}
.best__label { color: var(--muted); font-size: 15px; }
.best__value { font-size: 28px; font-variant-numeric: tabular-nums; }

.muted { margin: 0; color: var(--muted); font-size: 15px; }

.actions { display: flex; flex-direction: column; gap: 10px; margin-top: 6px; }
.actions__row { display: flex; gap: 10px; }
.actions__row .btn { flex: 1; }

.btn {
  min-height: 54px;
  padding: 0 20px;
  border: 1px solid var(--line);
  border-radius: 14px;
  background: var(--surface);
  color: var(--text);
  font-size: 18px;
  font-weight: 700;
}
.btn--primary {
  border-color: transparent;
  background: linear-gradient(180deg, #83f2cb, var(--mint));
  color: var(--mint-ink);
  box-shadow: 0 6px 0 #1f8f6d, var(--shadow);
}
.btn--primary:active { transform: translateY(4px); box-shadow: 0 2px 0 #1f8f6d; }
.btn--ghost { background: transparent; }

.btn-pulse { animation: pulse-ring 2.4s ease-out infinite; }
@keyframes pulse-ring {
  0%, 100% { box-shadow: 0 6px 0 #1f8f6d, 0 0 0 0 rgb(255 200 87 / 55%); }
  60% { box-shadow: 0 6px 0 #1f8f6d, 0 0 0 14px rgb(255 200 87 / 0%); }
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
  border: 0;
}

.hud { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
.hud__cell {
  margin: 0;
  padding: 10px 12px;
  display: flex;
  align-items: baseline;
  justify-content: center;
  gap: 6px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 12px;
  font-size: 20px;
}
.hud__label { color: var(--muted); font-size: 13px; }
.hud__unit { color: var(--muted); font-size: 13px; }
#hud-time { font-variant-numeric: tabular-nums; }

.timebar {
  height: 8px;
  border-radius: 999px;
  background: var(--surface-2);
  overflow: hidden;
}
.timebar__fill {
  display: block;
  height: 100%;
  width: 100%;
  transform-origin: left center;
  background: linear-gradient(90deg, var(--mint), #9ef0d6);
  transition: transform 120ms linear;
}

.scoreline {
  margin: 0;
  display: flex;
  justify-content: space-between;
  color: var(--muted);
  font-size: 15px;
}
.scoreline strong {
  color: var(--text);
  font-size: 18px;
  font-variant-numeric: tabular-nums;
}

.card {
  position: relative;
  min-height: 174px;
  padding: 20px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  background: radial-gradient(120% 100% at 50% 0%, #252b55, var(--surface));
  border: 2px solid var(--line);
  border-radius: 22px;
  box-shadow: var(--shadow);
}
.problem {
  margin: 0;
  font-size: clamp(38px, 11vw, 56px);
  font-weight: 800;
  letter-spacing: 0.01em;
  font-variant-numeric: tabular-nums;
}
.answer {
  min-height: 40px;
  font-size: 26px;
  font-weight: 700;
  color: var(--amber);
  font-variant-numeric: tabular-nums;
}
.answer.is-empty { color: var(--line); }
.feedback { margin: 0; font-size: 16px; font-weight: 700; color: var(--muted); }
.feedback[hidden] { display: none; }

.keypad {
  margin-top: auto;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}
.key {
  min-height: 58px;
  border: 1px solid var(--line);
  border-radius: 14px;
  background: var(--surface);
  color: var(--text);
  font-size: 25px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.key:active { background: var(--surface-2); }
.key--submit {
  border-color: transparent;
  background: linear-gradient(180deg, #ffe19a, var(--amber));
  color: #2b1e00;
}

.countdown {
  position: fixed;
  inset: 0;
  display: grid;
  place-items: center;
  background: rgb(9 11 22 / 62%);
  z-index: 15;
}
.countdown[hidden] { display: none; }
.countdown span {
  font-size: clamp(80px, 26vw, 130px);
  font-weight: 900;
  color: var(--amber);
  text-shadow: 0 0 40px rgb(255 200 87 / 45%);
}

.title { margin: 0; font-size: clamp(30px, 9vw, 42px); }
.title--sm { font-size: clamp(26px, 7vw, 34px); }

.stats {
  margin: 10px 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
  background: var(--line);
  border: 1px solid var(--line);
  border-radius: var(--radius);
  overflow: hidden;
}
.stats__row {
  padding: 12px 16px;
  display: flex;
  justify-content: space-between;
  gap: 12px;
  background: var(--surface);
}
.stats__row[hidden] { display: none; }
.stats dt { color: var(--muted); }
.stats dd { margin: 0; font-weight: 800; font-variant-numeric: tabular-nums; }

.badge {
  align-self: center;
  margin: 0;
  padding: 6px 14px;
  border-radius: 999px;
  background: rgb(255 200 87 / 16%);
  color: var(--amber);
  font-size: 14px;
  font-weight: 800;
}
.badge[hidden] { display: none; }

:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }

@media (max-height: 640px) {
  .card { min-height: 140px; padding: 14px; }
  .key { min-height: 50px; }
  .logo { font-size: clamp(34px, 10vw, 48px); }
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.001ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.001ms !important;
  }
}
```

- [ ] **Step 3: `js/ui.js`를 만든다**

```js
export function createUI(root = document) {
  const $ = (selector) => {
    const element = root.querySelector(selector);
    if (!element) throw new Error(`요소를 찾을 수 없어요: ${selector}`);
    return element;
  };

  const els = {
    screens: [...root.querySelectorAll('[data-screen]')],
    banner: $('#banner'),
    live: $('#live'),
    homeBest: $('#home-best'),
    homeStats: $('#home-stats'),
    hudLevel: $('#hud-level'),
    hudLives: $('#hud-lives'),
    hudTime: $('#hud-time'),
    hudCombo: $('#hud-combo'),
    hudScore: $('#hud-score'),
    timebarFill: $('#timebar-fill'),
    problemCard: $('#problem-card'),
    problemText: $('#problem-text'),
    answerDisplay: $('#answer-display'),
    feedback: $('#feedback'),
    countdown: $('#countdown'),
    countdownValue: $('#countdown-value'),
    resultBadge: $('#result-badge'),
    resultTitle: $('#result-title'),
    resultScore: $('#result-score'),
    resultCombo: $('#result-combo'),
    resultAccuracy: $('#result-accuracy'),
    resultLevel: $('#result-level'),
    resultBest: $('#result-best'),
    resultBestRow: $('#result-best-row'),
  };

  let lastProblemId = 0;
  let lastCountdown = null;
  let announceTimer = 0;

  function screenElement(name) {
    return els.screens.find((element) => element.dataset.screen === name);
  }

  return {
    showScreen(name) {
      for (const element of els.screens) {
        element.hidden = element.dataset.screen !== name;
      }
      document.body.dataset.screen = name;
    },

    focusStart(name) {
      const target = screenElement(name)?.querySelector('[data-focus]');
      if (target) target.focus({ preventScroll: true });
    },

    resetProblem() {
      lastProblemId = 0;
      lastCountdown = null;
    },

    setBanner(text) {
      els.banner.hidden = !text;
      els.banner.textContent = text || '';
    },

    announce(text) {
      clearTimeout(announceTimer);
      els.live.textContent = '';
      announceTimer = setTimeout(() => {
        els.live.textContent = text;
      }, 60);
    },

    renderHome({ best, stats }) {
      els.homeBest.textContent = best > 0 ? best.toLocaleString('ko-KR') : '—';
      els.homeStats.textContent = stats.plays > 0
        ? `${stats.plays}판 · 정답 ${stats.totalCorrect}개 · 최고 콤보 ×${stats.bestCombo}`
        : '아직 기록이 없어요';
    },

    renderGame(state) {
      els.hudLevel.textContent = String(state.level);
      els.hudLives.textContent = '❤'.repeat(state.lives) + '♡'.repeat(Math.max(0, 3 - state.lives));
      els.hudLives.setAttribute('aria-label', `라이프 ${state.lives}개`);
      els.hudCombo.textContent = `×${Math.max(1, state.combo)}`;
      els.hudScore.textContent = state.score.toLocaleString('ko-KR');

      if (state.mode === 'practice') {
        els.hudTime.textContent = '∞';
        els.timebarFill.style.transform = 'scaleX(0)';
      } else if (state.status === 'countdown' || state.status === 'idle') {
        els.hudTime.textContent = '—';
        els.timebarFill.style.transform = 'scaleX(1)';
      } else {
        els.hudTime.textContent = (Math.max(0, state.timeLeftMs) / 1000).toFixed(1);
        const ratio = Math.min(1, Math.max(0, state.timeLeftMs / state.timeLimitMs));
        els.timebarFill.style.transform = `scaleX(${ratio})`;
      }

      if (state.problem && state.problem.id !== lastProblemId) {
        lastProblemId = state.problem.id;
        els.problemText.textContent = `${state.problem.a} ${state.problem.op} ${state.problem.b} = ?`;
        els.problemCard.classList.remove('is-entering');
        void els.problemCard.offsetWidth;
        els.problemCard.classList.add('is-entering');
      }
    },

    renderAnswer(value) {
      const empty = value === '' || value === undefined || value === null;
      els.answerDisplay.textContent = empty ? '—' : String(value);
      els.answerDisplay.classList.toggle('is-empty', empty);
    },

    renderCountdown(state) {
      const visible = state.status === 'countdown';
      els.countdown.hidden = !visible;
      if (!visible) {
        lastCountdown = null;
        return;
      }
      const value = String(Math.max(1, Math.ceil(state.countdownMsLeft / 1000)));
      if (value !== lastCountdown) {
        lastCountdown = value;
        els.countdownValue.textContent = value;
      }
    },

    showFeedback({ correct, gained = 0, answer }) {
      els.problemCard.classList.remove('is-correct', 'is-wrong', 'is-entering');
      void els.problemCard.offsetWidth;
      els.problemCard.classList.add(correct ? 'is-correct' : 'is-wrong');
      els.feedback.hidden = false;
      els.feedback.textContent = correct ? `정답! +${gained}` : `정답은 ${answer}`;
    },

    clearFeedback() {
      els.problemCard.classList.remove('is-correct', 'is-wrong');
      els.feedback.hidden = true;
      els.feedback.textContent = '';
    },

    renderResult({ summary, isPersonalBest = false, best = 0, mode = 'arcade' }) {
      els.resultTitle.textContent = mode === 'practice' ? '연습 결과' : '게임 오버!';
      els.resultScore.textContent = summary.score.toLocaleString('ko-KR');
      els.resultCombo.textContent = `×${summary.maxCombo}`;
      els.resultAccuracy.textContent = `${Math.round(summary.accuracy * 100)}%`;
      els.resultLevel.textContent = String(summary.level);
      els.resultBest.textContent = best > 0 ? best.toLocaleString('ko-KR') : '—';
      els.resultBestRow.hidden = mode === 'practice';
      els.resultBadge.hidden = !isPersonalBest;
    },
  };
}
```

- [ ] **Step 4: `js/app.js`를 만든다**

```js
import { createGame } from './engine.js';
import { createUI } from './ui.js';

const ui = createUI(document);
const game = createGame({ onEvent: handleEvent });

let screen = 'home';
let input = '';
let frame = 0;

function showScreen(name) {
  screen = name;
  ui.showScreen(name);
  ui.focusStart(name);
  if (name === 'game') startLoop();
  else stopLoop();
}

function startLoop() {
  stopLoop();
  const step = () => {
    frame = 0;
    game.tick();
    if (screen !== 'game') return;
    renderFrame();
    frame = requestAnimationFrame(step);
  };
  frame = requestAnimationFrame(step);
}

function stopLoop() {
  if (frame) cancelAnimationFrame(frame);
  frame = 0;
}

function renderFrame() {
  const state = game.getState();
  ui.renderGame(state);
  ui.renderCountdown(state);
}

function startGame() {
  input = '';
  ui.renderAnswer('');
  ui.clearFeedback();
  ui.resetProblem();
  showScreen('game');
  game.start({ hardMode: false });
  renderFrame();
}

function press(key) {
  if (key === 'back') {
    input = input.slice(0, -1);
    ui.renderAnswer(input);
    return;
  }
  if (key === 'submit') {
    submit();
    return;
  }
  if (!/^\d$/.test(key)) return;
  if (game.getState().status !== 'playing') return;
  if (input.length >= 4) return;
  input = input === '0' ? key : input + key;
  ui.renderAnswer(input);
}

function submit() {
  if (!input) return;
  const result = game.submit(input);
  if (result.accepted) {
    input = '';
    ui.renderAnswer('');
  }
}

document.querySelector('#keypad').addEventListener('click', (event) => {
  const button = event.target.closest('button[data-key]');
  if (!button) return;
  press(button.dataset.key);
  // 마우스·터치 클릭(detail > 0)이면 포커스를 버튼에 남기지 않는다.
  // 그래야 이어서 Enter를 눌렀을 때 숫자가 한 번 더 들어가지 않고 제출된다.
  if (event.detail > 0) button.blur();
});

document.addEventListener('keydown', (event) => {
  if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
  if (screen !== 'game') return;
  if (/^\d$/.test(event.key)) {
    event.preventDefault();
    press(event.key);
    return;
  }
  if (event.key === 'Backspace') {
    event.preventDefault();
    press('back');
    return;
  }
  if (event.key === 'Enter') {
    const target = event.target;
    if (target instanceof Element && target.closest('button, a, input, select, textarea')) return;
    event.preventDefault();
    press('submit');
  }
});

function handleEvent(event) {
  switch (event.type) {
    case 'problem':
      ui.clearFeedback();
      break;
    case 'correct':
      ui.showFeedback({ correct: true, gained: event.gained });
      break;
    case 'wrong':
      ui.showFeedback({ correct: false, answer: event.answer });
      break;
    case 'over':
      ui.renderResult({ summary: event.summary });
      showScreen('result');
      break;
    default:
      break;
  }
}

document.querySelector('#btn-start').addEventListener('click', () => startGame());
document.querySelector('#btn-restart').addEventListener('click', () => startGame());
document.querySelector('#btn-home').addEventListener('click', () => {
  game.abandon();
  showScreen('home');
});

ui.showScreen('home');
ui.focusStart('home');
```

- [ ] **Step 5: 서버를 띄우고 브라우저에서 확인한다**

Run: `python3 -m http.server 4173`
Open: `http://localhost:4173`

확인 항목:

- [ ] 홈에 "사칙연산 아케이드"와 `시작` 버튼이 보인다.
- [ ] `시작` → 3·2·1 카운트다운 → 첫 문제(`a + b = ?`)가 나온다.
- [ ] 물리 키보드 숫자 입력 → `Backspace` → `Enter`로 제출된다.
- [ ] 화면 키패드 숫자·⌫·✓가 같은 방식으로 동작한다.
- [ ] 정답이면 카드 아래에 "정답! +n"이 뜨고 점수·콤보가 오른다.
- [ ] 오답이면 "정답은 n"이 뜨고 라이프가 하나 줄어든다.
- [ ] 3번 틀리거나 시간을 3번 넘기면 결과 화면이 뜨고 점수·콤보·정답률·레벨이 보인다.
- [ ] `다시 시작` → 새 판, `홈으로` → 홈으로 돌아간다.
- [ ] 콘솔에 오류가 없다. (이 단계에서는 최고 점수가 `—`로 남는 것이 정상이다.)

- [ ] **Step 6: 커밋한다**

```bash
git add index.html styles.css js/ui.js js/app.js
git commit -m "feat: add playable arcade screen"
```

---

### Task 6: 기록 저장·최고 점수·기록 화면

**Files:**
- Modify: `index.html` (기록 버튼 표시, 기록 화면 추가)
- Modify: `styles.css` (기록 목록 스타일)
- Modify: `js/ui.js` (기록 렌더)
- Modify: `js/app.js` (저장소 연결, 결과 저장, 기록 화면 이동)

**Interfaces:**
- Consumes: `createStore` (Task 3), `ui.renderResult` (Task 5)
- Produces: `ui.renderRecords(highScores) → void`

- [ ] **Step 1: 기록 화면 마크업을 추가한다**

`index.html`에서 `id="btn-records"` 버튼의 `hidden` 속성을 지운다.

```html
<button class="btn btn--ghost" id="btn-records" type="button">기록</button>
```

`</main>` 바로 위에 기록 화면을 추가한다.

```html
    <section class="screen screen--records" data-screen="records" hidden aria-labelledby="records-title">
      <div class="panel">
        <h2 class="title title--sm" id="records-title" tabindex="-1" data-focus>기록</h2>
        <p class="muted" id="records-empty">아직 기록이 없어요. 첫 판을 시작해 보세요!</p>
        <ol class="records" id="records-list"></ol>
        <button class="btn btn--ghost" id="btn-records-back" type="button">홈으로</button>
      </div>
    </section>
```

- [ ] **Step 2: 기록 스타일을 추가한다**

`styles.css`의 `@media (prefers-reduced-motion: reduce)` 블록 **앞**에 넣는다.

```css
.records {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.record {
  display: grid;
  grid-template-columns: 46px 1fr auto;
  align-items: center;
  gap: 10px;
  padding: 12px 14px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 12px;
  text-align: left;
}
.record__rank { color: var(--muted); font-size: 14px; font-weight: 700; }
.record__score { font-size: 20px; font-variant-numeric: tabular-nums; }
.record__meta { color: var(--muted); font-size: 12px; text-align: right; }
```

- [ ] **Step 3: UI에 기록 렌더를 추가한다**

`js/ui.js`의 `els` 객체에 추가한다.

```js
    recordsList: $('#records-list'),
    recordsEmpty: $('#records-empty'),
```

`return { ... }` 안, `renderResult` 뒤에 메서드를 추가한다.

```js
    renderRecords(highScores) {
      els.recordsList.replaceChildren();
      els.recordsEmpty.hidden = highScores.length > 0;

      highScores.forEach((entry, index) => {
        const item = document.createElement('li');
        item.className = 'record';

        const rank = document.createElement('span');
        rank.className = 'record__rank';
        rank.textContent = `${index + 1}위`;

        const score = document.createElement('strong');
        score.className = 'record__score';
        score.textContent = entry.score.toLocaleString('ko-KR');

        const meta = document.createElement('span');
        meta.className = 'record__meta';
        meta.textContent = `Lv.${entry.level} · ×${entry.maxCombo} · ${Math.round(entry.accuracy * 100)}% · ${entry.date}`;

        item.append(rank, score, meta);
        els.recordsList.append(item);
      });
    },
```

- [ ] **Step 4: 앱에 저장소를 연결한다**

`js/app.js` 맨 위 import에 추가한다.

```js
import { createStore } from './storage.js';
```

`const game = ...` 아래에 추가한다.

```js
const store = createStore();
```

`startGame` 위에 홈/기록 함수를 추가한다.

```js
function renderHome() {
  ui.renderHome({ best: store.bestScore(), stats: store.getStats() });
}

function showRecords() {
  ui.renderRecords(store.getHighScores());
  showScreen('records');
}
```

`handleEvent`의 `case 'over'`를 아래로 교체한다.

```js
    case 'over': {
      const result = store.recordPlay(event.summary);
      if (!result.saved) {
        ui.setBanner('이 브라우저에서는 기록을 저장할 수 없어요. 이번 판 기록만 남습니다.');
      }
      ui.renderResult({
        summary: event.summary,
        isPersonalBest: result.isPersonalBest,
        best: result.data.highScores[0]?.score ?? 0,
      });
      showScreen('result');
      break;
    }
```

`btn-home` 리스너를 아래로 교체한다.

```js
document.querySelector('#btn-home').addEventListener('click', () => {
  game.abandon();
  renderHome();
  showScreen('home');
});
```

버튼 리스너와 부트 코드를 추가한다.

```js
document.querySelector('#btn-records').addEventListener('click', showRecords);
document.querySelector('#btn-records-back').addEventListener('click', () => {
  renderHome();
  showScreen('home');
});

if (store.isMemoryMode()) {
  ui.setBanner('이 브라우저에서는 기록을 저장할 수 없어요. 이번 판 기록만 남습니다.');
}

renderHome();
ui.showScreen('home');
ui.focusStart('home');
```

- [ ] **Step 5: 브라우저에서 확인한다**

- [ ] 한 판을 끝내면 결과 화면에 최고 점수가 보이고, 홈으로 가면 `최고 점수`와 `n판 · 정답 n개`가 갱신된다.
- [ ] 새로고침 후에도 최고 점수와 기록이 유지된다.
- [ ] DevTools → Application → Local Storage에 `arithmetic-arcade:v1` 키와 JSON이 보인다.
- [ ] `기록` 화면에 상위 5개가 점수 내림차순으로 보이고, 5개를 넘기면 낮은 점수가 사라진다.
- [ ] 기록이 없을 때 "아직 기록이 없어요" 문구가 보인다.
- [ ] 다시 시작을 반복해도 통계의 판 수가 1씩만 증가한다(결과 화면 진입 시 1회 저장).
- [ ] 결과 화면에서 최고 점수를 갱신하면 "새 최고 점수!" 배지가 보인다.

- [ ] **Step 6: 커밋한다**

```bash
git add index.html styles.css js/ui.js js/app.js
git commit -m "feat: persist scores and add records screen"
```

---

### Task 7: 효과음·피드백 애니메이션·라이브 안내

**Files:**
- Create: `js/audio.js`
- Test: `tests/audio.test.js`
- Modify: `styles.css` (정답/오답/문제 전환 애니메이션)
- Modify: `js/app.js` (오디오 연결, 스크린리더 안내)

**Interfaces:**
- Consumes: `ui.announce`, `ui.showFeedback` (Task 5)
- Produces: `createAudio({ enabled, factory }) → { setEnabled, unlock, correct, wrong, levelUp, over, click }`

- [ ] **Step 1: 실패하는 테스트를 쓴다**

`tests/audio.test.js`:

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { createAudio } from '../js/audio.js';

function fakeFactory() {
  const calls = { created: 0, started: 0, frequencies: [] };
  const audioContext = {
    state: 'running',
    currentTime: 0,
    destination: {},
    createOscillator() {
      calls.created += 1;
      return {
        type: 'sine',
        frequency: {
          setValueAtTime(value) {
            calls.frequencies.push(value);
          },
          exponentialRampToValueAtTime() {},
        },
        connect() {},
        start() {
          calls.started += 1;
        },
        stop() {},
      };
    },
    createGain() {
      return {
        gain: {
          setValueAtTime() {},
          exponentialRampToValueAtTime() {},
        },
        connect() {},
      };
    },
    resume() {},
  };
  return { audioContext, calls };
}

test('효과음을 끄면 오디오 컨텍스트를 만들지 않는다', () => {
  let created = 0;
  const audio = createAudio({
    enabled: false,
    factory: () => {
      created += 1;
      return fakeFactory().audioContext;
    },
  });
  audio.correct(3);
  audio.click();
  assert.equal(created, 0);
});

test('정답 효과음은 콤보에 따라 높은 음을 낸다', () => {
  const { audioContext, calls } = fakeFactory();
  const audio = createAudio({ factory: () => audioContext });
  audio.correct(4);
  assert.equal(calls.created, 2);
  assert.equal(calls.frequencies[0], 680);
  assert.equal(calls.started, 2);
});

test('오디오를 만들 수 없으면 조용히 넘어간다', () => {
  const audio = createAudio({
    factory: () => {
      throw new Error('no audio');
    },
  });
  assert.doesNotThrow(() => audio.wrong());
});
```

- [ ] **Step 2: 테스트가 실패하는지 확인한다**

Run: `node --test tests/audio.test.js`
Expected: FAIL — `ERR_MODULE_NOT_FOUND` (js/audio.js가 없음)

- [ ] **Step 3: 오디오를 구현한다**

`js/audio.js`:

```js
function defaultFactory() {
  const Ctx = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  if (!Ctx) throw new Error('Web Audio를 지원하지 않습니다.');
  return new Ctx();
}

export function createAudio({ enabled = true, factory = defaultFactory } = {}) {
  let context = null;
  let soundOn = enabled !== false;
  let unavailable = false;

  function ensure() {
    if (unavailable) return null;
    if (context) return context;
    try {
      context = factory();
    } catch {
      unavailable = true;
      return null;
    }
    return context;
  }

  function tone({ freq, to, duration = 0.12, type = 'sine', volume = 0.12, delay = 0 }) {
    if (!soundOn) return;
    const audioContext = ensure();
    if (!audioContext) return;
    if (audioContext.state === 'suspended' && typeof audioContext.resume === 'function') {
      audioContext.resume();
    }

    const start = (audioContext.currentTime ?? 0) + delay;
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();

    oscillator.type = type;
    oscillator.frequency.setValueAtTime(freq, start);
    if (to) oscillator.frequency.exponentialRampToValueAtTime(to, start + duration);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.02);
  }

  return {
    setEnabled(next) {
      soundOn = Boolean(next);
    },
    unlock() {
      if (!soundOn) return;
      const audioContext = ensure();
      if (audioContext && audioContext.state === 'suspended' && typeof audioContext.resume === 'function') {
        audioContext.resume();
      }
    },
    correct(combo = 0) {
      const step = Math.min(Math.max(combo, 0), 8);
      tone({ freq: 520 + step * 40, duration: 0.09, type: 'triangle' });
      tone({ freq: 780 + step * 40, duration: 0.12, type: 'triangle', delay: 0.07 });
    },
    wrong() {
      tone({ freq: 220, to: 140, duration: 0.28, type: 'square', volume: 0.09 });
    },
    levelUp() {
      [523, 659, 784, 1046].forEach((freq, index) => {
        tone({ freq, duration: 0.12, type: 'sine', delay: index * 0.08 });
      });
    },
    over() {
      [392, 330, 262].forEach((freq, index) => {
        tone({ freq, duration: 0.22, type: 'triangle', delay: index * 0.14 });
      });
    },
    click() {
      tone({ freq: 660, duration: 0.04, type: 'sine', volume: 0.05 });
    },
  };
}
```

- [ ] **Step 4: 테스트가 통과하는지 확인한다**

Run: `node --test tests/audio.test.js`
Expected: PASS (3 tests)

- [ ] **Step 5: 피드백 애니메이션 CSS를 추가한다**

`styles.css`의 `@media (prefers-reduced-motion: reduce)` 블록 **앞**에 넣는다. `is-entering` 규칙보다 피드백 규칙이 뒤에 오도록 순서를 지킨다.

```css
.card.is-entering { animation: card-in 0.22s ease-out; }
.card.is-correct {
  border-color: var(--mint);
  box-shadow: 0 0 0 4px rgb(94 224 181 / 18%), var(--shadow);
}
.card.is-correct .feedback { color: var(--mint); }
.card.is-wrong {
  border-color: var(--coral);
  animation: shake 0.3s ease-in-out;
}
.card.is-wrong .feedback { color: var(--coral); }

@keyframes card-in {
  from { opacity: 0; transform: translateY(10px); }
  to { opacity: 1; transform: none; }
}
@keyframes shake {
  0%, 100% { transform: translateX(0); }
  20% { transform: translateX(-8px); }
  40% { transform: translateX(8px); }
  60% { transform: translateX(-5px); }
  80% { transform: translateX(5px); }
}
```

- [ ] **Step 6: 앱에 오디오와 안내를 연결한다**

`js/app.js` import에 추가한다.

```js
import { createAudio } from './audio.js';
```

`const store = createStore();` 아래에 추가한다. (`store`보다 먼저 선언하면 Task 9에서 `store.getSettings()`를 호출할 때 초기화 전 접근 오류가 난다.)

```js
const audio = createAudio();
```

`startGame` 안, `game.start(...)` 뒤에 추가한다(사용자 클릭 이후 오디오 컨텍스트 활성화).

```js
  audio.unlock();
```

`handleEvent` 전체를 아래로 교체한다.

```js
function handleEvent(event) {
  switch (event.type) {
    case 'problem':
      ui.clearFeedback();
      break;
    case 'correct':
      audio.correct(event.combo);
      ui.showFeedback({ correct: true, gained: event.gained });
      ui.announce(`정답! ${event.gained}점`);
      break;
    case 'wrong':
      audio.wrong();
      ui.showFeedback({ correct: false, answer: event.answer });
      ui.announce(
        event.reason === 'timeout'
          ? `시간 초과. 정답은 ${event.answer}`
          : `오답. 정답은 ${event.answer}`,
      );
      break;
    case 'levelup':
      audio.levelUp();
      ui.announce(`레벨 ${event.level}`);
      break;
    case 'over': {
      audio.over();
      const result = store.recordPlay(event.summary);
      if (!result.saved) {
        ui.setBanner('이 브라우저에서는 기록을 저장할 수 없어요. 이번 판 기록만 남습니다.');
      }
      ui.renderResult({
        summary: event.summary,
        isPersonalBest: result.isPersonalBest,
        best: result.data.highScores[0]?.score ?? 0,
      });
      showScreen('result');
      break;
    }
    default:
      break;
  }
}
```

- [ ] **Step 7: 브라우저에서 확인한다**

- [ ] 정답마다 짧은 두 음이 나고, 콤보가 오를수록 음이 높아진다.
- [ ] 오답·시간 초과에는 낮은 버즈음이 난다.
- [ ] 10문제마다 레벨 업 아르페지오가 난다.
- [ ] 게임 오버에 하강 음이 난다.
- [ ] 카드가 초록 테두리로 반짝이거나(정답) 흔들린다(오답). 새 문제는 아래에서 올라온다.
- [ ] 스크린리더(또는 `#live` 요소 검사)에서 "정답! n점", "오답. 정답은 n", "레벨 n"이 전달된다.
- [ ] 소리를 끄는 설정은 아직 없으므로 이 단계에서는 항상 소리가 난다(다음 태스크에서 끌 수 있다).
- [ ] `node --test` 전체 통과(35 tests).

- [ ] **Step 8: 커밋한다**

```bash
git add js/audio.js tests/audio.test.js styles.css js/app.js
git commit -m "feat: add synthesized sound effects and feedback animations"
```

---

### Task 8: 일시정지·탭 전환 대응

**Files:**
- Modify: `index.html` (HUD 일시정지 버튼, 일시정지 오버레이)
- Modify: `styles.css` (버튼·오버레이)
- Modify: `js/ui.js` (`showPause`)
- Modify: `js/app.js` (ESC, 버튼, visibilitychange)

**Interfaces:**
- Consumes: `game.pause()`, `game.resume()` (Task 4)
- Produces: `ui.showPause(visible) → void`

- [ ] **Step 1: 일시정지 버튼과 오버레이 마크업을 추가한다**

`index.html`의 `.hud` 안, 남은 시간 셀 뒤에 추가한다.

```html
        <button class="icon-btn" id="btn-pause" type="button" aria-label="일시정지">❚❚</button>
```

`#live` 문단 **바로 위**에 추가한다.

```html
  <div class="overlay" id="pause-overlay" hidden>
    <div class="overlay__panel" role="dialog" aria-modal="true" aria-labelledby="pause-title">
      <h2 class="title title--sm" id="pause-title">일시정지</h2>
      <p class="muted">준비되면 계속 눌러요.</p>
      <button class="btn btn--primary btn-pulse" id="btn-resume" type="button">계속하기</button>
      <button class="btn btn--ghost" id="btn-quit" type="button">홈으로</button>
    </div>
  </div>
```

- [ ] **Step 2: 스타일을 추가한다**

`styles.css`의 `@media (prefers-reduced-motion: reduce)` 블록 **앞**에 넣는다.

```css
.hud { grid-template-columns: repeat(3, 1fr) auto; }

.icon-btn {
  width: 48px;
  height: 48px;
  display: grid;
  place-items: center;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: var(--surface);
  color: var(--text);
  font-size: 14px;
  letter-spacing: 1px;
}

.overlay {
  position: fixed;
  inset: 0;
  display: grid;
  place-items: center;
  padding: 24px;
  background: rgb(6 8 18 / 78%);
  z-index: 30;
}
.overlay[hidden] { display: none; }
.overlay__panel {
  width: min(100%, 360px);
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  text-align: center;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius);
  box-shadow: var(--shadow);
}
```

- [ ] **Step 3: UI에 `showPause`를 추가한다**

`js/ui.js`의 `els` 객체에 추가한다.

```js
    gameScreen: $('[data-screen="game"]'),
    app: $('#main'),
    skip: $('.skip'),
    pauseOverlay: $('#pause-overlay'),
    btnResume: $('#btn-resume'),
```

`return { ... }` 안, `renderCountdown` 앞에 메서드를 추가한다.

```js
    showPause(visible) {
      els.pauseOverlay.hidden = !visible;
      els.app.inert = visible;
      els.skip.inert = visible;
      if (visible) els.btnResume.focus({ preventScroll: true });
    },
```

- [ ] **Step 4: 앱에 일시정지 로직을 넣는다**

`js/app.js`의 `let frame = 0;` 아래에 추가한다.

```js
let autoPaused = false;
```

`startGame` 아래에 함수를 추가한다.

```js
function openPause() {
  document.querySelector('#btn-quit').textContent = '홈으로';
  ui.showPause(true);
}

function closePause() {
  ui.showPause(false);
  ui.focusStart('game');
}

function togglePause() {
  const state = game.getState();
  if (state.status === 'playing' || state.status === 'feedback' || state.status === 'countdown') {
    if (game.pause()) openPause();
    return;
  }
  if (state.status === 'paused') {
    if (game.resume()) closePause();
  }
}

function quitFromPause() {
  autoPaused = false;
  ui.showPause(false);
  game.abandon();
  renderHome();
  showScreen('home');
}
```

`startGame` 첫 줄(`input = '';` 위)에 `autoPaused = false;`를 추가한다.

`keydown` 리스너 맨 위, `screen !== 'game'` 검사 **앞**에 ESC 처리를 넣는다.

```js
  if (event.key === 'Escape') {
    if (screen === 'game') {
      event.preventDefault();
      togglePause();
    }
    return;
  }
```

버튼 리스너를 추가한다.

```js
document.querySelector('#btn-pause').addEventListener('click', togglePause);
document.querySelector('#btn-resume').addEventListener('click', () => {
  if (game.resume()) closePause();
});
document.querySelector('#btn-quit').addEventListener('click', quitFromPause);
```

부트 코드 근처에 탭 전환 처리를 추가한다.

```js
document.addEventListener('visibilitychange', () => {
  if (screen !== 'game') return;

  if (document.hidden) {
    if (game.pause()) {
      autoPaused = true;
      openPause();
    }
    return;
  }

  if (autoPaused) {
    autoPaused = false;
    if (game.resume()) closePause();
  }
});
```

`quitFromPause`는 Task 10에서 연습 모드 분기를 갖는다. 지금은 항상 홈으로 간다.

- [ ] **Step 5: 브라우저에서 확인한다**

- [ ] `❚❚` 버튼 또는 `Esc`로 일시정지되고, 남은 시간이 멈춘다.
- [ ] `계속하기`를 누르면 남은 시간부터 이어지고, 문제를 다시 풀 수 있다.
- [ ] 일시정지 중에는 키패드·키보드 입력이 먹지 않는다(오버레이가 게임 화면을 `inert`로 만든다).
- [ ] `홈으로`를 누르면 결과 저장 없이 홈으로 돌아간다(진행 중인 판은 버린다).
- [ ] 다른 탭으로 전환하면 자동 일시정지되고, 돌아오면 자동 재개된다.
- [ ] 다른 탭에서 10초를 보내도 타이머가 줄지 않는다.
- [ ] 수동으로 일시정지한 뒤 탭을 전환했다 돌아와도 자동 재개되지 않는다(수동 정지 유지).
- [ ] `Esc`를 다시 누르면 재개된다.

- [ ] **Step 6: 커밋한다**

```bash
git add index.html styles.css js/ui.js js/app.js
git commit -m "feat: add pause and visibility handling"
```

---

### Task 9: 설정 화면

**Files:**
- Modify: `index.html` (설정 버튼 표시, 설정 화면)
- Modify: `styles.css` (설정 폼)
- Modify: `js/ui.js` (`fillSettings`, `readSettingsForm`)
- Modify: `js/app.js` (설정 로드·저장, 어려움 모드, 효과음 토글)

**Interfaces:**
- Consumes: `store.getSettings`, `store.saveSettings` (Task 3), `audio.setEnabled` (Task 7)
- Produces: `ui.fillSettings(settings)`, `ui.readSettingsForm() → { sound, hardMode, practiceOps }`

- [ ] **Step 1: 설정 화면 마크업을 추가한다**

`index.html`에서 `id="btn-settings"` 버튼의 `hidden` 속성을 지운다.

```html
<button class="btn btn--ghost" id="btn-settings" type="button">설정</button>
```

`</main>` 바로 위에 설정 화면을 추가한다.

```html
    <section class="screen screen--settings" data-screen="settings" hidden aria-labelledby="settings-title">
      <div class="panel">
        <h2 class="title title--sm" id="settings-title" tabindex="-1" data-focus>설정</h2>
        <form class="settings" id="settings-form">
          <label class="row">
            <span>효과음</span>
            <input type="checkbox" name="sound">
          </label>
          <label class="row">
            <span>어려움 모드 <small>제한 시간 70%</small></span>
            <input type="checkbox" name="hardMode">
          </label>
          <fieldset class="fieldset">
            <legend>연습 모드 연산</legend>
            <label class="chip"><input type="checkbox" name="ops" value="+" checked> 덧셈</label>
            <label class="chip"><input type="checkbox" name="ops" value="-" checked> 뺄셈</label>
            <label class="chip"><input type="checkbox" name="ops" value="×"> 곱셈</label>
            <label class="chip"><input type="checkbox" name="ops" value="÷"> 나눗셈</label>
          </fieldset>
          <div class="actions">
            <button class="btn btn--primary" type="submit">저장</button>
            <button class="btn btn--ghost" type="button" id="btn-settings-back">홈으로</button>
          </div>
        </form>
      </div>
    </section>
```

- [ ] **Step 2: 설정 스타일을 추가한다**

`styles.css`의 `@media (prefers-reduced-motion: reduce)` 블록 **앞**에 넣는다.

```css
.settings { display: flex; flex-direction: column; gap: 12px; text-align: left; }
.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 16px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 14px;
}
.row small { display: block; color: var(--muted); font-size: 12px; font-weight: 400; }
.row input[type="checkbox"] { width: 26px; height: 26px; accent-color: var(--mint); }

.fieldset {
  margin: 0;
  padding: 12px 14px 14px;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 14px;
}
.fieldset legend { padding: 0 6px; color: var(--muted); font-size: 14px; }
.chip {
  position: relative;
  padding: 9px 14px;
  border: 1px solid var(--line);
  border-radius: 999px;
  font-size: 15px;
}
.chip input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  margin: 0;
  opacity: 0;
  cursor: pointer;
}
.chip:has(input:checked) { border-color: var(--mint); background: rgb(94 224 181 / 14%); }
.chip:focus-within { outline: 3px solid var(--focus); outline-offset: 2px; }
```

- [ ] **Step 3: UI에 설정 읽기/채우기를 추가한다**

`js/ui.js`의 `els` 객체에 추가한다.

```js
    settingsForm: $('#settings-form'),
```

`return { ... }` 끝, `renderResult` 뒤에 메서드를 추가한다.

```js
    fillSettings(settings) {
      const form = els.settingsForm;
      form.elements.sound.checked = settings.sound !== false;
      form.elements.hardMode.checked = settings.hardMode === true;
      for (const input of form.querySelectorAll('input[name="ops"]')) {
        input.checked = settings.practiceOps.includes(input.value);
      }
    },

    readSettingsForm() {
      const form = els.settingsForm;
      const ops = [...form.querySelectorAll('input[name="ops"]:checked')].map((input) => input.value);
      return {
        sound: form.elements.sound.checked,
        hardMode: form.elements.hardMode.checked,
        practiceOps: ops.length ? ops : ['+', '-'],
      };
    },
```

- [ ] **Step 4: 앱에 설정을 연결한다**

`js/app.js`의 `const audio = createAudio();`를 아래로 교체한다.

```js
const settings = store.getSettings();
const audio = createAudio({ enabled: settings.sound });
```

`startGame`의 `game.start({ hardMode: false });`를 아래로 교체한다.

```js
  game.start({ hardMode: settings.hardMode });
```

`startGame` 아래에 설정 함수를 추가한다.

```js
function openSettings() {
  ui.fillSettings(settings);
  showScreen('settings');
}
```

버튼/폼 리스너와 부트 코드를 추가한다.

```js
document.querySelector('#btn-settings').addEventListener('click', openSettings);

document.querySelector('#settings-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const saved = store.saveSettings(ui.readSettingsForm());
  Object.assign(settings, saved);
  audio.setEnabled(saved.sound);
  ui.fillSettings(saved);
  ui.announce('설정을 저장했어요.');
  renderHome();
  showScreen('home');
});

document.querySelector('#btn-settings-back').addEventListener('click', () => {
  renderHome();
  showScreen('home');
});

ui.fillSettings(settings);
```

- [ ] **Step 5: 브라우저에서 확인한다**

- [ ] 설정에서 효과음을 끄고 저장하면 즉시 소리가 나지 않는다. 다시 켜면 난다.
- [ ] 어려움 모드를 켜고 시작하면 레벨 1 제한 시간이 9.5초가 아니라 6.7초(9.5×0.7=6.65 → 6650ms)로 표시된다.
- [ ] 연산 체크를 모두 해제하고 저장해도 기본값(덧셈·뺄셈)으로 복구된다.
- [ ] 설정을 바꾸고 새로고침해도 유지된다.
- [ ] `홈으로`로 나가면 저장하지 않은 변경이 버려진다(다시 들어오면 저장된 값).
- [ ] 설정 화면에서 `저장`을 누르면 홈으로 돌아가고 "설정을 저장했어요"가 스크린리더에 전달된다.

- [ ] **Step 6: 커밋한다**

```bash
git add index.html styles.css js/ui.js js/app.js
git commit -m "feat: add settings screen"
```

---

### Task 10: 연습 모드

**Files:**
- Modify: `index.html` (연습 모드 버튼 표시)
- Modify: `styles.css` (연습 모드에서 타이머 숨김)
- Modify: `js/ui.js` (`setMode`)
- Modify: `js/app.js` (모드별 시작, 결과 저장 분기, 그만하기)

**Interfaces:**
- Consumes: `game.start({ mode, hardMode, ops })`, `game.end()` (Task 4), `store.recordPlay(summary, { ranked })` (Task 3)
- Produces: `ui.setMode(mode)`

- [ ] **Step 1: 연습 모드 버튼을 표시한다**

`index.html`에서 `id="btn-practice"` 버튼의 `hidden` 속성을 지운다.

```html
<button class="btn" id="btn-practice" type="button">연습 모드</button>
```

- [ ] **Step 2: 연습 모드 스타일을 추가한다**

`styles.css`의 `@media (prefers-reduced-motion: reduce)` 블록 **앞**에 넣는다.

```css
.screen--game[data-mode="practice"] .timebar { visibility: hidden; }
```

- [ ] **Step 3: UI에 모드 표시를 추가한다**

`js/ui.js`의 `return { ... }` 안, `showPause` 앞에 메서드를 추가한다.

```js
    setMode(mode) {
      els.gameScreen.dataset.mode = mode;
    },
```

- [ ] **Step 4: 앱에 모드 분기를 넣는다**

`js/app.js`의 `let autoPaused = false;` 아래에 추가한다.

```js
let lastMode = 'arcade';
```

`startGame` 전체를 아래로 교체한다.

```js
function startGame(mode = 'arcade') {
  lastMode = mode;
  autoPaused = false;
  input = '';
  ui.renderAnswer('');
  ui.clearFeedback();
  ui.resetProblem();
  ui.setMode(mode);
  showScreen('game');
  game.start({
    mode,
    hardMode: settings.hardMode,
    ops: mode === 'practice' ? settings.practiceOps : null,
  });
  audio.unlock();
  renderFrame();
}
```

`openPause`를 아래로 교체한다(연습 모드에서는 "그만하기").

```js
function openPause() {
  document.querySelector('#btn-quit').textContent = lastMode === 'practice' ? '그만하기' : '홈으로';
  ui.showPause(true);
}
```

`quitFromPause`를 아래로 교체한다.

```js
function quitFromPause() {
  autoPaused = false;
  ui.showPause(false);
  if (lastMode === 'practice') {
    game.end();
    return;
  }
  game.abandon();
  renderHome();
  showScreen('home');
}
```

`handleEvent`의 `case 'over'`를 아래로 교체한다.

```js
    case 'over': {
      audio.over();
      const ranked = lastMode === 'arcade';
      const result = store.recordPlay(event.summary, { ranked });
      if (!result.saved) {
        ui.setBanner('이 브라우저에서는 기록을 저장할 수 없어요. 이번 판 기록만 남습니다.');
      }
      ui.renderResult({
        summary: event.summary,
        isPersonalBest: result.isPersonalBest,
        best: result.data.highScores[0]?.score ?? 0,
        mode: lastMode,
      });
      showScreen('result');
      break;
    }
```

시작/다시 시작 버튼 리스너를 아래로 교체한다.

```js
document.querySelector('#btn-start').addEventListener('click', () => startGame('arcade'));
document.querySelector('#btn-practice').addEventListener('click', () => startGame('practice'));
document.querySelector('#btn-restart').addEventListener('click', () => startGame(lastMode));
```

- [ ] **Step 5: 브라우저에서 확인한다**

- [ ] 홈의 `연습 모드` → 카운트다운 → 타이머가 `∞`로 표시되고 시간 초과가 없다.
- [ ] 연습 모드에서 틀려도 라이프가 줄지 않고, 콤보만 0이 된다.
- [ ] 일시정지 → `그만하기` → 결과 화면 제목이 "연습 결과"이고 최고 점수 행·배지가 숨겨진다.
- [ ] 연습 모드 결과는 기록 화면의 순위표에 들어가지 않는다. 통계의 판 수는 증가한다.
- [ ] 결과 화면의 `다시 시작`은 연습 모드로 다시 시작한다.
- [ ] 아케이드 모드의 `홈으로`/`다시 시작` 동작은 그대로다.
- [ ] 설정에서 연산을 `×`만 남기고 연습 모드에서 레벨 4 이상까지 진행하면 곱셈만 나온다(레벨 1~3은 난이도 표에 `×`가 없어 덧셈·뺄셈이 나온다).
- [ ] `node --test` 전체 통과(35 tests).

> 연습 모드의 `ops`는 난이도 행에 있는 연산과 교집합을 쓴다. 레벨 1에서 `×`만 고르면 교집합이 비어 기본 연산으로 폴백한다. 이는 의도된 동작이다(레벨이 오르면 `×`가 등장).

- [ ] **Step 6: 커밋한다**

```bash
git add index.html styles.css js/ui.js js/app.js
git commit -m "feat: add practice mode"
```

---

### Task 11: 업데이트 내역 모달

**Files:**
- Create: `js/updates.js`
- Modify: `index.html` (업데이트 버튼, `<dialog>`)
- Modify: `styles.css` (모달)
- Modify: `js/ui.js` (`renderUpdates`)
- Modify: `js/app.js` (모달 열기)

**Interfaces:**
- Consumes: 없음
- Produces: `UPDATES` 배열, `ui.renderUpdates(updates)`

**규칙:** 두 파일은 같은 앱 변경 항목을 유지한다. `docs/UPDATELOG.md`는 새 날짜를 위에 추가하고, `js/updates.js`는 모달에서 "처음부터 지금까지" 읽히도록 오래된 날짜부터 정렬한다. 구현 계획·개발 문서만 바뀐 항목(예: 이 계획 문서 추가)은 앱 모달에 넣지 않는다.

- [ ] **Step 1: 업데이트 데이터를 만든다**

`js/updates.js`:

```js
// docs/UPDATELOG.md와 같은 내용을 유지한다. 오래된 날짜부터 정렬한다.
export const UPDATES = [
  {
    date: '2026-12-07',
    items: [
      '사칙연산 아케이드 첫 버전을 만들었습니다.',
      '무한 모드: 라이프 3개, 레벨 자동 상승, 콤보 점수',
      '연습 모드와 효과음·난이도 설정',
      '최고 점수와 플레이 기록 저장',
    ],
  },
];
```

- [ ] **Step 2: 업데이트 버튼과 모달 마크업을 추가한다**

`index.html`의 홈 화면 `.actions` 안, `.actions__row` 뒤에 추가한다.

```html
          <button class="linkish" id="btn-updates" type="button">업데이트 내역</button>
```

`#live` 문단 **바로 위**에 추가한다.

```html
  <dialog class="dialog" id="updates-dialog" aria-labelledby="updates-title">
    <div class="dialog__body">
      <h2 id="updates-title">업데이트 내역</h2>
      <ol class="updates" id="updates-list"></ol>
    </div>
    <form method="dialog" class="dialog__actions">
      <button class="btn btn--primary" value="close">닫기</button>
    </form>
  </dialog>
```

- [ ] **Step 3: 모달 스타일을 추가한다**

`styles.css`의 `@media (prefers-reduced-motion: reduce)` 블록 **앞**에 넣는다.

```css
.linkish {
  align-self: center;
  padding: 8px;
  border: 0;
  background: none;
  color: var(--muted);
  font-size: 14px;
  text-decoration: underline;
  text-underline-offset: 3px;
}

.dialog {
  width: min(100% - 32px, 440px);
  max-height: 80dvh;
  padding: 0;
  display: flex;
  flex-direction: column;
  border: 1px solid var(--line);
  border-radius: var(--radius);
  background: var(--surface);
  color: var(--text);
}
.dialog::backdrop { background: rgb(6 8 18 / 72%); }
.dialog__body { flex: 1; min-height: 0; padding: 20px 20px 8px; overflow-y: auto; }
.dialog__actions { padding: 12px 20px 20px; }
.dialog h2 { margin: 0 0 14px; font-size: 24px; }

.updates {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.updates__date { margin: 0 0 6px; color: var(--mint); font-size: 14px; font-weight: 800; }
.updates__items { margin: 0; padding-left: 18px; color: var(--muted); font-size: 14px; line-height: 1.6; }
```

- [ ] **Step 4: UI에 업데이트 렌더를 추가한다**

`js/ui.js`의 `els` 객체에 추가한다.

```js
    updatesList: $('#updates-list'),
```

`return { ... }` 끝, `readSettingsForm` 뒤에 메서드를 추가한다.

```js
    renderUpdates(updates) {
      els.updatesList.replaceChildren();

      for (const entry of updates) {
        const item = document.createElement('li');
        const date = document.createElement('p');
        date.className = 'updates__date';
        date.textContent = entry.date;

        const list = document.createElement('ul');
        list.className = 'updates__items';
        for (const text of entry.items) {
          const line = document.createElement('li');
          line.textContent = text;
          list.append(line);
        }

        item.append(date, list);
        els.updatesList.append(item);
      }
    },
```

- [ ] **Step 5: 앱에 모달을 연결한다**

`js/app.js` import에 추가한다.

```js
import { UPDATES } from './updates.js';
```

`const audio = ...` 선언 아래에 추가한다.

```js
const updatesDialog = document.querySelector('#updates-dialog');
```

버튼/모달 리스너와 부트 코드를 추가한다.

```js
document.querySelector('#btn-updates').addEventListener('click', () => {
  updatesDialog.showModal();
});

updatesDialog.addEventListener('click', (event) => {
  if (event.target === updatesDialog) updatesDialog.close();
});

ui.renderUpdates(UPDATES);
```

- [ ] **Step 6: 업데이트 내역을 문서에도 기록한다**

`docs/UPDATELOG.md`의 오늘 날짜 섹션(없으면 새로 만든다)에 `js/updates.js`와 같은 항목을 추가한다. 이미 `## 2026-12-07` 섹션이 있으면 새 섹션을 만들지 말고 그 아래에 덧붙인다.

```md
- 사칙연산 아케이드 첫 버전을 만들었습니다.
- 무한 모드: 라이프 3개, 레벨 자동 상승, 콤보 점수
- 연습 모드와 효과음·난이도 설정
- 최고 점수와 플레이 기록 저장
```

- [ ] **Step 7: 브라우저에서 확인한다**

- [ ] 홈의 `업데이트 내역` → 모달이 열리고 2026-12-07 항목이 보인다.
- [ ] `닫기`, `Esc`, 바깥 영역 클릭으로 닫힌다.
- [ ] 닫은 뒤 포커스가 `업데이트 내역` 버튼으로 돌아온다.
- [ ] 모달이 열린 동안 뒤 화면은 조작되지 않는다(네이티브 `<dialog>`).
- [ ] `docs/UPDATELOG.md`의 앱 변경 항목과 `js/updates.js`의 항목이 같은 문장으로 맞는다.

- [ ] **Step 8: 커밋한다**

```bash
git add js/updates.js index.html styles.css js/ui.js js/app.js docs/UPDATELOG.md
git commit -m "feat: add update history dialog"
```

---

### Task 12: 접근성 마감

**Files:**
- Modify: `styles.css` (강제 색상 모드, 대비)
- Modify: `index.html` (필요 시 레이블 보강)
- Modify: `js/ui.js` / `js/app.js` (발견된 포커스·안내 문제 수정)

**Interfaces:**
- Consumes: 전체 UI
- Produces: 없음 (품질 마감)

- [ ] **Step 1: 강제 색상 모드 스타일을 추가한다**

`styles.css` 맨 끝에 넣는다.

```css
@media (forced-colors: active) {
  .btn,
  .key,
  .icon-btn,
  .hud__cell,
  .card,
  .best,
  .stats__row,
  .row,
  .fieldset,
  .record {
    border: 1px solid CanvasText;
  }
  .timebar__fill { background: Highlight; }
  .btn-pulse { animation: none; }
  .dialog { border: 1px solid CanvasText; }
}
```

- [ ] **Step 2: 키보드만으로 전체 플레이를 확인한다**

브라우저에서 마우스를 쓰지 않고 아래를 수행한다.

- [ ] `Tab`으로 `시작`에 포커스 → `Enter`로 시작.
- [ ] 3·2·1 뒤 숫자 키로 입력, `Backspace`로 지우기, `Enter`로 제출.
- [ ] `Esc`로 일시정지, `Tab`으로 `계속하기`/`홈으로` 이동, `Enter`로 선택.
- [ ] 결과 화면에서 `Tab`으로 `다시 시작`/`홈으로` 이동.
- [ ] 홈에서 `Tab`으로 `기록`, `설정`, `업데이트 내역`에 도달.
- [ ] 모든 포커스에 3px 파란 링이 보인다.
- [ ] 키패드 버튼에 포커스가 있을 때 `Enter`는 그 버튼을 누른다(숫자 입력). 제출은 숫자 키 입력 후 `Enter`로 한다. 이 동작이 헷갈리면 `Esc`로 일시정지 후 재개하면 포커스가 게임 제목으로 돌아간다.

- [ ] **Step 3: 200% 확대와 작은 화면을 확인한다**

- [ ] 브라우저 확대 200%에서 홈·게임·결과·설정·기록 화면에 가로 스크롤이 없다.
- [ ] 320×568 뷰포트에서 키패드가 잘리지 않고 모든 키가 48px 이상이다.
- [ ] 태블릿 가로 화면에서 카드와 키패드가 중앙에 오고 과도하게 늘어나지 않는다.

- [ ] **Step 4: 모션·색·스크린리더를 확인한다**

- [ ] DevTools → Rendering → `prefers-reduced-motion: reduce`에서 카드 흔들림·슬라이드·펄스가 사라지고 색 변화는 유지된다.
- [ ] 정답/오답이 색만이 아니라 텍스트("정답! +n", "정답은 n")로도 구분된다.
- [ ] VoiceOver(macOS) 또는 TalkBack으로 홈 → 게임 → 결과를 한 판 플레이한다. 문제 텍스트, 입력한 답, 정답/오답 안내, 결과 요약이 읽힌다.
- [ ] 타이머 숫자는 라이브 영역이 아니어서 매 프레임 읽히지 않는다.
- [ ] `#live`에 `aria-atomic="true"`가 있고, 안내가 한 문장 단위로 읽힌다.
- [ ] 텍스트 대비를 확인한다: `#f2f4ff`/`#0f1222`, `#a7aedb`/`#0f1222`, `#5ee0b5`/`#1b2040`, `#ffc857`/`#1b2040`, `#ff7a7a`/`#1b2040`이 모두 4.5:1 이상.

- [ ] **Step 5: 발견된 문제를 고치고 커밋한다**

체크리스트에서 실패한 항목이 있으면 해당 CSS/마크업을 고친 뒤 다시 확인한다. 예: 포커스가 보이지 않으면 `:focus-visible` 규칙을, 대비가 부족하면 토큰 색을 조정한다.

```bash
git add index.html styles.css js/ui.js js/app.js
git commit -m "fix: polish keyboard and screen reader accessibility"
```

---

### Task 13: QA·번들·문서

**Files:**
- Create: `README.md`
- Modify: `docs/UPDATELOG.md`
- Modify: `js/updates.js` (UPDATELOG와 동기화)
- Modify: 필요 시 코드/테스트

**Interfaces:**
- Consumes: 전체 앱
- Produces: 배포 가능한 정적 빌드, 사용 문서

- [ ] **Step 1: 전체 테스트를 돌린다**

Run: `node --test`
Expected: PASS (35 tests). 실패가 있으면 고친 뒤 다시 돌린다.

- [ ] **Step 2: 번들 크기를 확인한다**

Run:

```bash
wc -c index.html styles.css js/*.js
cat index.html styles.css js/*.js | wc -c
cat index.html styles.css js/*.js | gzip -c | wc -c
```

Expected: 원본 합계 ≤ 102400 bytes(100KB), gzip ≤ 61440 bytes(60KB).

- [ ] **Step 3: 설계 문서의 수동 체크리스트를 수행한다**

- [ ] 라이프 0에서 결과 화면으로 전환되고 점수가 저장된다.
- [ ] 새로고침 후 최고 점수가 유지된다.
- [ ] 탭 전환 시 타이머가 멈추고 복귀 시 재개된다.
- [ ] 소리를 끈 상태에서 오류가 없다.
- [ ] 모바일 세로 화면에서 키패드가 가려지지 않는다.
- [ ] 10문제마다 레벨이 오르고 제한 시간이 줄어든다.
- [ ] 어려움 모드에서 제한 시간이 70%로 줄어든다.
- [ ] 일시정지 중 새로고침하면 진행 중인 판이 사라지고 기록은 남는다.
- [ ] 연습 모드 기록이 순위표를 오염시키지 않는다.
- [ ] 최고 점수 5개가 넘으면 낮은 점수가 밀려난다.
- [ ] `업데이트 내역` 모달이 `docs/UPDATELOG.md`와 일치한다.

- [ ] **Step 4: 브라우저·기기 호환성을 확인한다**

- [ ] Chrome 최신: 전체 플레이.
- [ ] Safari 최신(가능하면 iOS): 전체 플레이, Web Audio 재생.
- [ ] Firefox 최신: 전체 플레이, `<dialog>` 동작.
- [ ] Edge 최신: 전체 플레이.
- [ ] 시크릿/프라이빗 창에서 저장 실패 배너가 뜨고 게임은 계속된다(브라우저에 따라 localStorage가 동작할 수 있음).

- [ ] **Step 5: README를 만든다**

`README.md`:

````md
# 사칙연산 아케이드

제한 시간 안에 사칙연산을 풀며 콤보를 쌓는 정적 웹 게임입니다. 백엔드, 계정, 외부 라이브러리가 필요 없습니다.

## 실행

```bash
python3 -m http.server 4173
```

브라우저에서 <http://localhost:4173>을 엽니다. ES Modules를 쓰므로 `index.html`을 파일로 직접 열면 동작하지 않습니다.

## 테스트

```bash
node --test
```

## 문서

- 설계: [`arithmetic-arcade.md`](arithmetic-arcade.md)
- 구현 계획: [`docs/IMPLEMENTATION_PLAN.md`](docs/IMPLEMENTATION_PLAN.md)
- 업데이트 내역: [`docs/UPDATELOG.md`](docs/UPDATELOG.md)

## 구성

- `js/generator.js` — 문제 생성 (난이도 표, 중복·사소한 문제 제외)
- `js/scoring.js` — 점수·콤보·제한 시간
- `js/engine.js` — 게임 상태 머신 (카운트다운, 라이프, 레벨, 일시정지)
- `js/storage.js` — localStorage 저장 + 메모리 폴백
- `js/audio.js` — Web Audio 효과음 합성
- `js/updates.js` — 업데이트 내역 데이터 (문서와 동기화)
- `js/ui.js` — DOM 렌더링
- `js/app.js` — 화면 전환·입력·이벤트 연결
````

- [ ] **Step 6: 업데이트 내역을 마무리한다**

Task 11에서 기록한 `## 2026-12-07` 섹션의 앱 첫 버전 항목 아래에 QA·접근성 마무리 항목을 덧붙인다(새 날짜 섹션을 만들지 않는다).

```md
- 키보드·스크린리더·확대 사용자를 위한 접근성 점검을 마쳤습니다.
- Chrome·Safari·Firefox·Edge에서 한 판씩 플레이해 확인했습니다.
```

`js/updates.js`의 2026-12-07 `items` 배열에도 같은 두 줄을 추가해 `docs/UPDATELOG.md`와 맞춘다.

- [ ] **Step 7: 최종 확인 후 커밋한다**

Run: `node --test`
Expected: PASS (35 tests)

```bash
git add -A
git commit -m "docs: add README and release notes"
```

---

## 14. Phase 3 로드맵 (이 계획 범위 밖)

아래 항목은 MVP와 Phase 2가 안정된 뒤 **별도 계획**으로 진행한다. 각 항목은 시작 전에 설계 문서를 갱신한다.

| 항목 | 접근 | 완료 기준 |
| --- | --- | --- |
| PWA 오프라인 | `manifest.webmanifest`, 서비스 워커(정적 파일 캐시), 아이콘 192/512px | 비행기 모드에서 새로고침해도 플레이 가능, 홈 화면 설치 |
| 일일 챌린지 | `createSeededRng(날짜 해시)`로 같은 문제 순서, 하루 1회 순위 기록 | 같은 날 두 기기에서 같은 문제 순서 |
| 2인 로컬 대전 | 한 화면 번갈아 1문제씩, 플레이어별 라이프·점수, 턴 표시 | 두 플레이어 점수가 섞이지 않음 |
| 학부모 주간 리포트 | 날짜별 통계 배열을 저장(v2 마이그레이션), 주간 합계·정답률 그래프 | 저장 데이터 v1 → v2 무손실 마이그레이션 |
| 분수·소수·음수 | `generator`에 연산 종류 추가, 답 입력을 문자열/분수로 확장 | 기존 정수 모드 테스트 유지 |
| 학급 코드 공유 | 결과를 URL 해시로 인코딩(서버 없음), 읽기 전용 요약 화면 | 개인정보 없이 링크만으로 결과 열람 |

## 자체 점검

- **설계 커버리지:** §3.1 MVP 8개 항목은 Task 1~8, §3.2 연습 모드는 Task 10, 설정은 Task 9, §5 화면 4종은 Task 5·6·8·9, §6 저장은 Task 3·6, §7 구조는 파일 지도, §8 접근성은 Task 12, §9 테스트는 Task 1~4·7·13에서 다룬다.
- **의도적 범위 제외:** §3.2의 분수·소수·음수, 2인 대전, 일일 챌린지, PWA, 학부모 리포트는 §14 로드맵으로 미뤘다.
- **설계와 다른 결정 2가지:** (1) 사소한 문제는 "일정 확률"이 아니라 기본적으로 항상 제외한다. (2) 연습 모드 점수는 순위표에 넣지 않고 통계에만 반영한다. 두 결정 모두 이유를 해당 태스크에 적었다.
- **코드 검증:** 이 계획의 순수 로직 스니펫(`generator`, `scoring`, `storage`, `engine`, `audio`)과 테스트는 Node.js 24 임시 워크스페이스에서 `node --test`로 **35개 테스트 통과**를 확인한 뒤 문서에 옮겼다. UI 스니펫은 각 태스크의 브라우저 체크리스트로 검증한다.

