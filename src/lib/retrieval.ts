import { SOP_KNOWLEDGE_BASE } from "./sops";
import { SopRule } from "./types";

export interface ScoredSop {
  sop: SopRule;
  score: number;
  matchedSignals: string[];
}

function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function tokenizeWords(input: string): string[] {
  return normalizeText(input)
    .replace(/[^\p{L}\p{N}\s-]/gu, " ")
    .split(/\s+/)
    .filter((word) => word.length >= 3);
}

export function retrieveRelevantSops(
  reportText: string,
  zone?: string | null,
  limit = 3
): ScoredSop[] {
  const combinedText = normalizeText(`${reportText} ${zone ?? ""}`);
  const reportWords = new Set(tokenizeWords(combinedText));

  const scored: ScoredSop[] = SOP_KNOWLEDGE_BASE.map((sop) => {
    let score = 0;
    const matchedSignals: string[] = [];

    // 1. Check bilingual trigger signals (strongest signal)
    for (const signal of sop.trigger_signals) {
      const normalizedSignal = normalizeText(signal);
      if (normalizedSignal && combinedText.includes(normalizedSignal)) {
        score += 5;
        matchedSignals.push(signal);
      }
    }

    // 2. Check word overlap with SOP title & policy content
    const sopWords = new Set([
      ...tokenizeWords(sop.title),
      ...tokenizeWords(sop.content),
    ]);

    for (const word of reportWords) {
      if (sopWords.has(word)) {
        score += 2;
      }
    }

    return { sop, score, matchedSignals };
  });

  // Sort highest score first
  scored.sort((a, b) => b.score - a.score);

  const positiveMatches = scored.filter((item) => item.score > 0);

  // If at least one SOP matched, return top N; otherwise return top N as fallback context
  if (positiveMatches.length > 0) {
    return positiveMatches.slice(0, limit);
  }

  return scored.slice(0, limit);
}