# Multi-Agent Studio: 상세 기획서

> **Version**: 1.0 | **Date**: 2026-04-08 | **Status**: Pre-implementation Planning

---

## 1. 제품 비전

**Multi-Agent Studio**는 AI 에이전트를 **역할(Role)** 단위로 정의하고, 이를 시각적 워크플로우로 조합하여 복잡한 다중 에이전트 시스템을 구축할 수 있는 하이브리드(코드 + 노코드) 플랫폼이다.

### 핵심 가치 제안

| 가치 | 설명 |
|------|------|
| **역할 기반 설계** | 에이전트를 페르소나, 도구 권한, 행동 규칙으로 정의 → 재사용성과 조합성 극대화 |
| **하이브리드 접근** | 노코드 시각적 빌더 + TypeScript SDK/코드 정의 모두 지원 |
| **멀티 모델** | OpenAI, Anthropic, Google, Ollama 등 역할별로 최적 모델 선택 가능 |
| **실시간 관찰** | 에이전트 사고 과정(CoT), 메시지 흐름, 비용을 실시간 모니터링 |

---

## 2. 타겟 사용자

| 사용자 유형 | 설명 | 주요 인터페이스 |
|------------|------|----------------|
| **Developer** | 코드/SDK로 에이전트를 구성하고 세밀하게 제어하는 개발자 | Code Editor, SDK, CLI, REST/WebSocket API |
| **Citizen Builder** | 시각적 UI로 에이전트 워크플로우를 구축하는 비기술 사용자 | Role Designer UI, Visual Workflow Builder, Dashboard |
| **Operations/Manager** | 실행 중인 워크플로우를 모니터링하고 승인하는 운영자 | Monitoring Dashboard, Approval Queue |

---

## 3. 핵심 개념 모델

```
┌─────────────────────────────────────────────────────────┐
│                      Workspace (Project)                 │
│                                                          │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐              │
│  │  Role A   │  │  Role B   │  │  Role C   │             │
│  │ (PM)      │  │ (Dev)     │  │ (QA)      │             │
│  └─────┬────┘  └─────┬────┘  └─────┬────┘              │
│        │              │              │                    │
│  ┌─────▼──────────────▼──────────────▼─────┐            │
│  │           Workflow (DAG)                  │            │
│  │  [Start] → [Agent A] → [Condition] →     │            │
│  │              [Agent B] ∥ [Agent C] →      │            │
│  │                [Fan-In] → [End]           │            │
│  └──────────────────┬──────────────────────┘            │
│                     │                                    │
│  ┌──────────────────▼──────────────────────┐            │
│  │         Shared Context (Memory)          │            │
│  │  Global │ Role-level │ Agent-instance    │            │
│  └──────────────────────────────────────────┘            │
└─────────────────────────────────────────────────────────┘
```

| 개념 | 설명 |
|------|------|
| **Role** | 에이전트의 정체성 정의. 페르소나, 시스템 프롬프트, 도구 권한, 행동 규칙, 출력 스키마 포함. 재사용 가능한 템플릿. |
| **Agent** | Role을 인스턴스화한 실행 단위. 하나의 Role로 여러 Agent 생성 가능. |
| **Workflow** | Agent들의 협업 흐름을 정의한 DAG(방향 비순환 그래프). 노드와 엣지로 구성. |
| **Node** | 워크플로우 내 작업 단위. Agent, 조건분기, 사람 승인, 병렬분기, 루프 등 8종. |
| **Shared Context** | Agent 간 공유되는 메모리/상태 저장소. Global, Role, Agent 레벨 계층 구조. |
| **Tool** | Agent가 사용할 수 있는 외부 도구. API 호출, 코드 실행, 파일 I/O, MCP 서버 등. |

---

## 4. 기능별 상세 유저스토리

### 4.1 Role Designer

역할을 정의하고 관리하는 핵심 모듈.

| ID | 유저스토리 | 우선순위 |
|----|----------|---------|
| US-1.1 | Citizen Builder로서, 이름/페르소나/시스템 프롬프트를 폼으로 입력하여 새 역할을 생성할 수 있다. | P0 |
| US-1.2 | Developer로서, YAML/JSON으로 역할을 정의하고 임포트하여 버전 관리할 수 있다. | P1 |
| US-1.3 | Citizen Builder로서, 역할에 도구 권한을 할당(웹 검색 허용, 파일 쓰기 금지 등)할 수 있다. | P0 |
| US-1.4 | Citizen Builder로서, 행동 규칙(턴당 최대 토큰, 에스컬레이션 조건, 금지 주제)을 설정할 수 있다. | P1 |
| US-1.5 | Developer로서, 역할별 LLM 모델을 지정(코딩은 Claude Sonnet, 분석은 GPT-4o 등)할 수 있다. | P0 |
| US-1.6 | Citizen Builder로서, 워크플로우 배포 전 샌드박스 채팅에서 역할을 테스트할 수 있다. | P1 |
| US-1.7 | Citizen Builder로서, 기존 역할을 복제하고 수정하여 변형을 빠르게 만들 수 있다. | P1 |
| US-1.8 | Developer로서, 역할에 구조화된 출력 스키마(JSON Schema)를 정의하여 하위 에이전트가 결과를 안정적으로 파싱할 수 있다. | P1 |

