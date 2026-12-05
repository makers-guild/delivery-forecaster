import type { HealthWarning } from '../engine/health.js';
import { CAPPED_TEXT, formatDate } from '../components/format.js';
import type { ForecastResult } from '../worker/forecastClient.js';
import type { Scenario } from './scenario.js';

export interface SummaryInput {
  scenario: Scenario;
  result: ForecastResult;
  warnings: HealthWarning[];
  /** Share link for the scenario. */
  link: string;
}

function range(low: number, high: number, suffix = ''): string {
  return low === high ? `${low}${suffix}` : `${low}-${high}${suffix}`;
}

function sampledWeeks(s: Scenario): number {
  if (s.history.length === 0) return 0;
  const excluded = s.excluded.filter((i) => i >= s.window.start && i <= s.window.end).length;
  return Math.max(0, s.window.end - s.window.start + 1 - excluded);
}

/** Plain text for Slack or email: question, inputs, percentiles, recommendation, warnings, seed, link. */
export function buildSummary({ scenario: s, result, warnings, link }: SummaryInput): string {
  const lines: string[] = [];
  const scope = s.scopeLow === 0 && s.scopeHigh === 0 ? 'none' : `${range(s.scopeLow, s.scopeHigh, '%')} growth`;

  if (result.kind === 'A') {
    lines.push(`Forecast: When will ${range(s.remainingLow, s.remainingHigh)} items be done?`);
    lines.push('');
    lines.push('Inputs');
    lines.push(`- Remaining items: ${range(s.remainingLow, s.remainingHigh)}`);
    lines.push(`- Start date: ${formatDate(s.startDate)}`);
  } else {
    lines.push(`Forecast: How many items can we finish by ${formatDate(s.targetDate)}?`);
    lines.push('');
    lines.push('Inputs');
    lines.push(`- Start date: ${formatDate(s.startDate)}`);
    lines.push(`- Target date: ${formatDate(s.targetDate)}`);
  }
  lines.push(`- Weeks of history sampled: ${sampledWeeks(s)}`);
  lines.push(`- Scope change: ${scope}`);
  lines.push(`- Simulation runs: ${s.runs}`);
  lines.push('');
  lines.push('Results');

  const dateText = (v: { date: string | null; capped: boolean }) =>
    v.capped || v.date === null ? CAPPED_TEXT : formatDate(v.date);

  let sentence = '';
  if (result.kind === 'A') {
    for (const r of result.rows) lines.push(`- ${r.percentile}%: ${dateText(r.value)}`);
    const at85 = result.rows.find((r) => r.percentile === 85)!.value;
    sentence = at85.capped
      ? "We can't give an 85% date: it would take more than 1,000 weeks."
      : `We're 85% confident of finishing by ${dateText(at85)}.`;
  } else if (result.lessThanAWeek) {
    lines.push('- The target date is less than a week away, so there is nothing to forecast.');
  } else {
    for (const r of result.rows) lines.push(`- ${r.percentile}%: at least ${r.value} items`);
    const at85 = result.rows.find((r) => r.percentile === 85)!.value;
    sentence = `We're 85% confident of completing at least ${at85} items by ${formatDate(s.targetDate)}.`;
  }
  if (sentence) {
    lines.push('');
    lines.push(sentence);
  }

  if (warnings.length > 0) {
    lines.push('');
    lines.push('Warnings');
    for (const w of warnings) lines.push(`- ${w.message}`);
  }

  lines.push('');
  lines.push(`Seed: ${s.seed}`);
  lines.push(`Link: ${link}`);
  return lines.join('\n');
}
