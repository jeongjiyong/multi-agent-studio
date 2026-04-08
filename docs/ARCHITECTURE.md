# Multi-Agent Studio: 기술 아키텍처 설계서

> **Version**: 1.0 | **Date**: 2026-04-08 | **Status**: Pre-implementation Planning

---

## 1. 기술 스택 선정

### 1.1 스택 요약

| Layer | Technology | 선정 근거 |
|-------|-----------|----------|
| **Frontend** | Next.js 15 (App Router) + React 19 + TypeScript | SSR 지원, 대형 에코시스템, 우수한 DX |
| **UI Components** | shadcn/ui + Tailwind CSS 4 | 비스타일드, 조합 가능, 접근성 우수 |
| **Visual Editor** | React Flow (xyflow) v12 | 업계 표준 노드 그래프 라이브러리, 풍부한 커스터마이징 |
| **State Management** | Zustand + TanStack Query v5 | 클라이언트(Zustand) + 서버 상태(TanStack Query) 분리 |
| **Backend** | Node.js + Hono | 초고속, 경량, TypeScript 네이티브, 멀티 런타임 지원 |
| **WebSocket** | Hono WebSocket + Redis Pub/Sub | 실시간 이벤트 스트리밍 |
| **Database** | PostgreSQL 16 | 강력한 JSONB, 우수한 인덱싱, 검증된 안정성 |
| **ORM** | Drizzle ORM | 타입 안전, 경량, PostgreSQL 특화, SQL-like 문법 |
| **Vector Store** | pgvector extension | 아키텍처 단순화 — PostgreSQL 내 벡터 검색 |
| **Cache / Pub-Sub** | Redis 7 (Valkey) | 실시간 이벤트 분배, 캐싱, Rate Limiting, 큐 백킹 |
| **Job Queue** | BullMQ (on Redis) | 신뢰성 있는 잡 처리, 재시도, 스케줄링 |
| **LLM Gateway** | Vercel AI SDK (커스텀 래퍼) | 멀티 프로바이더 통합 스트리밍 API, 도구 호출, TypeScript 네이티브 |
| **Auth** | Better Auth (self-hosted) | 오픈소스, 조직/팀 지원, Node.js용 풀 피처 인증 |
| **File Storage** | S3 호환 (개발: MinIO, 운영: AWS S3) | 아티팩트 및 로그 저장 |
| **Containerization** | Docker + Docker Compose (개발), Kubernetes (운영) | 일관된 환경, 스케일 가능 |
| **Monorepo** | Turborepo + pnpm workspaces | 빠른 빌드, 의존성 관리, 패키지 공유 |
| **Testing** | Vitest + Playwright | 단위/통합(Vitest), E2E(Playwright) |

### 1.2 대안 비교 및 선정 근거

#### Hono vs Express/Fastify
- **Hono**: Express 대비 3-5x 빠름, 빌트인 TypeScript, Web Standard API 기반으로 Node/Bun/Deno/Edge 모두 지원
- Express는 레거시, Fastify는 좋지만 Hono의 이식성과 미들웨어 체이닝이 더 유리

#### Vercel AI SDK vs LiteLLM (Python)
- 전체 스택이 TypeScript이므로 Vercel AI SDK가 코드베이스 통일성 유지
- LiteLLM은 Python 사이드카 서비스 + 크로스 언어 통신 필요
- Vercel AI SDK는 OpenAI, Anthropic, Google, Ollama, Azure 모두 지원, 스트리밍/도구호출/구조화출력 네이티브

#### PostgreSQL + pgvector vs 별도 벡터 DB
- Pinecone/Qdrant 별도 운영 시 인프라 복잡도 증가
- pgvector는 예상 규모(수백만 임베딩)에서 충분한 성능
- 단일 DB로 운영 복잡도 최소화

#### BullMQ vs Temporal
- Temporal은 더 강한 내구성 보장이나, 별도 서버 클러스터 필요 (운영 복잡도 높음)
- BullMQ on Redis는 MVP 규모에서 충분한 신뢰성 (재시도, 지연, 우선순위)
- Run Engine을 서비스 인터페이스 뒤에 추상화하여 Phase 3에서 Temporal 전환 가능

#### Drizzle vs Prisma
- Drizzle: 낮은 오버헤드, 예측 가능한 SQL 생성, PostgreSQL 특화 기능 더 잘 지원
- Prisma: 더 큰 커뮤니티이나 타입 생성 시 빌드 단계 필요, 런타임 오버헤드

---

## 2. 시스템 아키텍처

### 2.1 전체 아키텍처 다이어그램