**역할 정의 예시 (YAML)**:
```yaml
role:
  name: "코드 리뷰어"
  persona: "10년차 시니어 백엔드 개발자. 보안과 성능에 특히 강점."
  system_prompt: |
    당신은 코드 리뷰 전문가입니다.
    PR diff를 분석하고 다음 기준으로 리뷰합니다:
    1. 보안 취약점 (블로킹)
    2. 성능 이슈 (제안)
    3. 코드 스타일 (참고)
    컨텍스트: {{project_description}}
  model:
    provider: anthropic
    model: claude-sonnet-4
    temperature: 0.3
    max_tokens: 4096
  tools:
    - github_pr: { allowed: true }
    - code_analysis: { allowed: true }
    - file_write: { allowed: false }
  rules:
    max_tokens_per_turn: 2000
    escalation_triggers:
      - condition: "security_vulnerability_found"
        target_role: "security_lead"
    forbidden_topics: ["회사 내부 정보 노출"]
  output_schema:
    type: object
    properties:
      summary: { type: string }
      issues: { type: array, items: { $ref: "#/ReviewIssue" } }
      approval: { type: string, enum: ["approve", "request_changes", "comment"] }
```

### 4.2 Visual Workflow Builder

DAG 기반 시각적 편집기로 에이전트 협업 흐름을 설계.

| ID | 유저스토리 | 우선순위 |
|----|----------|---------|
| US-2.1 | Citizen Builder로서, 팔레트에서 역할을 캔버스에 드래그&드롭하고 엣지로 연결하여 실행 순서를 정의할 수 있다. | P0 |
| US-2.2 | Citizen Builder로서, 조건 분기 노드를 추가하여 에이전트 출력에 따라 흐름을 라우팅할 수 있다. | P0 |
| US-2.3 | Citizen Builder로서, Human-in-the-loop 승인 게이트를 추가하여 수동 리뷰를 요청할 수 있다. | P1 |
| US-2.4 | Developer로서, 워크플로우를 코드(DSL/SDK)로 정의하여 시각적 빌더와 동일한 DAG를 생성할 수 있다. | P2 |
| US-2.5 | Citizen Builder로서, 루프 구조(N회 재시도, 리스트 반복)를 추가하여 반복 작업을 처리할 수 있다. | P1 |
| US-2.6 | Citizen Builder로서, 병렬 Fan-Out 노드로 여러 에이전트를 동시 실행하고 Fan-In 노드로 결과를 수집할 수 있다. | P1 |
| US-2.7 | Citizen Builder로서, 실행 전 워크플로우를 검증(순환 감지, 끊긴 연결, 미할당 역할)할 수 있다. | P0 |
| US-2.8 | Citizen Builder로서, 워크플로우를 저장/버전 관리/공유할 수 있다. | P1 |
| US-2.9 | Developer로서, 워크플로우를 JSON으로 내보내기/가져오기하여 CI/CD에 통합할 수 있다. | P1 |

**워크플로우 예시 (소프트웨어 개발팀)**:
```
[Start: 요구사항 입력]
       │
[PM 에이전트: 요구사항 분석 & 태스크 분해]
       │
[아키텍트 에이전트: 기술 설계]
       │
   ┌───┴───┐
   ▼       ▼
[FE Dev] [BE Dev]    ← Fan-Out (병렬)
   │       │
   └───┬───┘
       ▼
[Fan-In: 결과 병합]
       │
[QA 에이전트: 코드 리뷰 & 테스트]
       │
   ┌───┴───┐
   ▼       ▼
[Pass]  [Fail] → [Loop: 개발자에게 피드백 → 수정 → 재리뷰]
   │
[Human Gate: PM 최종 승인]
       │
[End: 완료 보고서]
```

### 4.3 Agent Runtime

에이전트 실행 환경. 격리, 도구 호출, 메모리 접근을 관리.

