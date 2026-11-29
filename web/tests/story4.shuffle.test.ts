// story4.shuffle.test.ts: the shuffle by hand of scene 4 against the pipeline: the observed S2 statistic of QU1001 and 60 N0
// permutations whose statistic and verdict were computed by pipeline.rule.evaluate + pipeline.score.score_record (fixture), plus
// the permutation itself (color and value move, the group id stays).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { alternatingRun, permute, randomOrder, runs, scordsOf, statisticS2, verdictS2 } from '../src/story4Shuffle';
import type { KhipuDoc } from '../src/compareLogic';

const model = JSON.parse(readFileSync(new URL('../public/data/compare/QU1001.json', import.meta.url), 'utf8')) as KhipuDoc;
const fixture = JSON.parse(readFileSync(new URL('./story4-shuffle.fixture.json', import.meta.url), 'utf8')) as {
  cases: { order: number[]; status: string; stat: number }[];
};
const cords = scordsOf(model.cords)!;

describe('the S2 statistic of QU1001, ported from the pipeline', () => {
  it('reads every color, value and group id of QU1001', () => {
    expect(cords).not.toBeNull();
    expect(cords).toHaveLength(model.cords.length);
  });
  it('gives the published observed statistic for the recorded order', () => {
    expect(statisticS2(cords)).toBe(model.S2.null!.observed);
    expect(verdictS2(cords).status).toBe('compatible');
  });
  it('matches the pipeline on 60 N0 permutations, verdict and statistic', () => {
    expect(fixture.cases.length).toBe(60);
    for (const c of fixture.cases) {
      const p = permute(cords, c.order);
      expect(verdictS2(p).status).toBe(c.status);
      expect(statisticS2(p)).toBe(c.stat);
    }
  });
});

describe('the permutation', () => {
  it('moves color and value together and keeps the group id of each position', () => {
    const o = randomOrder(cords.length, () => 0.3);
    expect([...o].sort((a, b) => a - b)).toEqual(cords.map((_, i) => i));
    const p = permute(cords, o);
    p.forEach((c, i) => {
      expect(c.group).toBe(cords[i].group);
      expect(c.color).toBe(cords[o[i]].color);
      expect(c.value).toBe(cords[o[i]].value);
    });
  });
  it('runs and alternating runs read as in rule.py and score.py', () => {
    expect(runs(['A', 'A', 'B', 'A'])).toEqual([[0, 1], [2, 2], [3, 3]]);
    expect(alternatingRun(['A', 'B', 'A', 'B', 'C'])).toBe(4);
    expect(alternatingRun(['A'])).toBe(1);
  });
  it('refuses a record with a missing value (the port covers complete records only)', () => {
    expect(scordsOf([{ color: 'W', value: null, group_s1: 1 }])).toBeNull();
  });
});