```
                            ┌───────────────────────┐
                            │   Next.js Frontend     │
                            │  (App Router + SSR)    │
                            └───────────┬───────────┘
                                        │
                               HTTPS / WSS
                                        │
                  ┌─────────────────────┴──────────────────────┐
                  │              API Gateway (Hono)              │
                  │     REST + WebSocket + Auth Middleware       │
                  └──┬──────┬──────┬──────┬──────┬─────────────┘
                     │      │      │      │      │
            ┌────────┤  ┌───┤  ┌───┤  ┌───┤  ┌───┤
            ▼        │  ▼   │  ▼   │  ▼   │  ▼   │
     ┌──────────┐ ┌──┴──┐ ┌┴────┐ ┌┴────┐ ┌┴─────────┐
     │  Role    │ │Work-│ │ Run │ │Tool │ │   LLM    │
     │ Service  │ │flow │ │Eng- │ │Serv-│ │ Gateway  │
     │          │ │Serv-│ │ine  │ │ice  │ │          │
     └──────────┘ │ice  │ └──┬──┘ └─────┘ └────┬─────┘
                  └─────┘    │                   │
                        ┌────┴─────┐     ┌──────┴───────┐
                        │  BullMQ  │     │  Providers   │
                        │ Job Queue│     │  ┌─────────┐ │
                        └────┬─────┘     │  │ OpenAI  │ │
                             │           │  │Anthropic│ │
                        ┌────┴─────┐     │  │ Google  │ │
                        │  Agent   │     │  │ Ollama  │ │
                        │ Workers  │     │  │ Custom  │ │
                        │  (pool)  │     │  └─────────┘ │
                        └────┬─────┘     └──────────────┘
                             │
              ┌──────┬───────┼───────┬──────┐
              ▼      ▼       ▼       ▼      ▼
         ┌────────┐ ┌─────┐ ┌─────┐ ┌───────────┐
         │Postgres│ │Redis│ │ S3  │ │  pgvector  │
         │  (DB)  │ │     │ │Store│ │ (in Pg)    │
         └────────┘ └─────┘ └─────┘ └───────────┘
```

### 2.2 서비스 설명

| 서비스 | 책임 |
|--------|------|
| **API Gateway (Hono)** | 단일 진입점. REST, WebSocket, 인증 미들웨어, Rate Limiting, 요청 라우팅. MVP에서 모든 서비스는 모놀리스 내 인프로세스 모듈. |
| **Role Service** | Role 정의 CRUD, 버저닝, 검증, 샌드박스 테스트. |
| **Workflow Service** | Workflow 정의 CRUD, DAG 검증 (순환 감지, 연결성 체크), 버전 관리, import/export. |
| **Run Engine** | 오케스트레이터. 워크플로우 실행 시작 시 DAG를 읽고, 실행 계획 생성, BullMQ에 에이전트 잡 큐잉, 상태 전이 관리, 조건 라우팅, Fan-Out/Fan-In, HITL 일시중지 처리. |
| **Agent Workers** | BullMQ 워커 프로세스. 에이전트 실행 잡을 픽업하여 역할 설정으로 에이전트 인스턴스화, LLM Gateway 호출, 도구 실행, 대화 턴 관리, 결과를 DB에 기록, Redis Pub/Sub으로 이벤트 발행. |
| **Tool Service** | 도구 레지스트리, 도구 실행 샌드박스, MCP 클라이언트 통합. |
| **LLM Gateway** | Vercel AI SDK 래퍼. 모델 라우팅, API 키 관리, 폴백 체인, 스트리밍, 비용 계산, 토큰 카운팅. |

### 2.3 데이터 흐름

```
사용자가 워크플로우 실행 → API Gateway → Run Engine
  → DAG 파싱 → 시작 노드 식별
  → BullMQ에 Agent 잡 큐잉 { runId, nodeId, roleId, input, context }
  → Agent Worker가 잡 픽업
    → RoleDefinition 로드
    → LLM 메시지 배열 구성 (system prompt + context + input)
    → LLM Gateway 호출 (스트리밍)
    → 응답 처리:
      - tool_call → Tool Service 실행 → 결과 추가 → LLM 재호출
      - text → 행동 규칙 검증 → 출력 스키마 검증
      - escalation → 에스컬레이션 메시지 발행
    → AgentExecution 레코드에 출력 기록
    → Redis Pub/Sub으로 완료 이벤트 발행
  → Run Engine이 완료 이벤트 수신
    → 아웃고잉 엣지 평가 (조건 체크)
    → 다음 실행 가능 노드 큐잉
  → 모든 터미널 노드 완료 → WorkflowRun 완료 처리
```

---

## 3. 데이터베이스 설계

### 3.1 인덱스 전략

```sql
-- 성능 핵심 인덱스
CREATE INDEX idx_workflow_runs_status
  ON workflow_runs(workflow_id, status);

CREATE INDEX idx_workflow_runs_created
  ON workflow_runs(created_at DESC);

CREATE INDEX idx_agent_executions_run
  ON agent_executions(run_id, status);

CREATE INDEX idx_agent_messages_run
  ON agent_messages(run_id, created_at);

CREATE INDEX idx_role_definitions_project
  ON role_definitions(project_id, is_published);

CREATE INDEX idx_workflow_definitions_project
  ON workflow_definitions(project_id, is_published);

-- JSONB 인덱스 (그래프 구조 내 쿼리)
CREATE INDEX idx_workflow_graph
  ON workflow_definitions USING GIN(graph);

-- 벡터 인덱스 (시맨틱 메모리)
CREATE INDEX idx_memory_embedding
  ON agent_memory USING ivfflat(embedding vector_cosine_ops)
  WITH (lists = 100);
```