| ID | 유저스토리 | 우선순위 |
|----|----------|---------|
| US-3.1 | 플랫폼 운영자로서, 각 에이전트가 격리된 실행 컨텍스트에서 동작하여 하나의 실패가 다른 에이전트에 영향을 주지 않아야 한다. | P0 |
| US-3.2 | Developer로서, 에이전트가 역할에 정의된 권한 내에서 도구(HTTP API, 코드 실행, DB 쿼리)를 호출할 수 있어야 한다. | P0 |
| US-3.3 | Citizen Builder로서, 실행 중 에이전트의 사고 과정(Chain-of-Thought)을 실시간으로 볼 수 있다. | P1 |
| US-3.4 | Developer로서, 에이전트가 대화 히스토리와 워크플로우에서 정의된 공유 컨텍스트에 접근할 수 있어야 한다. | P0 |
| US-3.5 | 플랫폼 운영자로서, LLM 호출 실패(Rate Limit, 타임아웃) 시 자동 재시도와 폴백이 동작해야 한다. | P1 |
| US-3.6 | Developer로서, 에이전트 실행별 타임아웃과 토큰 예산 한도를 설정할 수 있다. | P1 |

### 4.4 Communication Protocol

에이전트 간 통신 시스템.

| ID | 유저스토리 | 우선순위 |
|----|----------|---------|
| US-4.1 | Developer로서, Agent A가 Agent B에게 구조화된 데이터로 직접 메시지를 보낼 수 있다. | P1 |
| US-4.2 | Citizen Builder로서, 코디네이터 에이전트가 그룹 내 모든 에이전트에게 지시를 브로드캐스트할 수 있다. | P1 |
| US-4.3 | Developer로서, 에이전트가 토픽(예: "error-reports")을 구독하고 해당 토픽에 발행된 메시지를 수신할 수 있다. | P2 |
| US-4.4 | Citizen Builder로서, 에이전트가 신뢰도가 낮을 때 상위 감독자 에이전트에게 에스컬레이션할 수 있다. | P1 |
| US-4.5 | Developer로서, 에이전트들이 협상(제안/대안제시/수락/거절)을 통해 합의에 도달할 수 있다. | P2 |
| US-4.6 | 플랫폼 운영자로서, 모든 에이전트 간 메시지가 감사를 위해 로깅되어야 한다. | P0 |

**통신 패턴 요약**:

| 패턴 | 방향 | 사용 예 |
|------|------|---------|
| Direct | 1:1 | 리뷰어 → 개발자 피드백 전달 |
| Broadcast | 1:N | PM → 전체 팀 상태 공유 |
| Pub/Sub | N:M | "버그 발견" 토픽 구독/발행 |
| Escalation | 하위→상위 | 해결 불가 시 감독자에게 위임 |
| Negotiation | 다자간 | 설계 결정에 대한 투표/합의 |

### 4.5 Shared Context & Memory

에이전트 간 공유 상태와 기억 시스템.

| ID | 유저스토리 | 우선순위 |
|----|----------|---------|
| US-5.1 | Developer로서, 워크플로우 실행 내 모든 에이전트가 접근 가능한 글로벌 컨텍스트(Key-Value)를 사용할 수 있다. | P0 |
| US-5.2 | Developer로서, 역할 레벨의 메모리가 워크플로우 실행 간 지속되어(학습된 선호도 등) 시간이 지남에 따라 에이전트가 향상될 수 있다. | P2 |
| US-5.3 | Developer로서, 각 에이전트 인스턴스가 단일 실행 내에서 사용할 프라이빗 스크래치패드 메모리를 가질 수 있다. | P1 |
| US-5.4 | Citizen Builder로서, 워크플로우 컨텍스트에 입력 데이터(문서, 사용자 쿼리)를 미리 채울 수 있다. | P0 |
| US-5.5 | Developer로서, 과거 상호작용의 시맨틱 검색을 위한 벡터 스토어 기반 메모리를 사용할 수 있다. | P2 |

**메모리 계층 구조**:
```
┌─────────────────────────────────────────┐
│            Context Hierarchy             │
│                                          │
│  Level        │ Scope      │ Lifetime    │
│  ───────────  │ ─────────  │ ─────────── │
│  Global       │ All agents │ Per run     │
│  Role         │ Same role  │ Persistent  │
│  Agent        │ Instance   │ Per run     │
│                                          │
│  Storage:                                │
│  ─ Key-Value: PostgreSQL JSONB           │
│  ─ Vector:    pgvector (시맨틱 검색)      │
└─────────────────────────────────────────┘
```

### 4.6 Monitoring Dashboard

실시간 모니터링, 비용 추적, 디버깅.

| ID | 유저스토리 | 우선순위 |
|----|----------|---------|
| US-6.1 | 플랫폼 운영자로서, 모든 실행 중인 워크플로우의 에이전트 상태(대기/실행/대기/실패/완료)를 실시간으로 볼 수 있다. | P0 |
| US-6.2 | 플랫폼 운영자로서, 에이전트 간 메시지 흐름을 실시간 그래프로 볼 수 있다. | P1 |
| US-6.3 | 플랫폼 운영자로서, 워크플로우 실행별, 에이전트별, LLM 모델별 비용을 추적할 수 있다. | P0 |
| US-6.4 | Developer로서, 에이전트의 사고 과정, 도구 호출, LLM 요청/응답을 디버깅용으로 검사할 수 있다. | P1 |
| US-6.5 | 플랫폼 운영자로서, 워크플로우가 비용 또는 시간 임계값을 초과하면 알림을 받을 수 있다. | P2 |
| US-6.6 | Citizen Builder로서, 실행 히스토리를 리플레이하여 무엇이 일어났는지 이해할 수 있다. | P2 |

