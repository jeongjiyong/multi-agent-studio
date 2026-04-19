/**
 * Text embedding utilities for semantic search.
 *
 * Strategy:
 * - If OpenAI API key is available: use text-embedding-3-small
 * - Fallback: simple TF-IDF-like cosine similarity using word overlap
 *
 * When connected to real PostgreSQL with pgvector, embeddings are stored
 * as vector columns for native similarity search.
 */

// ─── Simple local embedding (no external API) ────

function tokenize(text: string): string[] {
  // Unicode-aware: keep letters (incl. Hangul, CJK), digits, and whitespace.
  // `\w` in JS is ASCII-only, which dropped all non-latin content.
  return text.toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, " ")
    .split(/\s+/)
    .filter(t => t.length >= 2);
}

function buildVocab(docs: string[]): Map<string, number> {
  const vocab = new Map<string, number>();
  let idx = 0;
  for (const doc of docs) {
    for (const token of tokenize(doc)) {
      if (!vocab.has(token)) vocab.set(token, idx++);
    }
  }
  return vocab;
}

function toVector(text: string, vocab: Map<string, number>): number[] {
  const vec = new Array(vocab.size).fill(0);
  const tokens = tokenize(text);
  for (const token of tokens) {
    const idx = vocab.get(token);
    if (idx !== undefined) vec[idx]++;
  }
  return vec;
}

function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0, magA = 0, magB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }
  const mag = Math.sqrt(magA) * Math.sqrt(magB);
  return mag === 0 ? 0 : dot / mag;
}

export function localSimilaritySearch(
  query: string,
  documents: { id: string; content: string }[],
  topK = 10,
): { id: string; content: string; score: number }[] {
  if (documents.length === 0) return [];

  const allTexts = [query, ...documents.map(d => d.content)];
  const vocab = buildVocab(allTexts);
  const queryVec = toVector(query, vocab);

  const scored = documents.map(doc => ({
    id: doc.id,
    content: doc.content,
    score: cosineSimilarity(queryVec, toVector(doc.content, vocab)),
  }));

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, topK).filter(s => s.score > 0);
}

// ─── OpenAI embedding (when API key available) ───

export async function getOpenAIEmbedding(text: string): Promise<number[] | null> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;

  try {
    const res = await fetch("https://api.openai.com/v1/embeddings", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ model: "text-embedding-3-small", input: text }),
      signal: AbortSignal.timeout(10000),
    });
    const data = await res.json() as { data?: { embedding: number[] }[] };
    return data.data?.[0]?.embedding || null;
  } catch {
    return null;
  }
}

// ─── Deterministic local embedding (hash-based, 384-dim) ──────
// Fallback when no embedding API is available. Produces a stable
// dense vector from token hashes so same text always yields same
// vector — good enough for cosine retrieval of a few thousand docs.

const LOCAL_DIM = 384;

function hashToken(token: string, seed: number): number {
  let h = seed;
  for (let i = 0; i < token.length; i++) {
    h = Math.imul(h ^ token.charCodeAt(i), 2654435761) | 0;
  }
  return h;
}

export function localHashEmbedding(text: string): number[] {
  const tokens = tokenize(text);
  const vec = new Array<number>(LOCAL_DIM).fill(0);
  if (tokens.length === 0) return vec;

  for (const token of tokens) {
    const idx = Math.abs(hashToken(token, 0x9e3779b1)) % LOCAL_DIM;
    const sign = (hashToken(token, 0x85ebca6b) & 1) === 0 ? 1 : -1;
    vec[idx] += sign;
  }
  // L2 normalize
  let norm = 0;
  for (let i = 0; i < LOCAL_DIM; i++) norm += vec[i] * vec[i];
  norm = Math.sqrt(norm) || 1;
  for (let i = 0; i < LOCAL_DIM; i++) vec[i] /= norm;
  return vec;
}

export async function embedText(text: string): Promise<{ vector: number[]; model: string }> {
  const openai = await getOpenAIEmbedding(text);
  if (openai) return { vector: openai, model: "openai:text-embedding-3-small" };
  return { vector: localHashEmbedding(text), model: "local:hash-384" };
}

export function cosine(a: number[], b: number[]): number {
  if (a.length !== b.length) return 0;
  let dot = 0, magA = 0, magB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }
  const mag = Math.sqrt(magA) * Math.sqrt(magB);
  return mag === 0 ? 0 : dot / mag;
}
