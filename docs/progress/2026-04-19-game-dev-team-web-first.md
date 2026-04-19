# 2026-04-19 게임 개발팀 기본 제공 + 플랫폼 결정(웹 우선)

_Date: 2026-04-19_

## Context

사용자 요구: "게임 개발 프로젝트를 수행하는 기본 팀을 제공. 브라우저/
Android/iOS 를 지원하되 어느 플랫폼을 먼저 지원할지 결정해서 진행.
시나리오/디자인이 뛰어나고, 구현 에이전트도 경력이 많은 전문가로
구성."

## Decision

### 1. 플랫폼 — 브라우저(HTML5 Canvas/WebGL) 우선

| 항목 | Web | Android | iOS |
|------|-----|---------|-----|
| 에이전트 자동 검증 | ✅ headless 브라우저 | △ 에뮬레이터 필요 | ✗ Mac+Xcode+기기 |
| 빌드 툴체인 | HTML/JS/CSS | Gradle+Kotlin | Xcode+Swift |
| 배포 비용 | 무료, 즉시 | $25 일회성 | $99/년 + Mac |
| 반복 속도 | hot reload | 에뮬레이터 기동 | 빌드/서명 느림 |

**결정 근거**:
- 에이전트가 **실제로 실행/검증**할 수 있어야 함. file_write 와 headless
  브라우저 결합으로 "코드 작성 → 렌더 확인 → 수정" 루프 자동화 가능.
- 엔진: HTML5 `<canvas>` + 추후 Phaser 3 또는 Three.js. 초기 MVP 는
  순수 canvas + requestAnimationFrame 로 의존성 최소화.
- **이식 경로**: 동일 게임 코드를 Capacitor/TWA 로 Android, Capacitor
  로 iOS 에 래핑 가능. 코드 재사용 80%+.

### 2. 전문가 팀 구성 (9 roles)

| # | 역할 | 책임 | 모델 설정 |
|---|------|------|----------|
| 1 | **Game Director** | 비전·방향, 최종 승인 | temp 0.4 |
| 2 | **Narrative Designer** | 스토리·세계관·대화 | temp 0.8 (창의) |
| 3 | **Game Designer** | 메커닉·레벨·밸런스 | temp 0.6 |
| 4 | **Art Director** | 비주얼 스타일·아트 가이드 (텍스트) | temp 0.7 |
| 5 | **Audio Designer** | BGM/SFX 방향, 오디오 큐 | temp 0.6 |
| 6 | **UX/UI Designer** | 화면 흐름·인터랙션·접근성 | temp 0.5 |
| 7 | **Lead Game Programmer** | 아키텍처·엔진 선택·핵심 루프 | temp 0.2 |
| 8 | **Gameplay Programmer** | 기능 구현·조작 로직 | temp 0.2 |
| 9 | **QA Lead** | 테스트 계획·버그 리포트 | temp 0.3 |

**전문성 강조**: 모든 persona 에 10+ 년 경력, 대표작, 전문 영역 명시.
구현자(7,8)는 "시니어", 크리에이티브(2,3,4)는 온도를 높여 발상 다양성
확보.

### 3. 기본 워크플로우 그래프

```
Start
  │
  ▼
Game Director (컨셉 해석/목표 정의)
  │
  ▼
Fan-Out
  ├─► Narrative Designer
  ├─► Game Designer
  ├─► Art Director
  └─► Audio Designer
        │
        ▼
    Fan-In
        │
        ▼
UX/UI Designer (통합 UX 설계)
  │
  ▼
Lead Game Programmer (기술 설계)
  │
  ▼
Gameplay Programmer (구현)
  │
  ▼
QA Lead (테스트/버그 리포트)
  │
  ▼
Game Director (최종 승인)
  │
  ▼
End
```

## Status

done — 다음 산출물 병합·검증 완료:

- `apps/api/src/db/seed-game-team.ts` — 9 전문가 역할 + 1 워크플로우 시드
- `apps/api/src/index.ts` — 부팅 시 `seedGameDevTeam()` 호출
- **검증**:
  - 서버 부팅 시 "Game team: 9 roles + 1 workflow created" 로그 확인
  - API 조회: `roles` 중 `metadata.team=="game-dev"` 9 건, `workflows` 1 건
  - 워크플로우 그래프: 14 nodes (start · 10 agent · fan_out · fan_in · end),
    16 edges, `settings.targetPlatform="web"`, `isPublished=true`
  - 모든 agent 노드가 실제 roleId 참조 (orphan 0)
  - 서버 재시작 시 재시딩 없음 (idempotency 통과) — 전체 역할 19 유지, 워크플로우 1 유지

## Next

- Phase 2: 웹 게임 개발에 특화된 **도구(tool)** 추가 — `html_preview`
  (게임 HTML 파일을 iframe 렌더), `canvas_screenshot` (결과 스크린샷),
  `js_console_capture` (런타임 에러 수집). 현재는 일반 code_execute 만.
- Phase 3: Android 이식 경로 문서화 — Capacitor 래핑 가이드를 템플릿에
  추가.
- Phase 4: 샘플 게임 프로젝트 (Snake, Pong) 를 워크플로우로 실제
  실행해 e2e 검증.
