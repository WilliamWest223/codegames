/** Build a Parsons program from the learner's chosen lines. */
export function assembleParsons(lines: string[]): string {
  return lines.join('\n') + '\n';
}

/** Lines a Parsons level presents (solution lines plus distractors), excluding blank lines. */
export function parsonsLines(solution: string, distractors: string[] = []): string[] {
  return [...solution.split('\n').filter((l) => l.trim() !== ''), ...distractors];
}