### 3.2 마이그레이션 전략

- Drizzle Kit의 `drizzle-kit generate` / `drizzle-kit migrate` 사용
- 마이그레이션 파일은 `apps/api/src/db/migrations/` 에 저장
- CI에서 마이그레이션 자동 적용 (staging → production)
- 롤백 스크립트 항상 함께 작성

---

## 4. Agent 실행 모델

### 4.1 실행 생명주기

```
┌──────────────────────────────────────────────────────────────┐
│                  Agent Execution Lifecycle                     │
│                                                               │
│  1. Run Engine: DAG에서 다음 실행 가능 노드 식별               │
│  2. BullMQ에 잡 큐잉:                                         │
│     { runId, nodeId, roleId, input, context }                 │
│                                                               │
│  3. Agent Worker가 잡 픽업:                                    │
│     a. RoleDefinition 로드                                    │
│        (persona, system_prompt, model_config, tools, rules)   │
│     b. LLM 메시지 배열 구성:                                   │
│        - system: 렌더링된 system_prompt (변수 바인딩)           │
│        - context: 관련 공유 컨텍스트, 입력 데이터               │
│        - conversation: 멀티턴 에이전트의 이전 턴               │
│     c. LLM Gateway 스트리밍 호출                               │
│     d. 응답 처리:                                              │
│        ┌─ tool_call → Tool Service 실행 → 결과 추가 → (c)로   │
│        ├─ text → 행동 규칙 체크 → 출력 스키마 검증             │
│        └─ escalation 트리거 매칭 → 에스컬레이션 메시지 발행    │
│     e. AgentExecution 레코드에 출력 기록                       │
│     f. Redis로 완료 이벤트 발행                                │
│                                                               │
│  4. Run Engine: 완료 이벤트 수신                               │
│     a. 완료 노드의 아웃고잉 엣지 평가                          │
│     b. 조건부 엣지: 에이전트 출력에 대해 조건 평가             │
│     c. Fan-In 노드: 모든 인커밍 에이전트 완료 확인             │
│     d. 다음 실행 가능 노드 큐잉 (2번으로)                     │
│                                                               │
│  5. 모든 터미널 노드 완료: WorkflowRun → completed            │
└──────────────────────────────────────────────────────────────┘
```

### 4.2 격리 모델

- 각 에이전트 실행은 **상태 비저장 잡(stateless job)**
- 에이전트는 프로세스 메모리를 공유하지 않음
- 모든 공유 상태는 DB(`workflow_runs.context`)와 메시지 패싱(`agent_messages` + Redis Pub/Sub)을 통해 전달
- 워커 크래시 시 복구 가능 — BullMQ가 실패한 잡을 자동으로 재큐잉

### 4.3 멀티턴 에이전트

일부 에이전트는 단일 실행 내에서 여러 LLM 호출이 필요 (예: 도구 사용 루프):

```
Agent Worker 내부:
  while (not done && iteration < max_iterations) {
    response = await llmGateway.call(messages)
    if (response.toolCalls) {
      for (toolCall of response.toolCalls) {
        result = await toolService.execute(toolCall)
        messages.push({ role: 'tool', content: result })
      }
    } else {
      done = true
      output = response.content
    }
    iteration++
  }
```

- 단일 BullMQ 잡 내에서 내부적으로 처리
- 무한 루프 방지를 위한 최대 반복 횟수 설정 가능 (기본값: 10)

---

## 5. Workflow Engine 설계

### 5.1 DAG 실행 알고리즘

