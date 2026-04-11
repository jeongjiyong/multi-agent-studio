# Multi-Agent Studio

Role-based multi-agent development platform — define AI agents by roles, compose them into visual workflows, and run collaborative multi-agent teams.

## Quick Start

### Prerequisites

- **Node.js 20+** (recommended: 22 or 24)
- **pnpm** (if not installed: `npm install -g pnpm`)

### Installation

```bash
# Clone the repository
git clone https://github.com/jeongjiyong/multi-agent-studio.git
cd multi-agent-studio

# Install dependencies
pnpm install

# Build shared packages
pnpm --filter @mas/shared build
```

### Run

Open **two terminals**:

**Terminal 1 — API Server (port 4000)**
```bash
pnpm --filter @mas/api dev
```

Output:
```
Running database migrations...
Database migrations completed successfully.
──────────────────────────────────────────
  Default Account Created:
  Email:    admin@mas.io
  Password: admin1234

  Default Roles: 10 roles created
──────────────────────────────────────────
Multi-Agent Studio API running on http://localhost:4000
```

**Terminal 2 — Frontend (port 3000)**
```bash
pnpm --filter @mas/web dev
```

Output:
```
▲ Next.js 15.5.14
- Local: http://localhost:3000
✓ Ready in 4.3s
```

### Access

1. Open **http://localhost:3000** in your browser
2. Login with:
   - Email: `admin@mas.io`
   - Password: `admin1234`
3. Start building workflows!

---

## What's Included

### Default Account
| Field | Value |
|-------|-------|
| Email | `admin@mas.io` |
| Password | `admin1234` |
| Organization | Default Organization |
| Project | Default Project |

### 10 Built-in Roles
| Role | Description |
|------|-------------|
| PM (Project Manager) | Requirements analysis, task breakdown |
| Backend Developer | Server-side code implementation |
| Frontend Developer | React/Next.js UI components |
| Code Reviewer | Bug, security, and performance review |
| QA Engineer | Test design and automation |
| Technical Writer | Documentation and API docs |
| Data Analyst | Data analysis and insights |
| DevOps Engineer | CI/CD, Docker, Kubernetes |
| Security Specialist | Threat modeling, vulnerability assessment |
| UX Designer | User flows, wireframes, accessibility |

### 5 Built-in Tools
| Tool | Description |
|------|-------------|
| http_request | External API calls |
| web_search | Web search |
| code_execute | JavaScript sandbox execution |
| file_read | File reading |
| file_write | File writing |

---

## Database

### Default: PGlite (Zero Setup)

No database server installation required. PGlite runs PostgreSQL in-process using WASM.

- Data stored at: `apps/api/data/mas.db/`
- Persists across server restarts
- 100% PostgreSQL compatible SQL

### Switch to PostgreSQL

Edit `apps/api/.env`:

```bash
# Change from PGlite
DATABASE_URL=./data/mas.db

# To PostgreSQL
DATABASE_URL=postgresql://mas_user:mas_password@localhost:5432/multi_agent_studio
```

If using Docker:
```bash
docker-compose up postgres redis
```

---

## LLM Configuration

### Option 1: Claude CLI (Recommended — No API Key)

If you have **Claude Code** installed and authenticated with Claude Max subscription:

1. In the Role Designer, select **Claude CLI (Max)** as the provider
2. No API key needed — uses your existing Claude session

### Option 2: API Keys

Edit `apps/api/.env`:

```bash
# Anthropic (https://console.anthropic.com — $5 free credit)
ANTHROPIC_API_KEY=sk-ant-...

# OpenAI (https://platform.openai.com — $5 free credit)
OPENAI_API_KEY=sk-...

# Google AI (https://aistudio.google.com/apikey — free)
GOOGLE_AI_API_KEY=...
```

### Option 3: Ollama (Free, Local)

```bash
# Install Ollama from https://ollama.com
ollama pull llama3

# Select "Ollama (Local)" as provider in Role Designer
```

---

## Project Structure

