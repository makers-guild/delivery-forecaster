import { describe, expect, it } from 'vitest';
import { formatDate } from '../components/format.js';
import { simulateA, simulateB } from '../engine/simulate.js';
import { defaultScenario } from './scenario.js';
import type { Scenario } from './scenario.js';
import { buildSummary } from './summary.js';

const weeks = Array.from({ length: 10 }, (_, i) => ({ start: '2026-01-05', label: `w${i}`, count: 5 }));
const base: Scenario = {
  ...defaultScenario(),
  history: weeks,
  window: { start: 0, end: 9 },
  remainingLow: 40,
  remainingHigh: 50,
  startDate: '2026-01-05',
  targetDate: '2026-03-02',
  seed: 777,
};
const sample = weeks.map((w) => w.count);
const link = 'https://example.com/app/#s=abc';

describe('buildSummary (AC-24)', () => {
  it('Question A: has question, inputs, 50/70/85/95, sentence, seed and link', () => {
    const result = simulateA({ sample, startDate: base.startDate, seed: base.seed, remaining: { low: 40, high: 50 } });
    const text = buildSummary({ scenario: base, result, warnings: [], link });
    expect(text).toContain('When will 40-50 items be done?');
    expect(text).toContain('Remaining items: 40-50');
    expect(text).toContain('Start date: 5 January 2026');
    for (const p of [50, 70, 85, 95]) expect(text).toContain(`- ${p}%:`);
    expect(text).toMatch(/We're 85% confident of finishing by \d+ \w+ \d{4}\./);
    expect(text).toContain('Seed: 777');
    expect(text).toContain(`Link: ${link}`);
    expect(text).not.toContain('Warnings');
  });

  it('Question B: reads percentiles as at least N items', () => {
    const s: Scenario = { ...base, question: 'B' };
    const result = simulateB({ sample, startDate: s.startDate, seed: s.seed, targetDate: s.targetDate });
    const text = buildSummary({ scenario: s, result, warnings: [], link });
    expect(text).toContain('How many items can we finish by 2 March 2026?');
    expect(text).toMatch(/- 85%: at least \d+ items/);
    expect(text).toMatch(/We're 85% confident of completing at least \d+ items by 2 March 2026\./);
  });

  it('Question A: lists 50, 70, 85, 95 in order and the sentence uses the 85% date', () => {
    const result = simulateA({ sample, startDate: base.startDate, seed: base.seed, remaining: { low: 40, high: 50 } });
    const text = buildSummary({ scenario: base, result, warnings: [], link });
    const percentLines = text.split('\n').filter((l) => /^- (50|70|85|95)%:/.test(l));
    expect(percentLines.map((l) => l.slice(2, l.indexOf('%')))).toEqual(['50', '70', '85', '95']);
    const row85 = result.rows.find((r) => r.percentile === 85)!;
    expect(row85.value.capped).toBe(false);
    const date85 = formatDate(row85.value.date!);
    expect(text).toContain(`- 85%: ${date85}`);
    expect(text).toContain(`We're 85% confident of finishing by ${date85}.`);
  });

  it('lists warnings and scope change', () => {
    const s: Scenario = { ...base, scopeLow: 10, scopeHigh: 20 };
    const result = simulateA({ sample, startDate: s.startDate, seed: s.seed, remaining: 40 });
    const text = buildSummary({
      scenario: s,
      result,
      warnings: [{ code: 'little-history', severity: 'warning', message: 'Not much history.' }],
      link,
    });
    expect(text).toContain('Scope change: 10-20% growth');
    expect(text).toContain('Warnings\n- Not much history.');
  });
});
