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

## 기능

- 무한 모드: 라이프 3개, 레벨 자동 상승, 콤보 점수
- 연습 모드, 오늘의 도전(날짜 시드), 2인 대전
- 음수·소수·분수 모드, 어려움 모드, 연산 선택
- 연산 연습(덧셈·뺄셈·곱셈·나눗셈·세로셈), 난이도 선택, 틀린 문제 복습
- 오답 노트(간격 반복), 연산별 정답률, 학습 목표, 배지, 연속 플레이 기록
- 주간 리포트, 기록 백업(내보내기·가져오기)
- 다크·라이트 테마, 글자 크기, 사운드 테마
- PWA 오프라인 설치, 결과 공유 링크

## 구성

- `js/generator.js` — 문제 생성 (난이도 표, 중복·사소한 문제 제외, 분수·소수·음수)
- `js/answer.js` — 입력한 답 채점 (분수는 약분 무관, 소수는 오차 허용)
- `js/scoring.js` — 점수·콤보·제한 시간
- `js/engine.js` — 게임 상태 머신 (카운트다운, 라이프, 레벨, 일시정지, 대전, 일일)
- `js/storage.js` — localStorage 저장(v2, v1 자동 이전) + 메모리 폴백
- `js/report.js` — 날짜 유틸과 주간 리포트 집계
- `js/audio.js` — Web Audio 효과음 합성
- `js/share.js` — 결과 공유 링크 인코딩
- `js/updates.js` — 업데이트 내역 데이터 (문서와 동기화)
- `js/ui.js` — DOM 렌더링
- `js/app.js` — 화면 전환·입력·이벤트 연결
- `sw.js`, `manifest.webmanifest` — 오프라인 캐시와 설치 정보
