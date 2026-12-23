import type { CodeRequirement, Language, Level } from '@codegames/shared';
import { blankStrings, stripComments } from './source';

/**
 * Does the pattern look for string syntax or string text (quotes, backticks, `%` formatting,
 * `{...}` placeholders, or plain words like a password)? Those must see string contents.
 */
function targetsStrings(pattern: string): boolean {
  if (/["'`%]|\\[{$]/.test(pattern)) return true;
  return !/[\\^$.*+?()[\]{}]/.test(pattern.replace(/\|/g, ''));
}

/**
 * Check regex requirements. Patterns that are about comments (they contain `#` or `//`)
 * see the raw code; patterns about strings see comment-free code; all others also have string
 * contents blanked, so `len(` inside a string or comment can't satisfy (or trip) a requirement.
 */
export function checkRequirements(code: string, requirements: CodeRequirement[] = [], language: Language = 'python'): string[] {
  const withoutComments = stripComments(code, language);
  const codeOnly = blankStrings(withoutComments, language);
  return requirements
    .filter((req) => {
      const aboutComments = req.pattern.includes('#') || req.pattern.includes('//');
      const source = aboutComments ? code : targetsStrings(req.pattern) ? withoutComments : codeOnly;
      const found = new RegExp(req.pattern, 'm').test(source);
      return req.forbid ? found : !found;
    })
    .map((req) => req.message);
}

export function requirementsFor(level: Level, language: Language): CodeRequirement[] {
  return 'requirements' in level ? (level.requirements?.[language] ?? []) : [];
}
