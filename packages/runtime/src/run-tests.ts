import { expectedFor, type CodeVariant, type Language, type TestCase } from '@codegames/shared';
import { normalizeOutput, outputsMatch } from './compare';
import type { ExecOptions, ExecResult } from './types';

/** Runs code in some environment (a Web Worker in the browser, directly in tests). */
export type Executor = (code: string, options: ExecOptions) => Promise<ExecResult>;

export interface TestResult {
  name: string;
  passed: boolean;
  hidden: boolean;
  input?: string;
  expected: string;
  actual: string;
  error?: ExecResult['error'];
  /** Not run because an earlier test timed out. */
  skipped?: boolean;
  phase?: string;
  /** Harness tests: the hidden code that called the learner's functions (shown instead of the input). */
  call?: string;
  /** Harness tests: the main program stopped (crash, exit, missing input) before the call ran. */
  mainStopped?: boolean;
}

/** Printed between the learner's program and a test harness; only output after it is graded. */
export const HARNESS_MARKER = '@@codegames-harness@@';

/** A per-run marker, so learner code can't print it to fake the harness's output. */
function harnessMarker(): string {
  return `${HARNESS_MARKER}${Math.random().toString(36).slice(2, 10)}`;
}

function withHarness(code: string, harness: string, language: Language, marker: string): string {
  const mark = language === 'python' ? `print("${marker}")` : `console.log("${marker}");`;
  // JS: a block, so a harness `const p = ...` can't clash with the learner's own `p`.
  return `${code}\n${mark}\n${language === 'javascript' ? `{\n${harness}\n}` : harness}\n`;
}

/** The part of the output a harness test grades (everything after the marker), or null if it never ran. */
function harnessOutput(stdout: string, marker: string): string | null {
  const at = stdout.lastIndexOf(marker);
  return at === -1 ? null : stdout.slice(at + marker.length).replace(/^\n/, '');
}

export async function runTests(tests: TestCase[], language: Language, code: string, execute: Executor, page?: string): Promise<TestResult[]> {
  const results: TestResult[] = [];
  let timedOut = false;
  for (const test of tests) {
    const expected = expectedFor(test.expectedOutput, language) ?? '';
    if (timedOut) {
      // One infinite loop is enough: don't make the learner wait for every test to time out.
      results.push({ name: test.name, hidden: !!test.hidden, input: test.input, expected: normalizeOutput(expected), actual: '', passed: false, skipped: true, phase: test.phase });
      continue;
    }
    const harness = test.harness?.[language];
    const marker = harnessMarker();
    // Fixed seed: tests must be reproducible even if a program uses randomness.
    const run = await execute(harness ? withHarness(code, harness, language, marker) : code, { stdin: test.input, seed: 1, ...(page !== undefined ? { page } : {}) });
    if (run.error?.kind === 'timeout' || run.error?.kind === 'internal') timedOut = true;
    const harnessed = harness ? harnessOutput(run.stdout, marker) : null;
    const graded = harness ? (harnessed ?? '') : run.stdout;
    let error = run.error;
    // A line past the learner's code is inside the hidden harness: don't point at it.
    if (error?.line && error.line > code.split('\n').length) error = { ...error, line: undefined };
    results.push({
      name: test.name,
      phase: test.phase,
      hidden: !!test.hidden,
      input: test.input,
      expected: normalizeOutput(expected),
      actual: normalizeOutput(graded),
      error,
      passed: !run.error && outputsMatch(graded, expected),
      ...(harness ? { call: harness, mainStopped: harnessed === null } : {}),
    });
  }
  return results;
}

/** Match a starting line loosely: any spacing, optional trailing semicolon, not inside a longer name. */
function looseLine(from: string): RegExp {
  const body = from
    .replace(/;\s*$/, '')
    .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    .replace(/\s+/g, '\\s*')
    .replace(/(=)/g, '\\s*$1\\s*');
  const before = /^[\w$]/.test(from.trimStart()) ? '(?<![\\w$])' : '';
  return new RegExp(before + body + ';?', 'g');
}

/** Is the offset on a line that starts with a comment marker? */
function inCommentLine(code: string, offset: number): boolean {
  const start = code.lastIndexOf('\n', offset - 1) + 1;
  return /^\s*(#|\/\/|\/\*|\*)/.test(code.slice(start, offset + 1));
}

/** Swap starting lines in the learner's code (skipping commented-out copies); reports lines the learner changed. */
export function applyReplacements(pairs: [string, string][], code: string): { missing: string[]; changed: string } {
  const firstLive = (from: string, source: string) => [...source.matchAll(looseLine(from))].find((m) => !inCommentLine(source, m.index));
  const missing = pairs.filter(([from]) => !firstLive(from, code)).map(([from]) => from);
  const changed = pairs.reduce((c, [from, to]) => {
    const m = firstLive(from, c);
    return m ? c.slice(0, m.index) + to + c.slice(m.index + m[0].length) : c;
  }, code);
  return { missing, changed };
}

export function keepLines(missing: string[]): string[] {
  return missing.map((m) => `Keep the line \`${m}\` as it is: your program is also tested with different starting values.`);
}

/**
 * Run variants: the same program with different starting values. Returns test results,
 * or blocked messages if the learner changed a line the variants rely on.
 */
export async function runVariants(
  variants: CodeVariant[],
  language: Language,
  code: string,
  stdin: string | undefined,
  execute: Executor,
): Promise<{ blocked?: string[]; tests: TestResult[] }> {
  const tests: TestResult[] = [];
  for (const variant of variants) {
    const { missing, changed } = applyReplacements(variant.replace[language] ?? [], code);
    if (missing.length) return { blocked: keepLines(missing), tests };
    const expected = expectedFor(variant.expectedOutput, language) ?? '';
    const run = await execute(changed, { stdin, seed: 1 });
    tests.push({
      name: variant.name,
      hidden: true,
      expected: normalizeOutput(expected),
      actual: normalizeOutput(run.stdout),
      error: run.error,
      passed: !run.error && outputsMatch(run.stdout, expected),
    });
  }
  return { tests };
}
