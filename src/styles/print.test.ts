import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const read = (name: string) => readFileSync(fileURLToPath(new URL(name, import.meta.url)), 'utf8');
const print = read('./print.css');
const main = read('../main.tsx');

/** Text inside the first `{ ... }` block that follows `marker` in `source`. */
function blockAfter(source: string, marker: string): string {
  const start = source.indexOf(marker);
  if (start < 0) throw new Error(`marker not found: ${marker}`);
  const open = source.indexOf('{', start);
  let depth = 0;
  for (let i = open; i < source.length; i++) {
    if (source[i] === '{') depth++;
    else if (source[i] === '}') {
      depth--;
      if (depth === 0) return source.slice(open + 1, i);
    }
  }
  throw new Error(`unclosed block after: ${marker}`);
}

const printBlock = blockAfter(print, '@media print');

/** The selector list of the rule that hides elements with display: none. */
function hideSelectors(): string {
  const m = printBlock.match(/([^{}]+)\{\s*display:\s*none\s*!important;?\s*\}/);
  if (!m) throw new Error('no display:none rule inside @media print');
  return m[1] as string;
}

describe('AC-25: printing gives a print-friendly view', () => {
  it('the app loads the print stylesheet', () => {
    expect(main).toMatch(/import\s+['"]\.\/styles\/print\.css['"]/);
  });

  it('has a print media block', () => {
    expect(print).toContain('@media print');
  });

  it.each(['button', 'input', 'select', 'textarea', 'nav'])('hides %s controls when printing', (el) => {
    expect(hideSelectors()).toMatch(new RegExp(`\\b${el}\\b`));
  });

  it('also hides elements marked as no-print', () => {
    expect(hideSelectors()).toMatch(/\.no-print/);
  });

  it('keeps the results (charts and tables) out of the hide list', () => {
    const selectors = hideSelectors();
    expect(selectors).not.toMatch(/\bsvg\b/);
    expect(selectors).not.toMatch(/\btable\b/);
  });

  it('prints black text on a white background', () => {
    expect(printBlock).toMatch(/color:\s*#000/);
    expect(printBlock).toMatch(/background:\s*#fff/);
  });

  it('removes the on-screen page width so the result fills the paper', () => {
    expect(blockAfter(printBlock, 'main {')).toMatch(/max-width:\s*none/);
  });
});
