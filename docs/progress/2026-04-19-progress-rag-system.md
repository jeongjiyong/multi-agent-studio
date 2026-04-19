# 2026-04-19 Progress RAG 시스템 도입

_Date: 2026-04-19_

## Context

사용자 요구: "프로젝트를 계속 발전시키기 위해 진행 내용을 빠르게 검토
할 수 있게 개선 + RAG 시스템처럼 참조 가능하게".

기존 정적 문서(STATUS.md, CHANGELOG.md)는 수동 갱신 부담이 크고, 특정
주제(예: "pgvector 상태")를 찾기 위해 grep이 필요. 플랫폼에 이미
`agent_memory` 테이블과 `knowledge.service.ts` 가 있으므로 이를 자기
프로젝트 진행 기록에 dogfooding.

## Decision

**zero-migration RAG 레이어**를 `agent_memory` 위에 구축:

- 스키마 변경 없이 `metadata.embedding: number[]` 에 벡터 저장
- `metadata.type = "progress_note"` 로 기존 지식 패턴과 분리
- 임베딩: `OPENAI_API_KEY` 있으면 `text-embedding-3-small`,
  없으면 deterministic hash-기반 384-d 로컬 임베딩 자동 fallback
- 청크 단위: 마크다운 `## H2` 섹션. H1 제목은 모든 청크에 프리픽스로
  병합해 검색 품질 향상
- 재인덱싱: 파일 단위 delete-then-insert (단순·정확)

**대안 검토:**

- pgvector 컬럼 즉시 도입 → PGlite의 pgvector 지원 상태 확인 및
  마이그레이션 작성 비용이 크고, 당장 수만 건도 아니라 JSONB 로 충분.
  Next 스프린트에서 성능 이슈 발생 시 마이그레이션.
- 별도 테이블 신설 → 불필요. `agent_memory` 가 이미 projectId·scope·
  content 를 갖춤.

## Status

done — 다음 산출물 머지됨:

- `apps/api/src/lib/embeddings.ts` — `embedText()`, `cosine()`,
  `localHashEmbedding()` 추가
- `apps/api/src/services/progress.service.ts` — 청킹 / ingest / query /
  stats API
- `apps/api/src/scripts/progress-{add,ingest,query}.ts` — CLI
- `apps/api/src/routes/progress.routes.ts` — HTTP:
  `GET /api/v1/projects/:projectId/progress/query?q=...&k=5` 와
  `GET .../progress/stats`
- `package.json` 루트 스크립트: `pnpm progress:add|ingest|query`
- `docs/progress/` + 이 노트들

## Usage

```bash
# 새 노트 만들기
pnpm progress:add "BullMQ worker 분리 계획"

# 인덱싱 (노트 작성/수정 후)
pnpm progress:ingest

# 질의
pnpm progress:query "현재 BullMQ 상태"
pnpm progress:query -k 10 "pgvector"
```

에이전트는 워크플로우 내부에서 `GET /projects/:id/progress/query?q=...`
로 과거 결정/진행을 가져올 수 있음.

## Next

- **MCP 도구로 노출**: `progress_query` 를 MCP tool 로 등록해 Claude
  Desktop / Claude Code / 타 MCP 클라이언트가 직접 호출 가능하게.
- **자동 노트 생성**: 워크플로우 실행 완료 시 결과 요약을 자동으로
  진행 노트로 기록 (run-engine 의 `markRunCompleted` 후크).
- **UI**: 대시보드에 `/progress` 페이지 추가 — 최근 노트 + 검색창.
- **pgvector 마이그레이션**: `agent_memory.embedding` 컬럼 활성화 +
  `metadata.embedding` → 컬럼 백필 스크립트.
