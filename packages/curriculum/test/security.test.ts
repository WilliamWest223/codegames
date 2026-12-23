import { beforeAll, describe, expect, it } from 'vitest';
import type { Level } from '@codegames/shared';
import { gradeSubmission, type Executor } from '@codegames/runtime';
import { nodeExecutors } from '@codegames/runtime/node';
import { ancestors, concepts, isSecurityRegion, levels } from '../src';

const sideQuestIds = new Set(concepts.filter((c) => c.sideQuest && c.region === 10).map((c) => c.id));
const security = levels.filter((l) => sideQuestIds.has(l.conceptId));
const labConcepts = concepts.filter((c) => c.region === 11);
const labs = levels.filter((l) => labConcepts.some((c) => c.id === l.conceptId));

function allText(level: Level): string {
  const code = level.game === 'predict-output' ? level.code : level.solution;
  return [level.prompt, level.takeaway ?? '', ...level.hints, code.python ?? '', code.javascript ?? ''].join('\n');
}

describe('security side quest safety rules', () => {
  it('has all 13 levels', () => {
    expect(security.map((l) => l.id)).toHaveLength(13);
  });

  it('labels every toy hash or cipher as NOT real security', () => {
    const toys = security.filter((l) => /toy_hash|toyHash|caesar|shift_letter|shiftLetter|checksum/.test(allText(l)));
    expect(toys.length).toBeGreaterThan(0);
    for (const level of toys) {
      expect(allText(level), level.id).toMatch(/NOT real security/);
    }
  });

  it('frames the brute-force level as testing your own system with permission', () => {
    const codebreaker = security.find((l) => l.id === 'ciphers-3')!;
    expect(codebreaker.prompt).toMatch(/your own/);
    expect(codebreaker.prompt).toMatch(/permission/);
  });

  it('never reaches the network or real systems', () => {
    for (const level of [...security, ...labs]) {
      expect(allText(level), level.id).not.toMatch(/\b(fetch|XMLHttpRequest|import\s+(socket|requests|urllib)|open\()/);
    }
  });
});

describe('cyber range labs (docs/specs/cyber-range-labs.md)', () => {
  let executors: Record<'python' | 'javascript', Executor>;
  beforeAll(async () => {
    executors = await nodeExecutors();
  }, 60_000);

  it('opens only after The Vault and the conduct quest', () => {
    for (const c of labConcepts) expect(ancestors(c.id, concepts).has('boss-security'), c.id).toBe(true);
    for (const c of labConcepts.filter((c) => c.id.startsWith('lab-'))) expect(c.requires, c.id).toContain('range-conduct');
  });

  it('labels every target as fictional', () => {
    expect(labs).toHaveLength(9);
    for (const level of labs) expect(level.prompt, level.id).toMatch(/fictional/);
  });

  it('ends every lab with the fix', () => {
    for (const c of labConcepts.filter((c) => c.id.startsWith('lab-'))) {
      const last = labs.filter((l) => l.conceptId === c.id).at(-1)!;
      expect(last.role, last.id).toBe('integrate');
      expect(last.takeaway, last.id).toMatch(/\bfix\b/);
    }
  });

  // The track runs as Python, so solutions.test.ts never grades the JavaScript versions.
  it.each(labs.filter((l) => l.game !== 'predict-output').map((l) => [l.id, l] as const))('%s also works in JavaScript', async (_id, level) => {
    if (level.game !== 'build-it' && level.game !== 'bug-hunt') throw new Error(`${level.id}: unexpected game`);
    const solved = await gradeSubmission(level, 'javascript', level.solution.javascript!, executors.javascript);
    expect(solved, JSON.stringify(solved, null, 2)).toMatchObject({ passed: true });
    expect((await gradeSubmission(level, 'javascript', level.starterCode.javascript!, executors.javascript)).passed).toBe(false);
  });
});

describe('security levels stay out of programming languages', () => {
  it('excludes exactly the levels of the security regions', async () => {
    const { concepts, levels, levelsFor } = await import('../src');
    const security = new Set(concepts.filter((c) => isSecurityRegion(c.region)).map((c) => c.id));
    expect(security.size).toBeGreaterThan(0);
    for (const language of ['python', 'javascript'] as const) {
      const ids = new Set(levelsFor(language).map((l) => l.id));
      for (const level of levels) {
        if (security.has(level.conceptId)) expect(ids.has(level.id), level.id).toBe(false);
      }
    }
  });
});