### 4.7 Tool/Plugin System

에이전트가 사용하는 확장 가능한 도구 레지스트리.

| ID | 유저스토리 | 우선순위 |
|----|----------|---------|
| US-7.1 | Developer로서, OpenAPI 스펙이나 MCP 서버 URL을 제공하여 커스텀 도구를 등록할 수 있다. | P1 |
| US-7.2 | Citizen Builder로서, 도구 카탈로그를 탐색하고 UI에서 역할에 도구를 할당할 수 있다. | P1 |
| US-7.3 | Developer로서, 도구가 입력/출력 스키마를 선언하여 플랫폼이 호출을 검증할 수 있다. | P1 |
| US-7.4 | 플랫폼 운영자로서, 도구 실행이 샌드박스화(네트워크 제한, 타임아웃, 리소스 한도)되어야 한다. | P1 |
| US-7.5 | Developer로서, 내장 도구(웹 검색, 코드 실행, 파일 읽기/쓰기, HTTP 요청, DB 쿼리)를 사용할 수 있다. | P0 |
| US-7.6 | Developer로서, MCP 호환 도구 등록이 가능하여 기존 MCP 서버가 바로 작동해야 한다. | P2 |

### 4.8 Multi-Model LLM Gateway

역할/태스크별 다른 LLM 프로바이더로 라우팅.

| ID | 유저스토리 | 우선순위 |
|----|----------|---------|
| US-8.1 | Developer로서, 역할에 특정 LLM 모델을 할당(예: "이 리서처 역할은 claude-sonnet-4 사용")할 수 있다. | P0 |
| US-8.2 | 플랫폼 운영자로서, 폴백 체인(Anthropic 다운 시 OpenAI로 폴백)을 설정할 수 있다. | P1 |
| US-8.3 | 플랫폼 운영자로서, 모델별/팀별 비용 추적과 예산 한도를 설정할 수 있다. | P1 |
| US-8.4 | Developer로서, 개발/테스트 시 Ollama를 통해 로컬 모델을 사용할 수 있다. | P1 |
| US-8.5 | 플랫폼 운영자로서, 프로바이더 한도 내에서 요청을 관리하는 Rate Limiting과 큐잉이 동작해야 한다. | P2 |
| US-8.6 | Developer로서, 게이트웨이가 프로바이더에 관계없이 응답을 통일된 포맷으로 정규화해야 한다. | P0 |

---

## 5. 데이터 모델

### 5.1 엔티티 관계도 (ERD)

```
Organization 1───* User
Organization 1───* Project
Organization 1───* LLMProviderConfig
Organization 1───* ApiKey

Project 1───* RoleDefinition
Project 1───* WorkflowDefinition
Project 1───* ToolDefinition

WorkflowDefinition 1───* WorkflowNode
WorkflowDefinition 1───* WorkflowEdge
WorkflowDefinition 1───* WorkflowRun

WorkflowNode *───1 RoleDefinition (optional, agent 노드만)

WorkflowRun 1───* AgentExecution
WorkflowRun 1───* AgentMessage

AgentExecution *───1 WorkflowNode
AgentExecution *───1 RoleDefinition

Project 1───* AgentMemory
```

### 5.2 엔티티 스키마

#### Organization
```
Organization
  id: UUID (PK)
  name: string
  slug: string (unique)
  settings: jsonb           -- { default_model, cost_limits, ... }
  created_at: timestamp
  updated_at: timestamp
```

#### User
```
User
  id: UUID (PK)
  organization_id: UUID (FK → Organization)
  email: string (unique)
  name: string
  password_hash: string
  avatar_url: string?
  role: enum('owner', 'admin', 'editor', 'viewer')
  created_at: timestamp
```

#### Project
```
Project
  id: UUID (PK)
  organization_id: UUID (FK → Organization)
  name: string
  description: text?
  settings: jsonb
  created_at: timestamp
  updated_at: timestamp
```

