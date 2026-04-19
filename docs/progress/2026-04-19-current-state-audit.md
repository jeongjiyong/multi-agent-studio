# 2026-04-19 현재 구현 상태 감사

_Date: 2026-04-19_

## Context

프로젝트 진행 내용을 빠르게 검토하기 위한 RAG 기반 진행 기록 시스템을
도입하기 전, 코드베이스 전체 구현 수준을 감사했다. 이 노트는 감사
결과를 그대로 색인해 이후 에이전트/개발자가 "현재 어디까지 되어있지?"
를 의미 검색으로 즉시 조회할 수 있게 한다.

## Run Engine

**상태: 부분구현 (70%)** — `apps/api/src/services/run-engine.service.ts`

- DAG 실행이 실제 동작. topological sort 기반 (줄 162-248)
- 노드 타입 지원: start, end, agent, condition, fan_out, fan_in, loop,
  human_gate 모두 switch문으로 구현 (줄 277-310)
- Fan-in/fan-out 병렬 처리: Promise.all 기반 (줄 240-241)
- Human-in-the-loop: Promise 기반 대기, 24시간 타임아웃, DB 상태 전이
  (paused → running) 완전 작동
- **미구현**: BullMQ 큐잉. 현재는 동기 in-process 실행. 프로덕션 이행 시
  워커 분리 필요. trigger.service.ts:6 에 해당 TODO 주석 존재.

## LLM Gateway

**상태: 구현됨 (100%)** — `apps/api/src/services/llm-gateway.service.ts`

- 지원 프로바이더: Anthropic, OpenAI, Google, Ollama, Claude CLI 전부
  실제 작동. provider factory (줄 57-79)
- 폴백 체인 (줄 84-162), 스트리밍 (`chatStream`, 줄 165-178)
- AI SDK 기반 도구 호출 구현되어 있으나 MCP 시스템과의 통합은 미완
- Claude CLI spawn 경로: `apps/api/src/lib/claude-cli.ts:49`

## Agent Worker (BullMQ)

**상태: 없음 (0%)** — `apps/api/src/workers/` 디렉토리 비어 있음

- 현재 모든 에이전트 실행이 주 API 프로세스에서 동기 실행 (run-engine:112)
- 스케줄은 `setInterval` 기반 (trigger.service.ts:59-67)
- 다음 단계: BullMQ worker 분리 + Redis 연동 + Pub/Sub 이벤트

## Tools (도구 실행)

**상태: 부분구현 (40%)** — `apps/api/src/services/tool-executor.service.ts`

| 도구 | 상태 |
|------|------|
| code_execute | 구현 (`Function()` + sandbox, 줄 68-84) |
| http_request | 구현 (fetch, 30s 타임아웃, 줄 42-66) |
| file_read / file_write | **stub만** — 시뮬레이션 응답 (줄 34-36) |
| web_search | **stub만** (줄 32) |
| MCP 도구 | 구현 (`callMCPTool`, 줄 14-24) |

- 샌드박싱: `Function()` eval 수준. Worker Thread / vm context 미적용.
- 개발 프로젝트 실제 수행을 위해선 file_write 실구현 + git 통합 필수.

## Workflow Builder UI

**상태: 구현됨 (100%)** — `apps/web/src/components/workflow-builder/`

- React Flow 기반, 7가지 노드 타입 (start, end, agent, condition,
  humanGate, fanOut, fanIn) — canvas.tsx 줄 33-42
- 저장/실행 버튼이 실제 API 연결 (canvas.tsx 줄 99-131)

## Memory / Knowledge

**상태: 부분구현 (50%)** — pgvector 미연동

- `agent_memory.embedding` 컬럼이 스키마에 주석 처리되어 있음
  (schema.ts:228)
- `knowledge.service.ts:125` 는 `localSimilaritySearch` (TF-IDF 코사인)
  사용 — DB 벡터 인덱스 미활용
- **이번 진행 노트 시스템**은 schema 변경 없이 `metadata.embedding`
  JSONB 필드에 임베딩을 저장 → 초기에는 Node.js에서 cosine 계산,
  추후 pgvector 도입 시 컬럼으로 마이그레이션.

## Git / 파일시스템 통합

**상태: 없음 (0%)**

- 에이전트가 실제 파일 생성/수정 불가 (file_write stub)
- Git 커밋/PR 생성 기능 없음
- 워크스페이스(프로젝트별 작업 디렉토리) 개념 없음
- **개발 프로젝트 실제 수행**을 위해선 이 갭이 가장 크다.

## 외부 연동

**상태: 부분구현 (30%)**

- GitHub/Jira/Slack/CI 통합: 없음
- Webhook 트리거: 구현 (`triggers.routes.ts:10-16`)
- MCP 서버 호출: HTTP 기반 구현 (`lib/mcp-client.ts:46-68`)

## Marketplace / Knowledge / WorkflowChat

**상태: 구현됨**

- Marketplace: `isPublished` 플래그 기반 역할/워크플로우 공유
- Knowledge: 역할·워크플로우 패턴 학습 후 AI 프롬프트에 컨텍스트 주입
- WorkflowChat: Claude CLI로 자연어 → 그래프 자동 생성
  (`workflow-chat.routes.ts:72-109`)

## Next (다음 스프린트 후보 우선순위)

1. **파일시스템 + Git 통합** — file_write 실구현, per-run 워크스페이스
   폴더, git commit/push 도구. 개발 프로젝트 실행의 핵심 갭.
2. **BullMQ 워커 분리** — run-engine을 큐 프로듀서로 전환, worker
   프로세스 추가. 동시 실행/내구성 확보.
3. **pgvector 실제 연동** — `embedding vector(1536)` 컬럼 활성화 +
   ivfflat 인덱스. 현재 JSONB 저장 방식에서 마이그레이션.
4. **web_search 실구현** — 에이전트가 외부 정보 수집 가능해야 리서치
   기반 개발 시나리오 완성.
5. **개발팀 워크플로우 템플릿** — PM → 아키텍트 → FE/BE → QA 기본
   템플릿을 seed로 제공해 "원클릭 팀 구성".

## Status

done — 감사 자체는 완료. 위 5개 Next 항목이 이후 진행 노트의 주제가 됨.