```typescript
async function executeWorkflow(run: WorkflowRun) {
  const dag = parseGraph(run.workflow.graph)
  const readyQueue = dag.getNodesWithNoIncomingEdges() // start 노드들
  const completedNodes = new Map<string, NodeOutput>()
  const runningNodes = new Set<string>()

  while (readyQueue.length > 0 || runningNodes.size > 0) {
    // 준비된 모든 노드를 BullMQ 잡으로 큐잉
    for (const node of readyQueue.splice(0)) {
      const input = resolveInput(node, dag, completedNodes)
      await enqueueAgentJob(run, node, input)
      runningNodes.add(node.id)
    }

    // 노드 완료 이벤트 대기 (Redis subscription)
    const completed = await waitForCompletion()
    runningNodes.delete(completed.nodeId)
    completedNodes.set(completed.nodeId, completed.output)

    // 후속 노드 평가
    for (const edge of dag.getOutgoingEdges(completed.nodeId)) {
      // 조건부 엣지 필터링
      if (edge.condition && !evaluate(edge.condition, completed.output)) {
        continue
      }

      const target = edge.targetNode

      switch (target.type) {
        case 'fan_in':
          // 모든 인커밍 노드가 완료될 때까지 대기
          if (!allIncomingComplete(target, dag, completedNodes)) continue
          readyQueue.push(target)
          break

        case 'human_gate':
          // 일시중지: WebSocket 이벤트 발행, 사람 입력 대기
          await pauseForHumanInput(run, target)
          break

        case 'loop':
          // 루프 조건 평가
          if (evaluateLoopCondition(target, completed.output)) {
            readyQueue.push(...dag.getLoopBodyNodes(target))
          } else {
            readyQueue.push(dag.getLoopExitNode(target))
          }
          break

        case 'condition':
          // 조건 평가 후 매칭 브랜치로 라우팅
          const branch = evaluateCondition(target, completed.output)
          readyQueue.push(branch.targetNode)
          break

        default:
          readyQueue.push(target)
      }
    }
  }

  // 모든 노드 완료: 워크플로우 완료 처리
  await markRunCompleted(run, collectFinalOutput(completedNodes, dag))
}
```

### 5.2 노드 타입 명세

| 노드 타입 | 동작 | 설정 옵션 |
|-----------|------|----------|
| `start` | 진입점. 워크플로우 입력을 후속 노드에 전달 | `input_schema` |
| `end` | 종료점. 출력을 워크플로우 결과로 수집 | `output_mapping` |
| `agent` | 할당된 역할로 에이전트 실행, 출력을 다운스트림 전달 | `role_id`, `input_mapping`, `timeout` |
| `condition` | 입력에 대해 표현식 평가, N개 브랜치 중 하나로 라우팅 | `conditions: [{ expression, target }]` |
| `human_gate` | 워크플로우 일시중지, WebSocket 이벤트 발행, 사람 입력 시 재개 | `prompt`, `options`, `timeout` |
| `fan_out` | 입력을 모든 후속 노드에 복제 (병렬 실행) | `max_parallel` |
| `fan_in` | 모든 선행 노드 완료 대기, 출력 병합 | `merge_strategy: 'array' \| 'object' \| 'first_wins'` |
| `loop` | 탈출 조건 충족 또는 최대 반복까지 서브그래프 재실행 | `condition`, `max_iterations`, `body_nodes` |
| `tool_call` | LLM 없이 직접 도구 호출 (데이터 변환용) | `tool_id`, `input_mapping` |
| `sub_workflow` | 다른 워크플로우 정의를 중첩 실행으로 호출 | `workflow_id`, `input_mapping` |

### 5.3 에러 처리

각 노드는 설정 가능한 재시도 정책을 가짐:

```typescript
interface RetryPolicy {
  maxRetries: number          // 기본값: 3
  backoffStrategy: 'fixed' | 'exponential'
  initialDelay: number        // ms
  maxDelay: number            // ms
}
```

최종 실패 시 동작 옵션:
1. **fail**: 워크플로우를 실패로 마킹 (기본값)
2. **route**: 지정된 에러 핸들러 노드로 라우팅
3. **pause**: 사람 개입을 위해 일시중지

---

## 6. LLM Gateway 설계

### 6.1 아키텍처

```
LLM Gateway
│
├── ProviderRegistry
│   ├── OpenAIProvider       (gpt-4o, gpt-4o-mini, o3, ...)
│   ├── AnthropicProvider    (claude-sonnet-4, claude-opus-4, ...)
│   ├── GoogleProvider       (gemini-2.5-pro, gemini-2.5-flash, ...)
│   ├── OllamaProvider      (llama3, mistral, codellama, ...)
│   └── CustomProvider       (OpenAI 호환 엔드포인트)
│
├── Router
│   ├── ModelResolver:       role.model_config → provider + model
│   ├── FallbackChain:       [primary, secondary, tertiary] per model
│   └── ContextRouter:       컨텍스트 길이에 따라 자동 모델 선택
│
├── Middleware Pipeline
│   ├── RateLimiter:         프로바이더별 토큰 버킷 (Redis 기반)
│   ├── CostCalculator:      토큰 카운팅 + 가격표 조회
│   ├── RequestLogger:       디버깅용 모든 요청 로깅
│   ├── GuardrailCheck:      전/후 콘텐츠 필터링
│   └── CacheLayer:          동일 프롬프트 시맨틱 캐시 (옵션)
│
└── StreamManager
    ├── 통합 스트리밍 인터페이스 (AsyncIterable<TextChunk>)
    ├── 도구 호출 감지 및 라우팅
    └── 스트리밍 중 토큰 카운팅
```

### 6.2 통합 호출 인터페이스