#### RoleDefinition
```
RoleDefinition
  id: UUID (PK)
  project_id: UUID (FK → Project)
  name: string
  slug: string
  version: integer              -- auto-increment per slug
  persona: text                 -- 자연어 페르소나 설명
  system_prompt: text           -- 시스템 프롬프트 템플릿 ({{변수}} 지원)
  model_config: jsonb           -- { provider, model, temperature, max_tokens, ... }
  tool_permissions: jsonb       -- [ { tool_id, allowed, config_overrides } ]
  behavior_rules: jsonb         -- { max_tokens_per_turn, escalation_triggers, forbidden_topics }
  output_schema: jsonb?         -- 구조화된 출력 JSON Schema
  input_schema: jsonb?          -- 예상 입력 구조
  memory_config: jsonb          -- { scope: 'run'|'persistent', vector_store: bool }
  metadata: jsonb
  is_published: boolean
  created_by: UUID (FK → User)
  created_at: timestamp
  updated_at: timestamp
```

#### WorkflowDefinition
```
WorkflowDefinition
  id: UUID (PK)
  project_id: UUID (FK → Project)
  name: string
  description: text?
  version: integer
  graph: jsonb                  -- 전체 DAG 정의 (nodes, edges, positions)
  variables: jsonb              -- 워크플로우 레벨 변수 정의
  trigger_config: jsonb?        -- { type: 'manual'|'webhook'|'schedule'|'event', config }
  settings: jsonb               -- { timeout, max_cost, retry_policy }
  is_published: boolean
  created_by: UUID (FK → User)
  created_at: timestamp
  updated_at: timestamp
```

#### WorkflowNode
```
WorkflowNode
  id: UUID (PK)
  workflow_id: UUID (FK → WorkflowDefinition)
  type: enum('agent', 'condition', 'human_gate', 'fan_out', 'fan_in',
             'loop', 'tool_call', 'start', 'end', 'sub_workflow')
  role_id: UUID? (FK → RoleDefinition)   -- agent 노드만 해당
  config: jsonb                          -- 노드 타입별 설정
  position: jsonb                        -- { x, y } 시각적 편집기용
  label: string
```

#### WorkflowEdge
```
WorkflowEdge
  id: UUID (PK)
  workflow_id: UUID (FK → WorkflowDefinition)
  source_node_id: UUID (FK → WorkflowNode)
  target_node_id: UUID (FK → WorkflowNode)
  condition: jsonb?             -- 조건부 엣지: { expression, operator, value }
  label: string?
  priority: integer             -- 다중 아웃고잉 엣지 정렬용
```

#### ToolDefinition
```
ToolDefinition
  id: UUID (PK)
  project_id: UUID? (FK → Project)       -- null = 글로벌/내장 도구
  name: string
  description: text
  type: enum('builtin', 'mcp', 'openapi', 'custom_function')
  spec: jsonb                            -- 도구 스펙 (입출력 스키마, 엔드포인트 등)
  auth_config: jsonb?                    -- { type: 'api_key'|'oauth2'|'none', ... }
  sandbox_config: jsonb                  -- { timeout_ms, network_allowed, max_memory_mb }
  is_enabled: boolean
  created_at: timestamp
```

#### WorkflowRun
```
WorkflowRun
  id: UUID (PK)
  workflow_id: UUID (FK → WorkflowDefinition)
  workflow_version: integer
  status: enum('pending', 'running', 'paused', 'completed', 'failed', 'cancelled')
  input: jsonb                  -- 워크플로우 입력 데이터
  output: jsonb?                -- 워크플로우 최종 출력
  context: jsonb                -- 글로벌 공유 컨텍스트 (key-value)
  cost_usd: decimal(10,6)
  total_tokens: integer
  started_at: timestamp?
  completed_at: timestamp?
  error: jsonb?
  triggered_by: UUID (FK → User)
  created_at: timestamp
```

#### AgentExecution
```
AgentExecution
  id: UUID (PK)
  run_id: UUID (FK → WorkflowRun)
  node_id: UUID (FK → WorkflowNode)
  role_id: UUID (FK → RoleDefinition)
  status: enum('pending', 'running', 'waiting_tool', 'waiting_human',
               'completed', 'failed')
  input: jsonb
  output: jsonb?
  scratch_memory: jsonb         -- 에이전트 인스턴스 전용 메모리
  llm_calls: jsonb[]            -- [ { request, response, model, tokens, cost, latency_ms } ]
  tool_calls: jsonb[]           -- [ { tool_id, input, output, duration_ms } ]
  messages: jsonb[]             -- 이 에이전트의 대화 히스토리
  cost_usd: decimal(10,6)
  total_tokens: integer
  started_at: timestamp?
  completed_at: timestamp?
  error: jsonb?
```

#### AgentMessage
```
AgentMessage
  id: UUID (PK)
  run_id: UUID (FK → WorkflowRun)
  sender_agent_id: UUID? (FK → AgentExecution)    -- null = 시스템 메시지
  receiver_agent_id: UUID? (FK → AgentExecution)  -- null = 브로드캐스트
  channel: string               -- 'direct', 'broadcast', 또는 토픽명
  type: enum('data', 'request', 'response', 'escalation',
             'proposal', 'accept', 'reject')
  payload: jsonb
  created_at: timestamp
```

