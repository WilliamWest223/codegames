import { expectedFor, type GridSpec, type Language, type Level } from '@codegames/shared';
import { normalizeOutput, outputsMatch } from './compare';
import type { GridOutcome } from './grid';
import { lintCode } from './lint';
import { checkRequirements, requirementsFor } from './requirements';
import { applyReplacements, keepLines, runTests, runVariants, type Executor, type TestResult } from './run-tests';
import { codeLines, hasBlanks } from './source';
import type { ExecResult } from './types';

export interface GradeResult {
  passed: boolean;
  /** Why grading stopped before running anything (blanks, requirements). */
  blocked?: string[];
  tests: TestResult[];
  /** The run to animate for grid levels (on the main map). */
  gridRun?: ExecResult;
  /** If the main map passed but another map failed. */
  /** An extra map (or a route variant) the code didn't solve; `name` is set for route variants. */
  failedMap?: { index: number; outcome: GridOutcome; grid: GridSpec; name?: string };
  /** Wrong or missing printed output on levels that also check output. */
  outputMismatch?: { expected: string; actual: string };
  /** Likely-mistake warnings from a quick look at the code (e.g. a command without `()`). */
  warnings?: string[];
}

/** Grade a learner's submission for any code-writing level (not predict-output). */
export async function gradeSubmission(level: Level, language: Language, code: string, execute: Executor): Promise<GradeResult> {
  if (level.game === 'predict-output') throw new Error('Use gradePrediction for predict-output levels');

  if (hasBlanks(code)) return { passed: false, blocked: ['Fill in every ___ blank first.'], tests: [] };
  const warnings = lintCode(code, language);
  const unmet = checkRequirements(code, requirementsFor(level, language), language);

  const grid = level.game === 'grid-quest' ? level.grid : level.game === 'parsons' ? level.grid : undefined;
  if (grid) {
    // Always run the robot first so the learner can watch what their code does;
    // "how you solved it" requirements only matter once the path works.
    const gridRun = await execute(code, { grid });
    if (!gridRun.grid?.success) return { passed: false, tests: [], gridRun, warnings };
    if (unmet.length) return { passed: false, blocked: unmet, tests: [], gridRun, warnings };
    if (level.game === 'grid-quest' && level.maxLines && codeLines(code, language) > level.maxLines) {
      return {
        passed: false,
        blocked: [`The robot made it, but your program has ${codeLines(code, language)} lines. It can be done in ${level.maxLines} or fewer: look for a repeating pattern to put in a loop.`],
        tests: [],
        gridRun,
        warnings,
      };
    }
    const extraGrids = level.game === 'grid-quest' ? (level.extraGrids ?? []) : [];
    for (const [index, extra] of extraGrids.entries()) {
      const run = await execute(code, { grid: extra });
      if (!run.grid?.success) return { passed: false, tests: [], gridRun, warnings, failedMap: { index: index + 1, outcome: run.grid!, grid: extra } };
    }
    const routeVariants = level.game === 'grid-quest' ? (level.routeVariants ?? []) : [];
    for (const [index, variant] of routeVariants.entries()) {
      const { missing, changed } = applyReplacements(variant.replace[language] ?? [], code);
      if (missing.length) return { passed: false, blocked: keepLines(missing), tests: [], gridRun, warnings };
      const run = await execute(changed, { grid: variant.grid });
      if (!run.grid?.success) {
        return { passed: false, tests: [], gridRun, warnings, failedMap: { index: extraGrids.length + index + 1, outcome: run.grid!, grid: variant.grid, name: variant.name } };
      }
    }
    const expectedOutput = level.game === 'grid-quest' && level.expectedOutput ? expectedFor(level.expectedOutput, language) : undefined;
    if (expectedOutput !== undefined && !outputsMatch(gridRun.stdout, expectedOutput)) {
      return {
        passed: false,
        tests: [],
        gridRun,
        outputMismatch: { expected: normalizeOutput(expectedOutput), actual: normalizeOutput(gridRun.stdout) },
      };
    }
    return { passed: true, tests: [], gridRun };
  }

  const tests = await runTests('tests' in level ? (level.tests ?? []) : [], language, code, execute, 'page' in level ? level.page : undefined);
  // Unmet requirements block a pass, but the test results still show, so a second bug
  // isn't hidden behind the first message (round-5 student).
  if (unmet.length) return { passed: false, blocked: unmet, tests, warnings };
  let passed = tests.length > 0 && tests.every((t) => t.passed);
  if (passed && 'variants' in level && level.variants?.length) {
    const v = await runVariants(level.variants, language, code, undefined, execute);
    if (v.blocked) return { passed: false, blocked: v.blocked, tests, warnings };
    tests.push(...v.tests);
    passed = v.tests.every((t) => t.passed);
  }
  return { passed, tests, warnings: passed ? undefined : warnings };
}