```typescript
// 요청
interface LLMRequest {
  model: string              // "anthropic:claude-sonnet-4", "openai:gpt-4o"
  messages: Message[]
  tools?: ToolDefinition[]
  temperature?: number
  maxTokens?: number
  responseFormat?: 'text' | 'json'
  jsonSchema?: object        // 구조화된 출력용
}

// 응답
interface LLMResponse {
  content: string
  toolCalls?: ToolCall[]
  usage: {
    promptTokens: number
    completionTokens: number
    totalTokens: number
  }
  cost: { usd: number }
  model: string              // 실제 사용된 모델 (폴백 시 다를 수 있음)
  provider: string
  latencyMs: number
  finishReason: 'stop' | 'tool_calls' | 'length' | 'content_filter'
}
```

### 6.3 폴백 로직

```
Primary (anthropic:claude-sonnet-4)
  │ HTTP 429/500/503/timeout
  ▼
Secondary (openai:gpt-4o) [지수 백오프]
  │ 실패
  ▼
Tertiary (google:gemini-2.5-pro)
  │ 모든 프로바이더 실패
  ▼
에이전트 워커에 에러 반환 → 노드 재시도 정책 트리거
```

### 6.4 비용 추적

- 각 프로바이더 어댑터가 토큰 수를 보고
- Gateway가 모델별 가격표(`LLMProviderConfig.models`)를 참조하여 비용 계산
- `AgentExecution.cost_usd`와 `WorkflowRun.cost_usd` 모두에 누적
- 예산 알림: 각 호출 후 확인

```typescript
// 모델별 가격표 (예시)
const PRICING = {
  'anthropic:claude-sonnet-4': {
    input: 3.0 / 1_000_000,    // $3 per 1M input tokens
    output: 15.0 / 1_000_000,  // $15 per 1M output tokens
  },
  'openai:gpt-4o': {
    input: 2.5 / 1_000_000,
    output: 10.0 / 1_000_000,
  },
  // ...
}
```

---

## 7. 통신 프로토콜 설계

### 7.1 메시지 타입 및 패턴

```typescript
// Direct: Agent A → Agent B
{
  channel: "direct",
  type: "data",
  sender: "agent-exec-uuid-a",
  receiver: "agent-exec-uuid-b",
  payload: { key: "value" }
}

// Broadcast: Coordinator → 모든 에이전트
{
  channel: "broadcast",
  type: "request",
  sender: "agent-exec-uuid-coordinator",
  receiver: null,
  payload: { instruction: "Report your findings" }
}

// Pub/Sub: 토픽에 발행
{
  channel: "topic:error-reports",
  type: "data",
  sender: "agent-exec-uuid-x",
  receiver: null,
  payload: { error: "...", context: "..." }
}

// Escalation: 에이전트 → 감독자
{
  channel: "escalation",
  type: "escalation",
  sender: "agent-exec-uuid-worker",
  receiver: "agent-exec-uuid-supervisor",
  payload: { reason: "low_confidence", confidence: 0.3, question: "..." }
}

// Negotiation: 제안/대안/수락/거절
{
  channel: "negotiation:budget-allocation",
  type: "proposal",  // → "counter", "accept", "reject"
  sender: "agent-exec-uuid-a",
  receiver: "agent-exec-uuid-b",
  payload: { proposal: { ... }, round: 1 }
}
```

### 7.2 구현 방식

- 메시지는 `agent_messages` 테이블에 **영구 저장** (감사/리플레이용)
- 동시에 Redis Pub/Sub 채널로 **실시간 전달** (에이전트 워커 구독)
- 메시지 수신이 필요한 에이전트 워커는 자신의 에이전트별 Redis 채널 구독
- Run Engine도 에스컬레이션/협상 이벤트를 모니터링하기 위해 구독

---

## 8. 보안 모델

### 8.1 인증 & 인가

| 항목 | 구현 |
|------|------|
| **인증** | Better Auth (이메일/비밀번호 + OAuth 프로바이더) |
| **조직 RBAC** | Owner, Admin, Editor, Viewer 4단계 |
| **API 인증** | 프로그래밍 접근용 스코프 기반 API 키 |
| **토큰** | JWT (Access: 15분, Refresh: 7일) |

### 8.2 도구 샌드박싱

```
┌──────────────────────────────────┐
│     Tool Execution Sandbox       │
│                                  │
│  ┌─ Node.js Worker Thread ────┐  │
│  │  vm Context Isolation      │  │
│  │                            │  │
│  │  네트워크: 도메인 허용목록  │  │
│  │  타임아웃: 30s (설정 가능)  │  │
│  │  메모리: Worker Thread 제한 │  │
│  │  파일시스템: 읽기전용       │  │
│  └────────────────────────────┘  │
└──────────────────────────────────┘
```

### 8.3 API 키 관리

- LLM 프로바이더 API 키: **AES-256-GCM** 으로 암호화 저장
- 암호화 키: 환경 변수 (운영환경에서는 KMS)
- API 응답에 키 값 절대 포함하지 않음 (prefix만 표시)
- 서버 사이드 전용: API 키는 절대 프론트엔드로 전송하지 않음