#### LLMProviderConfig
```
LLMProviderConfig
  id: UUID (PK)
  organization_id: UUID (FK → Organization)
  provider: enum('openai', 'anthropic', 'google', 'ollama', 'azure_openai', 'custom')
  display_name: string
  base_url: string?             -- 커스텀/셀프호스트 엔드포인트용
  api_key_encrypted: bytea      -- AES-256-GCM 암호화된 API 키
  models: jsonb                 -- 사용 가능 모델 및 가격표
  rate_limits: jsonb            -- { requests_per_min, tokens_per_min }
  is_enabled: boolean
  priority: integer             -- 폴백 순서
  created_at: timestamp
```

#### ApiKey
```
ApiKey
  id: UUID (PK)
  organization_id: UUID (FK → Organization)
  name: string
  key_hash: string
  key_prefix: string            -- 표시용 처음 8자
  scopes: jsonb                 -- ['workflows:run', 'roles:read', ...]
  expires_at: timestamp?
  last_used_at: timestamp?
  created_by: UUID (FK → User)
  created_at: timestamp
```

#### AgentMemory
```
AgentMemory
  id: UUID (PK)
  project_id: UUID (FK → Project)
  role_id: UUID? (FK → RoleDefinition)
  scope: enum('global', 'role', 'run')
  run_id: UUID? (FK → WorkflowRun)
  content: text
  embedding: vector(1536)       -- pgvector
  metadata: jsonb
  created_at: timestamp
  expires_at: timestamp?
```

---

## 6. API 설계

### 6.1 REST API

**Base URL**: `/api/v1`
**Authentication**: JWT Bearer Token (Header: `Authorization: Bearer <token>`)

#### Authentication
```
POST   /auth/register              -- 회원가입
POST   /auth/login                 -- 로그인 → JWT 발급
POST   /auth/refresh               -- 토큰 갱신
POST   /auth/logout                -- 로그아웃
```

#### Organizations & Projects
```
GET    /organizations              -- 내 조직 목록
POST   /organizations              -- 조직 생성
GET    /organizations/:orgId       -- 조직 상세
PATCH  /organizations/:orgId       -- 조직 수정

GET    /organizations/:orgId/projects   -- 프로젝트 목록
POST   /organizations/:orgId/projects   -- 프로젝트 생성
GET    /projects/:projectId             -- 프로젝트 상세
PATCH  /projects/:projectId             -- 프로젝트 수정
DELETE /projects/:projectId             -- 프로젝트 삭제
```

#### Roles
```
GET    /projects/:projectId/roles       -- 역할 목록
POST   /projects/:projectId/roles       -- 역할 생성
GET    /roles/:roleId                   -- 역할 상세
PUT    /roles/:roleId                   -- 역할 수정
DELETE /roles/:roleId                   -- 역할 삭제
POST   /roles/:roleId/clone             -- 역할 복제
GET    /roles/:roleId/versions          -- 역할 버전 이력
POST   /roles/:roleId/test              -- 샌드박스 테스트
```

#### Workflows
```
GET    /projects/:projectId/workflows   -- 워크플로우 목록
POST   /projects/:projectId/workflows   -- 워크플로우 생성
GET    /workflows/:workflowId           -- 워크플로우 상세 (그래프 포함)
PUT    /workflows/:workflowId           -- 워크플로우 수정
DELETE /workflows/:workflowId           -- 워크플로우 삭제
POST   /workflows/:workflowId/validate  -- DAG 검증
GET    /workflows/:workflowId/versions  -- 버전 이력
POST   /workflows/:workflowId/export    -- JSON 내보내기
POST   /projects/:projectId/workflows/import  -- JSON 가져오기
```

#### Workflow Runs
```
POST   /workflows/:workflowId/runs           -- 실행 시작
GET    /workflows/:workflowId/runs            -- 실행 목록
GET    /runs/:runId                           -- 실행 상세
POST   /runs/:runId/cancel                    -- 실행 취소
POST   /runs/:runId/pause                     -- 실행 일시중지
POST   /runs/:runId/resume                    -- 실행 재개
GET    /runs/:runId/agents                    -- 에이전트 실행 목록
GET    /runs/:runId/agents/:agentExecId       -- 에이전트 상세 (CoT 포함)
GET    /runs/:runId/messages                  -- 에이전트 간 메시지
POST   /runs/:runId/human-input              -- Human-in-the-loop 응답 제출
```

#### Tools
```
GET    /tools                                 -- 전체 도구 목록 (내장 + 프로젝트)
GET    /projects/:projectId/tools             -- 프로젝트 도구 목록
POST   /projects/:projectId/tools             -- 도구 등록
GET    /tools/:toolId                         -- 도구 상세
PUT    /tools/:toolId                         -- 도구 수정
DELETE /tools/:toolId                         -- 도구 삭제
POST   /tools/:toolId/test                    -- 도구 테스트
```

