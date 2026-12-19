import type { RulePassage, RulesSource } from './types';

export function withRulesFallback(
  primary: RulesSource,
  fallback: RulesSource,
): RulesSource {
  return {
    async search(query, opts) {
      let primaryPassages: RulePassage[];
      try {
        primaryPassages = await primary.search(query, opts);
      } catch {
        return fallback.search(query, opts);
      }
      return primaryPassages.length
        ? primaryPassages
        : fallback.search(query, opts);
    },
  };
}

export function fusedRulesSource(sources: readonly RulesSource[]): RulesSource {
  return {
    async search(query, { limit = 4 } = {}) {
      if (limit <= 0) return [];
      const rankings = await Promise.all(
        sources.map(source => source.search(query, { limit })),
      );
      const scores = new Map<string, { passage: RulePassage; score: number }>();
      for (const ranking of rankings) {
        const seen = new Set<string>();
        for (const [index, passage] of ranking.entries()) {
          if (seen.has(passage.id)) continue;
          seen.add(passage.id);
          const weight = 1 / (60 + index + 1);
          const existing = scores.get(passage.id);
          if (existing) existing.score += weight;
          else scores.set(passage.id, { passage, score: weight });
        }
      }
      return [...scores.values()]
        .sort((a, b) => b.score - a.score)
        .slice(0, limit)
        .map(({ passage }) => passage);
    },
  };
}
