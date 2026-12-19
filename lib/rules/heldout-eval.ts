import type { RulesSource } from './types';

export const heldoutCases = [
  {
    question:
      'If the archer is across the room and I’m flat on my back, is it harder to hit me?',
    query: 'prone condition attacks from farther than 5 feet',
    expectedId: 'rules-glossary/rules-definitions/prone-condition',
  },
  {
    question:
      'Can I duck behind a low wall to disappear without the guard seeing me?',
    query: 'hide action cover line of sight DC',
    expectedId: 'rules-glossary/rules-definitions/hide-action',
  },
  {
    question:
      'I spend my turn dodging, then a trap pins my feet. Do I still get the defensive benefit?',
    query: 'dodge action speed 0',
    expectedId: 'rules-glossary/rules-definitions/dodge-action',
  },
  {
    question:
      'I distract the goblin for the fighter, but she swings after my next turn. Does she get the bonus?',
    query: 'help action assist attack roll expires',
    expectedId: 'rules-glossary/rules-definitions/help-action',
  },
  {
    question:
      'My player got another free reroll from me but hasn’t used the first one. Can they give it away?',
    query: 'heroic inspiration already have it give another player',
    expectedId: 'rules-glossary/rules-definitions/heroic-inspiration',
  },
  {
    question:
      'What damage die do I use for hitting a skeleton with a frying pan?',
    query: 'improvised weapons damage die',
    expectedId: 'rules-glossary/rules-definitions/improvised-weapons',
  },
  {
    question:
      'The basilisk turned him to stone. Is the statue heavier than he was?',
    query: 'petrified condition weight',
    expectedId: 'rules-glossary/rules-definitions/petrified-condition',
  },
  {
    question:
      'I need to leap across a ditch, but there’s no space for a run-up. How far can I go?',
    query: 'standing long jump distance',
    expectedId: 'rules-glossary/rules-definitions/long-jump',
  },
  {
    question:
      'Can the fighter run straight past the rogue through her square at full speed?',
    query: 'moving through ally space difficult terrain',
    expectedId:
      'playing-the-game/combat/movement-and-position/moving-around-other-creatures',
  },
  {
    question:
      'A gust shoves the horse sideways with its rider still in the saddle. Does the rider have to roll to stay on?',
    query: 'mounted combat forced movement falling off save',
    expectedId: 'playing-the-game/combat/mounted-combat/falling-off',
  },
  {
    question:
      'We’re fighting at the bottom of a lake. Can I hit something beyond my crossbow’s first range number?',
    query: 'underwater combat ranged weapon beyond normal range',
    expectedId: 'playing-the-game/combat/underwater-combat/impeded-weapons',
  },
  {
    question:
      'The rogue rolled a natural twenty. Does she roll the extra dice from sneaking twice as well?',
    query: 'critical hits sneak attack damage dice',
    expectedId: 'playing-the-game/damage-and-healing/critical-hits',
  },
  {
    question:
      'If an enormous hit takes my fighter way below zero, when do I skip the saves and just die?',
    query: 'instant death massive damage hit point maximum',
    expectedId:
      'playing-the-game/damage-and-healing/dropping-to-0-hit-points/instant-death',
  },
  {
    question:
      'We’re about to hit the ground after casting that spell that slows the fall. Do we still take damage?',
    query: 'feather fall landing damage',
    expectedId: 'spells/spell-descriptions/feather-fall',
  },
  {
    question:
      'Can I use the field medic’s supplies to stop someone from dying without making a check?',
    query: 'healer’s kit stabilize without medicine check',
    expectedId: 'equipment/adventuring-gear/healer-s-kit-5-gp',
  },
] as const;

export async function evaluateRulesQueries(
  source: RulesSource,
  cases: readonly (readonly [query: string, expectedId: string])[],
) {
  const start = performance.now();
  const results = [];
  for (const [query, expectedId] of cases) {
    const ids = (await source.search(query, { limit: 3 }))
      .slice(0, 3)
      .map(({ id }) => id);
    results.push({ query, expectedId, ids, rank: ids.indexOf(expectedId) + 1 });
  }
  return {
    top1: results.filter(({ rank }) => rank === 1).length,
    top3: results.filter(({ rank }) => rank > 0).length,
    meanMs: (performance.now() - start) / cases.length,
    results,
  };
}

export async function evaluateHeldout(source: RulesSource) {
  const report = [];
  for (const input of ['question', 'query'] as const) {
    const cases = heldoutCases.map(
      entry => [entry[input], entry.expectedId] as const,
    );
    report.push({ input, ...(await evaluateRulesQueries(source, cases)) });
  }
  return report;
}

export function printRulesEval(
  label: string,
  {
    results,
    top1,
    top3,
    meanMs,
  }: Awaited<ReturnType<typeof evaluateRulesQueries>>,
  { showLatency = false } = {},
) {
  const total = results.length;
  const rate = (hits: number) =>
    `${hits}/${total} (${((hits / total) * 100).toFixed(1)}%)`;
  const timing = showLatency ? `, mean ${meanMs.toFixed(1)} ms` : '';
  process.stdout.write(
    `${label}: top-1 ${rate(top1)}, top-3 ${rate(top3)}${timing}\n`,
  );
  if (process.env.RULES_EVAL_VERBOSE !== '1') return;
  for (const { query, expectedId, ids, rank } of results) {
    if (rank !== 1) {
      process.stdout.write(
        `${rank ? `rank ${rank}` : 'top-3 miss'} | ${query} | expected ${expectedId} | got ${ids.join(', ')}\n`,
      );
    }
  }
}