#### LLM Providers
```
GET    /organizations/:orgId/llm-providers    -- 프로바이더 목록
POST   /organizations/:orgId/llm-providers    -- 프로바이더 추가
PUT    /llm-providers/:providerId             -- 프로바이더 수정
DELETE /llm-providers/:providerId             -- 프로바이더 삭제
POST   /llm-providers/:providerId/test        -- 연결 테스트
GET    /organizations/:orgId/llm-usage        -- 사용량/비용 리포트
```

#### API Keys
```
GET    /organizations/:orgId/api-keys         -- API 키 목록
POST   /organizations/:orgId/api-keys         -- API 키 생성
DELETE /api-keys/:keyId                       -- API 키 삭제
```

### 6.2 WebSocket API

**Connection**: `wss://<host>/ws?token=<jwt>`

**채널 구독**:
```json
// 워크플로우 실행 실시간 이벤트 구독
{ "action": "subscribe", "channel": "run:<runId>" }

// 프로젝트 레벨 이벤트 구독
{ "action": "subscribe", "channel": "project:<projectId>" }
```

**Run 채널 이벤트**:
```json
{ "event": "agent.status_changed",     "data": { "agentExecId", "status", "nodeId" } }
{ "event": "agent.llm_chunk",          "data": { "agentExecId", "chunk": "..." } }
{ "event": "agent.tool_call",          "data": { "agentExecId", "tool", "input", "output" } }
{ "event": "agent.message_sent",       "data": { "messageId", "sender", "receiver", "payload" } }
{ "event": "run.status_changed",       "data": { "runId", "status" } }
{ "event": "run.human_input_required", "data": { "runId", "nodeId", "prompt", "options" } }
{ "event": "run.cost_update",          "data": { "runId", "total_cost_usd", "total_tokens" } }
{ "event": "run.completed",            "data": { "runId", "output", "cost", "duration_ms" } }
```

**Project 채널 이벤트**:
```json
{ "event": "run.started", "data": { "runId", "workflowId", "triggeredBy" } }
```

---

## 7. UI/UX 화면 흐름

### 7.1 Dashboard Home
- **좌측 사이드바**: 조직 스위처, 프로젝트 목록, 네비게이션 (Roles, Workflows, Tools, Runs, Settings)
- **메인 영역**: 최근 워크플로우 실행 (상태, 비용, 소요시간), 퀵스타트 카드 ("역할 만들기", "워크플로우 빌드"), 사용량 요약 차트

### 7.2 Role Designer
- **Split 레이아웃**: 좌측 패널 = 탭 폼, 우측 패널 = 샌드박스 채팅
- **Persona 탭**: 이름, 아바타 선택기, 설명 텍스트에어리어
- **Prompt 탭**: 시스템 프롬프트 에디터 (템플릿 변수 `{{variable}}` 지원, 구문 강조)
- **Model 탭**: 프로바이더 드롭다운, 모델 드롭다운, Temperature 슬라이더, Max Tokens, JSON Mode 토글
- **Tools 탭**: 도구 카탈로그 체크박스, 도구별 설정 오버라이드
- **Rules 탭**: 턴당 최대 토큰, 에스컬레이션 조건, 금지 주제 목록
- **Output Schema 탭**: JSON Schema 에디터 + 프리뷰

### 7.3 Visual Workflow Builder
- **전체 화면 캔버스**: React Flow 기반
- **좌측 팔레트**: 드래그 가능한 노드 타입 (Agent, Condition, Human Gate, Fan-Out, Fan-In, Loop, Sub-Workflow, Start, End)
- **Agent 노드 드롭 시**: 역할 선택 패널 오픈
- **엣지 그리기**: 출력 핸들 클릭 → 입력 핸들로 드래그; 조건부 엣지는 표현식 에디터 팝오버 표시
- **상단 툴바**: 워크플로우 이름, 저장, 검증, 실행, 버전 히스토리, 내보내기/가져오기, 줌 컨트롤
- **하단 패널(접이식)**: 워크플로우 변수 에디터, 트리거 설정
- **검증**: "검증" 클릭 시 문제(끊긴 노드, 순환, 미할당 역할)를 빨간 테두리와 에러 메시지로 표시

### 7.4 Run Monitor
- **상단**: 실행 메타데이터 (워크플로우 이름, 상태 뱃지, 시작 시간, 경과 시간, 비용)
- **메인 영역**: 라이브 DAG 시각화 (읽기 전용 React Flow), 에이전트 실행에 따라 노드가 초록/노랑/빨강으로 변경
- **우측 패널**: 선택한 에이전트 상세 — 스트리밍 CoT 텍스트, 도구 호출 로그, LLM 요청/응답 인스펙터
- **하단 패널**: 에이전트 간 메시지 타임라인 (시간순, 에이전트/채널별 필터)
- **플로팅 알림**: Human-in-the-loop 요청 시 승인/거절/코멘트 액션 표시

