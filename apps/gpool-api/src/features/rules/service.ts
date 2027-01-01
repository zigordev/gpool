import { invalidFields, type Page } from '@zigordev/api';
import { flawsOf } from './flaws.ts';
import { readyMade } from './ready-made.ts';
import type { RulesRepository } from './repository.ts';
import { type RuleSet, type Rules, ruleSetIds } from './schemas.ts';

export function rulesService(repository: RulesRepository) {
  return {
    sets(): Page<RuleSet> {
      return { items: ruleSetIds.map((id) => ({ id, rules: readyMade[id] })) };
    },
    ofPool: repository.find,
    async save(poolId: string, rules: Rules, userId: string): Promise<boolean> {
      const flaws = flawsOf(rules, await repository.knockoutOf(poolId));
      if (flaws.length > 0) {
        throw invalidFields(flaws);
      }
      return repository.save(poolId, rules, userId);
    },
  };
}

export type RulesService = ReturnType<typeof rulesService>;
