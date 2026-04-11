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
  return text.toLowerCase()
    .replace(/[^\w\s]/g, " ")
    .split(/\s+/)
    .filter(t => t.length > 2);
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
