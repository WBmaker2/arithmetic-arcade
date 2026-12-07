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