### 8.4 데이터 격리

- 모든 쿼리는 `organization_id` 로 스코핑 (ORM 미들웨어 레벨에서 강제)
- 워크플로우 실행은 다른 조직의 데이터에 접근 불가
- 에이전트 실행은 역할에 할당되지 않은 도구에 접근 불가

---

## 9. 확장성 전략

### Phase 1 (MVP): 모놀리식

```
단일 Node.js 애플리케이션
├── API 서버 (Hono)
├── Agent Workers (BullMQ, 동일 프로세스 또는 별도 프로세스)
├── PostgreSQL (관리형 서비스)
└── Redis (관리형 서비스)

처리 용량: ~50 동시 워크플로우 실행
```

### Phase 2: 수평 확장

```
┌─ API 서버 (N replicas) ──────────────────┐
│                                           │
├─ Agent Workers (독립 프로세스, 수평 확장) ──┤
│  └─ 컨테이너 레플리카로 확장              │
│                                           │
├─ Redis Cluster (Pub/Sub + Queue 안정성) ──┤
│                                           │
├─ PostgreSQL Read Replicas ────────────────┤
│  └─ 대시보드/모니터링 쿼리용              │
│                                           │
└─ S3 (대용량 에이전트 출력, 로그) ──────────┘
   └─ JSONB → S3 참조로 전환
```

### Phase 3: 대규모

```
├─ Temporal (BullMQ 대체, 내구성 있는 실행)
├─ BullMQ 큐 조직별 샤딩 (격리)
├─ PgBouncer (DB 커넥션 풀링)
├─ CDN (프론트엔드 정적 자산)
├─ Read Model DB (CQRS, 분석 대시보드용)
└─ Kubernetes HPA (워크로드 기반 자동 스케일링)
```

---

## 10. 프로젝트 구조

