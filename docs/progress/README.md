# Progress Notes — RAG index for development history

이 폴더의 `.md` 파일들은 **개발 진행 기록**이며, `agent_memory` 테이블에
청크 단위로 임베딩되어 저장됩니다. 사람과 에이전트 모두 아래 방식으로
"X에 대해 무엇이 결정/진행되었는지"를 의미 기반으로 조회할 수 있습니다.

## 작성 규칙

- 파일명: `YYYY-MM-DD-<slug>.md` (예: `2026-04-19-bullmq-plan.md`)
- 첫 줄은 `# 제목` (H1은 문서 제목 — 모든 청크에 프리픽스로 붙어 검색 품질↑)
- 이후 `## 섹션` 단위로 본문. 섹션 단위로 청크가 분리됨
- 추천 섹션: `Context`, `Decision`, `Status`, `Next`
- 이 폴더의 `README.md`는 인덱스 대상에서 제외됩니다

## 빠른 사용법

```bash
# 1) 새 노트 스캐폴딩 (오늘 날짜 + slug 자동)
pnpm progress:add "BullMQ worker 분리 계획"

# 2) 수정 후 인덱싱
pnpm progress:ingest

# 3) 의미 기반 조회
pnpm progress:query "BullMQ 상태"
pnpm progress:query -k 10 "pgvector 연동"
pnpm progress:query --json "auth"   # JSON 출력
```

## API 조회 (에이전트/워크플로우에서)

```
GET /api/v1/projects/:projectId/progress/query?q=BullMQ&k=5
GET /api/v1/projects/:projectId/progress/stats
```

## 저장 구조

- 테이블: `agent_memory` (scope=`global`, projectId 스코프)
- `metadata.type = "progress_note"`, `metadata.file`, `metadata.section`
- `metadata.embedding` — OpenAI `text-embedding-3-small` (1536-d) 또는
  fallback 로컬 hash 임베딩 (384-d). `OPENAI_API_KEY` 가 설정되면 자동 전환.
- 재인덱싱: `progress:ingest` 는 파일 단위로 기존 청크를 삭제 후 재삽입.
