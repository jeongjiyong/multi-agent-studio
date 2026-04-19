# 2026-04-19 Workflow 목록에서 직접 Run UX 개선 (Option B)

_Date: 2026-04-19_

## Context

게임 개발팀을 시드한 직후 사용자가 "workflows 에서 Edit 를 선택해야
하나?"라고 질문. 기존 UX 는 목록에 Edit · Delete 버튼만 있어, 실행
하려면 편집 캔버스로 들어간 뒤 우측 상단의 `Run ▾` 을 찾아야 했다.
이름 "Edit" 이 실제 의미("열기")와 달라 혼란을 유발.

## Decision

**Option B 채택** — 목록에서 바로 실행 가능하도록 3-버튼 구조로 변경:

| 버튼 | 동작 |
|------|------|
| **Open** | 기존 편집 캔버스로 이동 (이름만 Edit → Open) |
| **Run ▸** | 카드 내부에 인라인 입력 패널을 펼침. 클릭 시 `Cancel` 로 토글 |
| **Delete** | 기존과 동일 |

인라인 패널:
- 레이블 + 설명(게임 브리프 형식 안내)
- 한국어 플레이스홀더 포함 textarea (`autoFocus`)
- 입력 유무에 따라 버튼 라벨 토글: `Start (no input)` ↔ `Start Run`
- 실행 중 에러는 패널 내 빨간 텍스트로 표시
- 성공 시 `/runs/:runId` 로 즉시 라우팅

**대안 A(이름만 Open 으로 변경 + 별도 Run 버튼) 대비** 입력을 캔버스
페이지로 이동 없이 그 자리에서 받을 수 있어 게임팀 실행 시나리오
(브리프만 던지면 됨)에 더 적합.

## Status

done — 구현·검증 완료.

- 파일: [apps/web/src/app/(dashboard)/workflows/page.tsx](apps/web/src/app/(dashboard)/workflows/page.tsx)
- 타입 체크: workflows/page.tsx 에 에러 없음 (기존 canvas.tsx, runs/[runId]/page.tsx 의 pre-existing 에러는 별개 이슈)

### 브라우저 검증 (preview_*)

1. `/login` → `admin@mas.io` 로그인 → `/roles` 로 이동 확인
2. `/workflows` 접속: "Game Dev Team — Browser-first MVP" 카드에
   Open / Run ▸ / Delete 3버튼 렌더링 확인 (snapshot)
3. Run ▸ 클릭 → `aria-expanded=true` 로 전환 + textarea·Start·Cancel
   렌더링 확인 (snapshot)
4. textarea 에 "Pong 게임. 2인 로컬 플레이. 단순하게." 입력 →
   `Start (no input)` → `Start Run` 자동 토글 (eval)
5. `Start Run` 클릭 → 약 3초 후 `/runs/df5d9068-...` 로 라우팅 확인
   (API 가 run 생성 후 router.push 정상 작동)

## Next (별개 이슈로 분리)

- **Run 실행 즉시 Failed 이슈**: UX 흐름으로는 run 생성까지 성공했으나
  Run Monitor 에서 상태가 Failed, "No agent executions yet" 으로 보임.
  seed 된 game-dev 워크플로우를 실행했을 때 run engine 이 첫 agent
  노드(game-director)로 진입하기 전에 실패하는 것으로 보임. 가능성:
  - `claude_cli` provider 가 현재 환경에서 사용 불가 (Claude CLI 미설치
    또는 세션 만료)
  - run-engine 이 settings.targetPlatform 같은 새 설정 키와 호환 문제
  - Start → Director intake 사이 input mapping 이슈
  → 별도 조사/수정 스프린트로 분리. UX 변경 범위 밖.
- 목록 페이지 **Run** 버튼 옆에 "Last run status" 배지 추가 후보.
- 카드 전체 클릭 시 Open 동작하는 접근성 개선.