```
multi-agent-studio/
│
├── package.json                          # 루트 워크스페이스 설정
├── pnpm-workspace.yaml                  # pnpm 워크스페이스 정의
├── turbo.json                           # Turborepo 파이프라인 설정
├── docker-compose.yml                   # 로컬 개발: Postgres, Redis, MinIO
├── .env.example
├── .gitignore
│
├── apps/
│   ├── web/                             # ━━━ Next.js 프론트엔드 ━━━
│   │   ├── package.json
│   │   ├── next.config.ts
│   │   ├── tailwind.config.ts
│   │   ├── tsconfig.json
│   │   └── src/
│   │       ├── app/                     # Next.js App Router
│   │       │   ├── layout.tsx
│   │       │   ├── page.tsx             # 대시보드 홈
│   │       │   ├── (auth)/
│   │       │   │   ├── login/page.tsx
│   │       │   │   └── register/page.tsx
│   │       │   └── (dashboard)/
│   │       │       ├── layout.tsx       # 사이드바 + 내비게이션
│   │       │       ├── roles/
│   │       │       │   ├── page.tsx     # 역할 목록
│   │       │       │   ├── [roleId]/page.tsx    # 역할 디자이너
│   │       │       │   └── new/page.tsx
│   │       │       ├── workflows/
│   │       │       │   ├── page.tsx     # 워크플로우 목록
│   │       │       │   └── [workflowId]/
│   │       │       │       ├── page.tsx # 비주얼 워크플로우 빌더
│   │       │       │       └── runs/page.tsx
│   │       │       ├── runs/
│   │       │       │   └── [runId]/page.tsx     # 실행 모니터
│   │       │       ├── tools/
│   │       │       │   └── page.tsx     # 도구 카탈로그
│   │       │       ├── monitoring/
│   │       │       │   └── page.tsx     # 모니터링 대시보드
│   │       │       └── settings/
│   │       │           └── page.tsx     # 조직 설정, LLM 프로바이더, API 키
│   │       ├── components/
│   │       │   ├── ui/                  # shadcn/ui 컴포넌트
│   │       │   ├── role-designer/
│   │       │   │   ├── role-form.tsx
│   │       │   │   ├── persona-tab.tsx
│   │       │   │   ├── prompt-editor.tsx
│   │       │   │   ├── model-config-tab.tsx
│   │       │   │   ├── tools-tab.tsx
│   │       │   │   ├── rules-tab.tsx
│   │       │   │   ├── output-schema-tab.tsx
│   │       │   │   └── sandbox-chat.tsx
│   │       │   ├── workflow-builder/
│   │       │   │   ├── canvas.tsx       # React Flow 캔버스
│   │       │   │   ├── node-palette.tsx
│   │       │   │   ├── nodes/           # 커스텀 노드 컴포넌트
│   │       │   │   │   ├── agent-node.tsx
│   │       │   │   │   ├── condition-node.tsx
│   │       │   │   │   ├── human-gate-node.tsx
│   │       │   │   │   ├── fan-out-node.tsx
│   │       │   │   │   ├── fan-in-node.tsx
│   │       │   │   │   ├── loop-node.tsx
│   │       │   │   │   ├── start-node.tsx
│   │       │   │   │   └── end-node.tsx
│   │       │   │   ├── edges/
│   │       │   │   │   └── conditional-edge.tsx
│   │       │   │   └── panels/
│   │       │   │       ├── node-config-panel.tsx
│   │       │   │       ├── variables-panel.tsx
│   │       │   │       └── trigger-panel.tsx
│   │       │   ├── run-monitor/
│   │       │   │   ├── live-dag.tsx
│   │       │   │   ├── agent-detail-panel.tsx
│   │       │   │   ├── message-timeline.tsx
│   │       │   │   └── cot-viewer.tsx
│   │       │   └── monitoring/
│   │       │       ├── kpi-cards.tsx
│   │       │       ├── cost-chart.tsx
│   │       │       └── run-table.tsx
│   │       ├── hooks/
│   │       │   ├── use-websocket.ts
│   │       │   ├── use-workflow-editor.ts   # Zustand 스토어
│   │       │   └── use-role-editor.ts
│   │       ├── lib/
│   │       │   ├── api-client.ts        # TanStack Query + fetch 래퍼
│   │       │   ├── ws-client.ts         # WebSocket 클라이언트
│   │       │   └── utils.ts
│   │       └── types/
│   │           └── index.ts
│   │
│   └── api/                             # ━━━ Hono 백엔드 ━━━
│       ├── package.json
│       ├── tsconfig.json
│       └── src/
│           ├── index.ts                 # 엔트리포인트
│           ├── app.ts                   # Hono 앱 + 미들웨어 설정
│           ├── middleware/
│           │   ├── auth.ts              # JWT 검증
│           │   ├── org-scope.ts         # 조직 스코핑
│           │   ├── rate-limit.ts
│           │   ├── error-handler.ts
│           │   └── cors.ts
│           ├── routes/
│           │   ├── auth.routes.ts
│           │   ├── organizations.routes.ts
│           │   ├── projects.routes.ts
│           │   ├── roles.routes.ts
│           │   ├── workflows.routes.ts
│           │   ├── runs.routes.ts
│           │   ├── tools.routes.ts
│           │   ├── llm-providers.routes.ts
│           │   ├── api-keys.routes.ts
│           │   └── ws.routes.ts         # WebSocket 업그레이드 + 채널 관리
│           ├── services/
│           │   ├── role.service.ts
│           │   ├── workflow.service.ts
│           │   ├── run-engine.service.ts    # ★ DAG 오케스트레이터
│           │   ├── agent-worker.service.ts  # ★ 에이전트 실행 로직
│           │   ├── tool-executor.service.ts
│           │   ├── llm-gateway.service.ts   # ★ 멀티 프로바이더 LLM 게이트웨이
│           │   ├── message.service.ts       # 에이전트 간 메시징
│           │   ├── memory.service.ts        # 벡터 메모리
│           │   ├── cost.service.ts
│           │   └── notification.service.ts
│           ├── workers/
│           │   ├── agent.worker.ts          # BullMQ 워커 프로세스 엔트리
│           │   └── scheduler.worker.ts      # Cron 트리거 워크플로우
│           ├── db/
│           │   ├── index.ts                 # Drizzle 클라이언트
│           │   ├── schema.ts                # ★ Drizzle 스키마 정의
│           │   └── migrations/              # SQL 마이그레이션 파일
│           ├── config/
│           │   ├── index.ts                 # 환경 설정 검증 (zod)
│           │   ├── providers.ts             # LLM 프로바이더 정의
│           │   └── pricing.ts               # 모델 가격표
│           └── lib/
│               ├── encryption.ts            # API 키 암호화/복호화
│               ├── dag.ts                   # DAG 유틸리티 (위상 정렬, 순환 감지, 검증)
│               ├── template.ts              # 시스템 프롬프트 템플릿 렌더링
│               └── cost-calculator.ts
│
├── packages/
│   ├── shared/                          # ━━━ 공유 타입 & 유틸리티 ━━━
│   │   ├── package.json
│   │   └── src/
│   │       ├── types/
│   │       │   ├── role.ts
│   │       │   ├── workflow.ts          # ★ 워크플로우 그래프/노드/엣지 타입
│   │       │   ├── run.ts
│   │       │   ├── tool.ts
│   │       │   ├── llm.ts
│   │       │   ├── message.ts
│   │       │   └── api.ts              # API 요청/응답 타입
│   │       ├── schemas/
│   │       │   ├── role.schema.ts       # Zod 검증 스키마
│   │       │   ├── workflow.schema.ts
│   │       │   ├── run.schema.ts
│   │       │   └── tool.schema.ts
│   │       ├── constants/
│   │       │   ├── node-types.ts
│   │       │   ├── message-types.ts
│   │       │   └── status.ts
│   │       └── utils/
│   │           ├── id.ts               # UUID 생성
│   │           └── validation.ts
│   │
│   ├── sdk/                             # ━━━ TypeScript SDK ━━━
│   │   ├── package.json
│   │   └── src/
│   │       ├── index.ts
│   │       ├── client.ts               # API 클라이언트
│   │       ├── role-builder.ts          # Fluent API: 역할 정의
│   │       ├── workflow-builder.ts      # Fluent API: 워크플로우 정의
│   │       └── types.ts
│   │
│   ├── eslint-config/                   # 공유 ESLint 설정
│   │   ├── package.json
│   │   └── index.js
│   │
│   └── tsconfig/                        # 공유 TypeScript 설정
│       ├── base.json
│       ├── next.json
│       └── node.json
│
└── docs/                                # ━━━ 문서 ━━━
    ├── PRODUCT_SPEC.md
    └── ARCHITECTURE.md
```

