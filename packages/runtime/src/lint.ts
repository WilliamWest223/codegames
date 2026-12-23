import type { Language } from '@codegames/shared';
import { stringLiterals, stripComments } from './source';

const GRID_COMMANDS = {
  python: ['move', 'turn_left', 'collect', 'is_blocked', 'on_gem', 'at_flag'],
  javascript: ['move', 'turnLeft', 'collect', 'isBlocked', 'onGem', 'atFlag'],
} as const;

function definedFunctions(code: string, language: Language): string[] {
  const re = language === 'python' ? /^\s*def\s+(\w+)\s*\(/gm : /function\s+([\w$]+)\s*\(/g;
  return [...code.matchAll(re)].map((m) => m[1]!);
}

/**
 * Spot common silent mistakes before or after running:
 * - a command written without `()` (does nothing, no error)
 * - a sensor used without `()` in a condition (always true)
 * - a command that is defined but never used (called, or passed / stored as a value)
 */
export function lintCode(code: string, language: Language): string[] {
  const lang = language === 'python' ? 'python' : 'javascript';
  const raw = stripComments(code, language);
  const strings = stringLiterals(raw, language);
  // Ignore the inside of strings (e.g. print("Do not move")), but keep placeholder code:
  // f"{average(records):.1f}" and `${total(xs)}` really call those functions.
  let source = '';
  let from = 0;
  for (const s of strings) {
    source += raw.slice(from, s.start) + `""${s.placeholders.length ? ` ${s.placeholders.join(' ')} ` : ''}`;
    from = s.end;
  }
  source += raw.slice(from);
  const defined = definedFunctions(source, language);
  const names = [...new Set([...GRID_COMMANDS[lang], ...defined])];
  const warnings: string[] = [];
  for (const name of names) {
    const bare = new RegExp(`^\\s*${name}\\s*;?\\s*$`, 'm');
    if (bare.test(source)) warnings.push(`\`${name}\` is missing its brackets. Write \`${name}()\` to actually run it.`);
    const inCondition = new RegExp(`(if|while|elif|not|!|&&|\\|\\||and|or)[\\s(]*${name}\\b(?!\\s*\\()`);
    if (GRID_COMMANDS[lang].includes(name as never) && inCondition.test(source)) {
      warnings.push(`\`${name}\` needs brackets in a condition: \`${name}()\` asks the question; without them it is always true.`);
    }
  }
  // Placeholders in the wrong kind of string.
  if (language === 'javascript' && strings.some((s) => s.quote !== '`' && /\$\{[^}]*\}/.test(s.body))) {
    warnings.push('`${...}` placeholders only work inside **backticks** (`` ` ``), not regular quotes.');
  }
  if (language === 'python') {
    const variables = new Set([...raw.matchAll(/^\s*(\w+)\s*=(?!=)/gm)].map((m) => m[1]!));
    for (const s of strings) {
      if (s.quote.length > 1 || s.placeholders.length) continue;
      const placeholder = s.body.match(/\{(\w+)\}/g)?.map((p) => p.slice(1, -1)).find((p) => variables.has(p));
      const prefix = raw.slice(Math.max(0, s.start - 1), s.start);
      if (placeholder && !/[fF]/.test(prefix)) {
        warnings.push(`\`{${placeholder}}\` will print literally: add an \`f\` before the quote to make it an f-string, like \`f"..."\`.`);
        break;
      }
    }
  }
  for (const name of defined) {
    // Dunder methods (`__init__`) run without being called by name.
    if (/^__\w+__$/.test(name)) continue;
    // Any use counts: a call, or the function passed or stored as a value (`key=hp_of`, `.map(toRecord)`, `return add`).
    const escaped = name.replace(/\$/g, '\\$');
    const uses = source.match(new RegExp(`(?<![\\w$])${escaped}(?![\\w$])`, 'g'))?.length ?? 0;
    if (uses <= 1) warnings.push(`You defined \`${name}()\` but never called it. Defining a command only teaches it; call \`${name}()\` to use it.`);
  }
  return warnings;
}
