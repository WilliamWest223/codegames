import type { Language } from '@codegames/shared';

/** Reading learner code as text: string literals, comments, blanks and line counts. Nothing here runs code. */

export interface StringLiteral {
  start: number;
  end: number;
  quote: string;
  /** Text between the quotes. */
  body: string;
  /** Placeholder expressions (`{…}` in Python f-strings, `${…}` in JS template literals). */
  placeholders: string[];
}

/** Find string literals (single-line quotes, triple quotes, JS backticks), honouring escapes. */
export function stringLiterals(code: string, language: Language): StringLiteral[] {
  const found: StringLiteral[] = [];
  for (let i = 0; i < code.length; i++) {
    const ch = code[i]!;
    if (ch !== '"' && ch !== "'" && ch !== '`') continue;
    const triple = language === 'python' && code.startsWith(ch.repeat(3), i);
    const quote = triple ? ch.repeat(3) : ch;
    let j = i + quote.length;
    while (j < code.length && !code.startsWith(quote, j)) {
      if (code[j] === '\\') j++;
      else if (code[j] === '\n' && !triple && ch !== '`') break;
      j++;
    }
    const body = code.slice(i + quote.length, j);
    const fString = language === 'python' && /[fF][rRbB]?$|[rR][fF]$/.test(code.slice(Math.max(0, i - 2), i));
    const placeholders =
      ch === '`' && language !== 'python'
        ? [...body.matchAll(/\$\{([^}]*)\}/g)].map((m) => m[1]!)
        : fString
          ? [...body.matchAll(/\{([^{}]*)\}/g)].map((m) => m[1]!)
          : [];
    // An unclosed quote ends at the line break (kept, so line structure survives).
    const end = code.startsWith(quote, j) ? j + quote.length : j;
    found.push({ start: i, end, quote, body, placeholders });
    i = end - 1;
  }
  return found;
}

export const BLANK = '___';

export function hasBlanks(code: string): boolean {
  return code.includes(BLANK);
}

/** Remove a line comment, ignoring comment markers inside single-line string literals. */
function stripLineComment(line: string, marker: '#' | '//'): string {
  let quote: string | null = null;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (quote) {
      if (ch === '\\') i++;
      else if (ch === quote) quote = null;
    } else if (ch === '"' || ch === "'" || ch === '`') {
      quote = ch;
    } else if (line.startsWith(marker, i)) {
      return line.slice(0, i);
    }
  }
  return line;
}

/** Strip comments so requirement checks can't be satisfied by a comment. Keeps line structure. */
export function stripComments(code: string, language: Language): string {
  const marker = language === 'python' ? '#' : '//';
  const source = language === 'python' ? code : code.replace(/\/\*[\s\S]*?\*\//g, '');
  return source
    .split('\n')
    .map((line) => stripLineComment(line, marker))
    .join('\n');
}

/** Replace the inside of every string literal with nothing (placeholder code stays), keeping the quotes. */
export function blankStrings(code: string, language: Language): string {
  let out = '';
  let from = 0;
  for (const s of stringLiterals(code, language)) {
    const closed = code.startsWith(s.quote, s.end - s.quote.length) && s.end - s.quote.length >= s.start + s.quote.length;
    out += code.slice(from, s.start) + s.quote + (s.placeholders.length ? ` ${s.placeholders.join(' ')} ` : '') + (closed ? s.quote : '');
    from = s.end;
  }
  return out + code.slice(from);
}

/**
 * Statements that count toward a line budget: lines, plus extra statements packed onto one
 * line with `;` (outside brackets and strings), so `move(); move(); move()` counts as 3.
 */
export function codeLines(code: string, language: Language): number {
  const source = stripComments(code, language).replace(/(["'`])(?:\\.|(?!\1).)*\1/g, '""');
  let count = 0;
  for (const line of source.split('\n')) {
    if (line.trim() === '') continue;
    let depth = 0;
    let segments = 1;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i]!;
      if (ch === '(' || ch === '[') depth++;
      else if (ch === ')' || ch === ']') depth--;
      else if (ch === ';' && depth === 0 && line.slice(i + 1).trim() !== '') segments++;
    }
    count += segments;
  }
  return count;
}