**★ 표시**: 가장 먼저 구현해야 할 핵심 파일 (아키텍처 백본)

---

## 11. 핵심 설계 결정 & 트레이드오프

### Decision 1: Monolith-First

**결정**: MVP에서 모든 백엔드 서비스를 단일 Hono 애플리케이션 내 인프로세스 모듈로 운영.

**근거**:
- 서비스 간 통신 복잡도 제거
- 배포 단순화 (단일 프로세스)
- 빠른 개발 속도
- 모듈식 서비스 레이어(도메인별 별도 파일)로 향후 분리 용이

**트레이드오프**: 개별 서비스 독립 스케일링 불가 → Phase 2에서 Agent Workers를 먼저 분리.

### Decision 2: BullMQ > Temporal

**결정**: 워크플로우 오케스트레이션에 Temporal 대신 BullMQ 사용.

**근거**:
- Temporal은 별도 서버 클러스터 운영 필요 (높은 운영 복잡도)
- BullMQ on Redis는 운영이 간단하면서도 Phase 1-2 규모에 충분한 신뢰성 제공
- Run Engine을 서비스 인터페이스 뒤에 추상화하여 향후 전환 가능

**트레이드오프**: 장기 실행 워크플로우의 내구성 보장이 약함 → Phase 3에서 Temporal 마이그레이션 고려.

### Decision 3: Vercel AI SDK

**결정**: LLM 추상화 계층으로 Python LiteLLM 대신 Vercel AI SDK 사용.

**근거**:
- 전체 스택이 TypeScript이므로 코드베이스 통일성 유지
- LiteLLM은 Python 사이드카 서비스 + 크로스 언어 통신 필요
- Vercel AI SDK는 모든 타겟 프로바이더 지원 + 스트리밍/도구호출/구조화출력 네이티브

**트레이드오프**: Python AI 에코시스템(LangChain 등) 접근 어려움 → 필요 시 도구로 Python 코드 실행 가능.

### Decision 4: PostgreSQL + pgvector

**결정**: 별도 벡터 DB(Pinecone, Qdrant) 대신 PostgreSQL 내 pgvector 사용.

**근거**:
- 단일 DB 운영으로 인프라 복잡도 최소화
- 예상 규모(수백만 임베딩)에서 충분한 성능
- 트랜잭션 일관성 보장 (동일 DB 내)

**트레이드오프**: 대규모 벡터 검색 시 전용 벡터 DB 대비 성능 열세 → 병목 시 재검토.

### Decision 5: React Flow

**결정**: 시각적 워크플로우 빌더에 React Flow (xyflow) 사용.

**근거**:
- React 생태계에서 가장 성숙하고 널리 채택된 노드 그래프 라이브러리
- 다수의 프로덕션 워크플로우 빌더에서 사용 중
- MIT 라이선스

**트레이드오프**: JointJS/GoJS 대비 저수준 커스터마이징이 더 필요할 수 있음 → 커스텀 노드 컴포넌트로 해결.

---

## 12. 인프라 설정 (docker-compose.yml)

```yaml
# 로컬 개발 환경
version: '3.8'

services:
  postgres:
    image: pgvector/pgvector:pg16
    ports:
      - "5432:5432"
    environment:
      POSTGRES_DB: multi_agent_studio
      POSTGRES_USER: mas_user
      POSTGRES_PASSWORD: mas_password
    volumes:
      - postgres_data:/var/lib/postgresql/data

  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
    command: redis-server --appendonly yes
    volumes:
      - redis_data:/data

  minio:
    image: minio/minio:latest
    ports:
      - "9000:9000"
      - "9001:9001"
    environment:
      MINIO_ROOT_USER: minioadmin
      MINIO_ROOT_PASSWORD: minioadmin
    command: server /data --console-address ":9001"
    volumes:
      - minio_data:/data

volumes:
  postgres_data:
  redis_data:
  minio_data:
```

---

*End of Architecture Document*
