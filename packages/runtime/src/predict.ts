import type { Language, Level } from '@codegames/shared';
import { looseContainers, normalizeOutput, outputsMatch } from './compare';
import type { GradeResult } from './grade';
import { checkRequirements } from './requirements';
import { runTests, runVariants, type Executor } from './run-tests';
import { hasBlanks } from './source';
import type { ExecResult } from './types';

export interface PredictionResult {
  correct: boolean;
  actual: string;
  run: ExecResult;
}

/**
 * Compare a learner's predicted output with what the code really prints. With
 * `expectError`, the run is meant to crash and the expected answer ends with the error's
 * name on its own line (e.g. "IndexError").
 */
export async function gradePrediction(
  code: string,
  stdin: string | undefined,
  prediction: string,
  execute: Executor,
  expectError = false,
  /** For language-aware container comparison (JS object keys may be unquoted). */
  language?: Language,
): Promise<PredictionResult> {
  const run = await execute(code, { stdin, seed: 1 });
  const actual = expectError && run.error ? `${run.stdout}${run.stdout && !run.stdout.endsWith('\n') ? '\n' : ''}${run.error.name}` : run.stdout;
  // Crashes are part of the answer, but never timeouts or engine failures. (Some programs
  // crash in Python yet run in JavaScript, e.g. reading past the end of a list.)
  const clean = expectError ? !run.error || !['timeout', 'internal', 'output-limit'].includes(run.error.kind) : !run.error;
  // Typing what Python actually prints ("IndexError: list index out of range") is right too.
  const name = expectError && run.error ? run.error.name : undefined;
  const lines = prediction.replace(/\s+$/, '').split('\n');
  if (name && lines.at(-1)!.trim().startsWith(`${name}:`)) lines[lines.length - 1] = name;
  return { correct: clean && outputsMatch(looseContainers(lines.join('\n'), language), looseContainers(actual, language)), actual: normalizeOutput(actual), run };
}

/** Grade the PRIMM "Modify" step of a predict-output level. */
export async function gradeModify(level: Level, language: Language, code: string, execute: Executor): Promise<GradeResult> {
  if (level.game !== 'predict-output' || !level.modify) throw new Error('Level has no modify step');
  if (hasBlanks(code)) return { passed: false, blocked: ['Fill in every ___ blank first.'], tests: [] };
  const unmet = checkRequirements(code, level.modify.requirements?.[language] ?? [], language);
  if (unmet.length) return { passed: false, blocked: unmet, tests: [] };
  const tests = await runTests(
    [{ name: 'prints the new output', expectedOutput: level.modify.expectedOutput, input: level.stdin }],
    language,
    code,
    execute,
  );
  if (tests.every((t) => t.passed) && level.modify.variants?.length) {
    const v = await runVariants(level.modify.variants, language, code, level.stdin, execute);
    if (v.blocked) return { passed: false, blocked: v.blocked, tests };
    tests.push(...v.tests);
  }
  return { passed: tests.every((t) => t.passed), tests };
}
