import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const read = (name: string) => readFileSync(fileURLToPath(new URL(name, import.meta.url)), 'utf8');
const theme = read('./theme.css');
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

// `any` values: lookups of missing variables are asserted by the tests themselves.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Vars = Record<string, any>;

function vars(block: string): Vars {
  const out: Vars = {};
  for (const m of block.matchAll(/--([\w-]+)\s*:\s*([^;]+);/g)) out[m[1] as string] = (m[2] as string).trim();
  return out;
}

const lightVars = vars(blockAfter(theme, ':root {'));
const darkOverrides = vars(blockAfter(blockAfter(theme, '@media (prefers-color-scheme: dark)'), ':root {'));
const darkVars = { ...lightVars, ...darkOverrides };
const printOverrides = vars(blockAfter(blockAfter(print, '@media print'), ':root {'));
const printVars = { ...lightVars, ...printOverrides };

function rgb(hex: string): [number, number, number] {
  const h = hex.trim().replace('#', '');
  if (!/^[0-9a-f]{6}$/i.test(h)) throw new Error(`not a 6-digit hex colour: ${hex}`);
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
}

function luminance(hex: string): number {
  const [r, g, b] = rgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio between two hex colours. */
function contrast(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Hue in degrees (0–360) of a hex colour. */
function hue(hex: string): number {
  const [r, g, b] = rgb(hex).map((v) => v / 255) as [number, number, number];
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  if (d === 0) return 0;
  let h: number;
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}

const modes: Record<string, Vars> = {
  light: lightVars,
  dark: darkVars,
  print: printVars,
};

describe('AC-27: light and dark mode are readable', () => {
  it('the app loads theme.css, so the tokens apply to the rendered page', () => {
    expect(main).toMatch(/import\s+['"]\.\/styles\/theme\.css['"]/);
  });

  it('declares both colour schemes, following prefers-color-scheme', () => {
    expect(theme).toMatch(/color-scheme:\s*light dark/);
    expect(theme).toContain('@media (prefers-color-scheme: dark)');
  });

  it('the dark block actually changes the background and text colours', () => {
    expect(darkOverrides['bg']).toBeDefined();
    expect(darkOverrides['text']).toBeDefined();
    expect(darkOverrides['bg']).not.toBe(lightVars['bg']);
    expect(darkOverrides['text']).not.toBe(lightVars['text']);
  });

  it.each(Object.keys(modes))('%s mode: body text meets WCAG AA 4.5:1 on the background', (mode) => {
    const v = modes[mode] as Vars;
    expect(contrast(v['text'], v['bg'])).toBeGreaterThanOrEqual(4.5);
  });

  it.each(Object.keys(modes))('%s mode: muted text meets WCAG AA 4.5:1 on the surface', (mode) => {
    const v = modes[mode] as Vars;
    expect(contrast(v['text-muted'], v['surface'])).toBeGreaterThanOrEqual(4.5);
  });

  it.each(['light', 'dark'])('%s mode: focus ring meets 3:1 against the background', (mode) => {
    const v = modes[mode] as Vars;
    expect(contrast(v['focus'], v['bg'])).toBeGreaterThanOrEqual(3);
  });
});

describe('AC-30: charts use one colour family with the 85% highlighted', () => {
  const chartKeys = ['chart-accent', 'chart-muted-1', 'chart-muted-2', 'chart-muted-3'];

  it.each(['light', 'dark'])('%s mode: every chart colour is defined and in the same blue hue family', (mode) => {
    const v = modes[mode] as Vars;
    for (const k of chartKeys) {
      expect(v[k], `--${k} is defined`).toBeDefined();
      const h = hue(v[k]);
      expect(h, `--${k} (${v[k]}) hue`).toBeGreaterThanOrEqual(195);
      expect(h, `--${k} (${v[k]}) hue`).toBeLessThanOrEqual(225);
    }
  });

  it('dark mode defines its own chart colours', () => {
    expect(darkOverrides['chart-accent']).toBeDefined();
    expect(darkOverrides['chart-muted-1']).toBeDefined();
  });

  it.each(['light', 'dark'])('%s mode: the accent (recommended 85%%) is the strongest chart colour against the surface', (mode) => {
    const v = modes[mode] as Vars;
    const accent = contrast(v['chart-accent'], v['surface']);
    for (const k of ['chart-muted-1', 'chart-muted-2', 'chart-muted-3']) {
      expect(accent, `accent vs --${k}`).toBeGreaterThan(contrast(v[k], v['surface']));
    }
  });

  it.each(['light', 'dark'])('%s mode: the accent is distinct from the muted tints', (mode) => {
    const v = modes[mode] as Vars;
    const values = [v['chart-accent'], v['chart-muted-1'], v['chart-muted-2'], v['chart-muted-3']];
    expect(new Set(values.map((x) => x.toLowerCase())).size).toBe(4);
  });

  it('the accent is readable as a non-text graphic (3:1) on the surface in both modes', () => {
    expect(contrast(lightVars['chart-accent'], lightVars['surface'])).toBeGreaterThanOrEqual(3);
    expect(contrast(darkVars['chart-accent'], darkVars['surface'])).toBeGreaterThanOrEqual(3);
  });
});

describe('task: calm typography, visible focus, and the visually-hidden class', () => {
  it('uses a system font stack and comfortable body line height', () => {
    expect(lightVars['font']).toMatch(/system-ui/);
    const bodyBlock = blockAfter(theme, 'body {');
    const lh = /line-height:\s*([\d.]+)/.exec(bodyBlock);
    expect(lh).not.toBeNull();
    expect(parseFloat(lh![1] as string)).toBeGreaterThanOrEqual(1.5);
  });

  it('shows a visible focus outline for keyboard users', () => {
    const focusBlock = blockAfter(theme, ':focus-visible {');
    expect(focusBlock).toMatch(/outline:\s*\d+px solid/);
  });

  it('defines a reusable .visually-hidden class that keeps content for screen readers', () => {
    const hidden = blockAfter(theme, '.visually-hidden {');
    expect(hidden).toMatch(/position:\s*absolute/);
    expect(hidden).toMatch(/width:\s*1px/);
    expect(hidden).toMatch(/height:\s*1px/);
    expect(hidden).toMatch(/overflow:\s*hidden/);
    expect(hidden).not.toMatch(/display:\s*none/);
  });
});

describe('AC-27: component styles follow light and dark mode', () => {
  // Component CSS must take its colours from the theme tokens (var(--...)), so the dark
  // theme applies. A hard-coded hex or rgb() value stays the same in dark mode.
  const stylesDir = fileURLToPath(new URL('..', import.meta.url));
  const componentsDir = join(stylesDir, 'components');
  const moduleFiles = [
    ...readdirSync(componentsDir).filter((f) => f.endsWith('.module.css')).map((f) => join(componentsDir, f)),
    join(stylesDir, 'App.module.css'),
  ];

  it('finds the component stylesheets to check', () => {
    expect(moduleFiles.length).toBeGreaterThan(5);
  });

  it.each(moduleFiles.map((f) => [f.slice(stylesDir.length)]))('%s takes its colours from theme tokens', (name) => {
    const file = join(stylesDir, name as string);
    // A var() fallback such as var(--danger, #b3261e) is a token, so it is removed before the check.
    const css = readFileSync(file, 'utf8').replace(/var\([^()]*\)/g, '');
    const literals = css.match(/#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?)\(/g) ?? [];
    expect(literals, `hard-coded colours in ${name}`).toEqual([]);
  });
});
