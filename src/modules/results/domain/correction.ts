export type ScoredPair = {
  selectedAlternativeId: string | null;
  correctAlternativeId: string | null;
};

export type ScoreResult = {
  correct: number;
  total: number;
  /** Percentual simples de acertos (0–100), sem pesos (decisão PB11). */
  scorePct: number;
};

/**
 * Correção pura a partir do snapshot congelado (RN05/RN07).
 * Questão sem resposta registrada ou sem correta preservada conta
 * como erro — nunca como exceção.
 */
export function calculateScore(pairs: ScoredPair[]): ScoreResult {
  const total = pairs.length;
  const correct = pairs.filter(
    (p) =>
      p.selectedAlternativeId != null &&
      p.correctAlternativeId != null &&
      p.selectedAlternativeId === p.correctAlternativeId,
  ).length;
  return {
    correct,
    total,
    scorePct: total === 0 ? 0 : Math.round((correct / total) * 100),
  };
}