```
multi-agent-studio/
├── apps/
│   ├── api/          # Hono backend (port 4000)
│   │   ├── src/
│   │   │   ├── services/    # 11 services (auth, role, workflow, run-engine, llm-gateway, ...)
│   │   │   ├── routes/      # 12 route modules
│   │   │   ├── middleware/   # auth, cors, error-handler
│   │   │   ├── db/          # Drizzle ORM schema, migrations, seed
│   │   │   └── lib/         # claude-cli, embeddings, mcp-client, rate-limiter
│   │   └── data/            # PGlite database files
│   │
│   └── web/          # Next.js 15 frontend (port 3000)
│       └── src/
│           ├── app/          # 15+ pages (auth, dashboard, docs)
│           ├── components/   # UI components, role-designer, workflow-builder
│           ├── hooks/        # useAuth
│           └── lib/          # api-client, utils
│
├── packages/
│   ├── shared/       # Types, Zod schemas, constants
│   ├── sdk/          # TypeScript SDK (MASClient, RoleBuilder, WorkflowBuilder)
│   ├── cli/          # CLI tool (mas command)
│   ├── tsconfig/     # Shared TypeScript configs
│   └── eslint-config/
│
├── docs/             # Product spec + Architecture docs
├── Dockerfile        # Multi-stage Docker build
├── docker-compose.yml      # Dev: Postgres + Redis + MinIO
└── docker-compose.prod.yml # Production deployment
```

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 15, React 19, Tailwind CSS 4, React Flow |
| Backend | Hono, Drizzle ORM, BullMQ |
| Database | PGlite (dev) / PostgreSQL 16 (prod) |
| LLM | Vercel AI SDK + Claude CLI (Anthropic, OpenAI, Google, Ollama) |
| Monorepo | Turborepo, pnpm |
| Language | TypeScript 5.9 |

---

## CLI Usage

```bash
# Login
npx tsx packages/cli/src/index.ts login admin@mas.io admin1234

# Set project
npx tsx packages/cli/src/index.ts project <projectId>

# List roles
npx tsx packages/cli/src/index.ts roles list

# Run workflow
npx tsx packages/cli/src/index.ts workflows run <workflowId>

# Check run status
npx tsx packages/cli/src/index.ts runs status <runId>
```

---

## SDK Usage

```typescript
import { MASClient, RoleBuilder, WorkflowBuilder } from "@mas/sdk";

const client = new MASClient({ baseUrl: "http://localhost:4000" });
await client.auth.login("admin@mas.io", "admin1234");

// Create a role
const role = new RoleBuilder("Code Reviewer")
  .persona("Senior developer")
  .systemPrompt("Review code for bugs and security")
  .model("claude_cli", "claude_cli")
  .temperature(0.3)
  .build();

// Create a workflow
const workflow = new WorkflowBuilder("Review Pipeline")
  .addStart("s1")
  .addAgent("reviewer", roleId, { x: 250, y: 100 })
  .addEnd("e1", { x: 250, y: 200 })
  .connect("s1", "reviewer")
  .connect("reviewer", "e1")
  .build();
```

---

## Desktop App (Windows .exe)

Tauri를 사용하여 Windows 데스크톱 앱으로 실행할 수 있습니다.

### Prerequisites

- **Rust** (https://rustup.rs)
- **Tauri CLI**: `cargo install tauri-cli --version "^2"`

### Development

```bash
# API + Web + Desktop 동시 실행
pnpm desktop:dev
```

### Build .exe

```bash
# Windows 설치 파일 생성
pnpm desktop:build
```

Output: `apps/desktop/src-tauri/target/release/bundle/nsis/Multi-Agent-Studio_0.1.0_x64-setup.exe`

### 웹 vs 데스크톱

| | 웹 | 데스크톱 |
|--|-----|---------|
| 실행 | 브라우저에서 localhost:3000 | .exe 더블클릭 |
| 코드 | 동일 | 동일 |
| API | 별도 터미널 | 앱에 내장 |
| 배포 | 서버 필요 | 설치 파일 배포 |

---

## Production Deployment

### Docker

```bash
# Build and run all services
docker-compose -f docker-compose.yml -f docker-compose.prod.yml up --build
```

This starts:
- API server on port 4000
- Web frontend on port 3000
- PostgreSQL on port 5432
- Redis on port 6379

### Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `DATABASE_URL` | No | `./data/mas.db` | PGlite path or PostgreSQL URL |
| `JWT_SECRET` | Yes (prod) | `change-me-in-production` | JWT signing secret |
| `ENCRYPTION_KEY` | Yes (prod) | `change-me-32-byte-key-in-prod!!` | API key encryption |
| `PORT` | No | `4000` | API server port |
| `FRONTEND_URL` | No | `http://localhost:3000` | CORS origin |
| `ANTHROPIC_API_KEY` | No | — | Anthropic API key |
| `OPENAI_API_KEY` | No | — | OpenAI API key |
| `GOOGLE_AI_API_KEY` | No | — | Google AI API key |

---

## License

MIT
