import { invalidFields, type Page } from '@zigordev/api';
import { noPool } from '../pools/membership.ts';
import { flawsOf } from './flaws.ts';
import { readyMade } from './ready-made.ts';
import type { RulesRepository } from './repository.ts';
import { type RuleSet, type Rules, ruleSetIds } from './schemas.ts';

export function rulesService(repository: RulesRepository) {
  return {
    sets(): Page<RuleSet> {
      return { items: ruleSetIds.map((id) => ({ id, rules: readyMade[id] })) };
    },
    async ofPool(poolId: string): Promise<Rules> {
      const rules = await repository.find(poolId);
      if (rules === undefined) {
        throw noPool(poolId);
      }
      return rules;
    },
    async save(poolId: string, rules: Rules, userId: string): Promise<boolean> {
      const flaws = flawsOf(rules);
      if (flaws.length > 0) {
        throw invalidFields(flaws);
      }
      return repository.save(poolId, rules, userId);
    },
  };
}

export type RulesService = ReturnType<typeof rulesService>;