### 7.5 Monitoring Dashboard
- **상단 행**: KPI 카드 (활성 실행 수, 오늘 총 비용, 평균 실행 시간, 성공률)
- **차트**: 시간별 비용 (모델별), 시간별 실행 볼륨, 에이전트 활용 히트맵
- **테이블**: 모든 실행 (워크플로우, 상태, 비용, 소요시간, 트리거 사용자, 시작 시간) 정렬 가능
- **클릭 시**: Run Monitor로 이동

---

## 8. 사용 시나리오

### 시나리오 1: AI 소프트웨어 개발팀
```
[요구사항 입력] → [PM: 분석/분해] → [아키텍트: 설계]
    → [FE Dev ∥ BE Dev ∥ DB 설계] → [QA: 리뷰]
    → [통과?] → [PM: 최종 승인] → [완료 보고]
```

### 시나리오 2: 콘텐츠 제작 파이프라인
```
[리서처: 자료 수집] → [작가: 초안 작성] → [편집자: 교정]
    → [SEO 전문가: 최적화] → [발행 매니저: 배포]
          ↑ 수정 피드백 루프 ↓
```

### 시나리오 3: 고객 지원 시스템
```
[트리아지 봇] → 분류
    → [기술 지원 Agent]
    → [결제 지원 Agent]
    → [일반 문의 Agent]
    → [에스컬레이션 → 사람 상담원]
```

---

## 9. MVP 로드맵

### Phase 1: Core Platform (Week 1-6)

| 주차 | 마일스톤 | 핵심 기능 |
|------|---------|----------|
| 1-2 | Foundation | 프로젝트 스캐폴딩, DB 스키마, Auth, 기본 API CRUD |
| 2-3 | Role Designer | Role CRUD API + UI, 샌드박스 채팅, LLM Gateway MVP (OpenAI + Anthropic) |
| 3-4 | Workflow Builder | Workflow CRUD + DAG 검증, React Flow 시각적 빌더, 조건 분기 |
| 4-5 | Agent Runtime | BullMQ 기반 에이전트 워커, 순차 DAG 실행, 기본 도구 호출 |
| 5-6 | Run Monitor | WebSocket 실시간 이벤트, 라이브 DAG + CoT 뷰어, 비용 추적, HITL |

**Phase 1 산출물**: 역할 정의 → 순차 워크플로우 빌드 → 실행 → 실시간 모니터링이 가능한 동작하는 플랫폼.

### Phase 2: Advanced Features (Week 7-12)

| 주차 | 마일스톤 | 핵심 기능 |
|------|---------|----------|
| 7-8 | Communication + Memory | 에이전트 간 메시징, Pub/Sub, 에스컬레이션, 벡터 메모리 |
| 8-9 | Advanced Workflow | Fan-Out/Fan-In, 루프, 서브 워크플로우, 에러 핸들링 |
| 9-10 | Tool System | 도구 레지스트리, MCP 연동, OpenAPI 임포트, 샌드박스 |
| 10-11 | LLM Gateway Full | Google/Ollama 프로바이더, 폴백 체인, Rate Limiting, 비용 예산 |
| 11-12 | Monitoring Dashboard | KPI 카드, 차트, 실행 히스토리, CoT 인스펙터, 메시지 타임라인 |

### Phase 3: Scale & Marketplace (Week 13-20)

- Role 마켓플레이스 (커뮤니티 공유)
- Workflow 템플릿 (사전 구축 패턴)
- TypeScript SDK (npm 패키지)
- CLI 도구 (`mas` 명령)
- Webhook/Schedule 트리거
- 멀티테넌시 강화 (리소스 쿼터, 사용량 빌링, 감사 로그)
- Plugin 마켓플레이스
- 실시간 협업 편집 (CRDT)
- Temporal 마이그레이션 (대규모 워크플로우 내구성)
- Self-hosted 에디션 (Docker/Helm)

---

## 10. 수익 모델

| 티어 | 대상 | 가격 | 포함 |
|------|------|------|------|
| Free | 개인/학습 | 무료 | 3 Role, 1 Workflow, 100회/월 실행 |
| Pro | 소규모 팀 | $49/월 | 무제한 Role, 10 Workflow, 5,000회/월 |
| Team | 중규모 팀 | $199/월 | 협업 기능, 커스텀 도구, 50,000회/월 |
| Enterprise | 대기업 | 별도 협의 | Self-hosted, SLA, SSO, 전용 지원 |

---

*End of Product Specification*
