# Decisions

Operator's answers from the plan.

1. **Health check wording.** AC-22 / feature 6 say "3× larger than anything seen in the history window". Build the `docs/METHOD.md` definition: remaining items (high end) > 3 × the total finished across the sample.
2. **Saved scenarios (AC-26).** Kept in localStorage in this browser. A shared URL carries only the current scenario, not saved ones. AC-6 applies to the current scenario and its results only.
3. **Compare chart (AC-26).** Each saved scenario keeps its own settings (history window, scope change), which may differ. A set may mix Question A and Question B, up to 3 in total. The chart shows one question type at a time, with a switch when both exist.
4. **Date parsing (AC-4, AC-9).** Default format DD/MM/YYYY; the user can pick DD/MM/YYYY, MM/DD/YYYY or ISO.
6. **Theme (AC-27, AC-30).** Light/dark follows `prefers-color-scheme` only; no manual toggle (none in the spec). Charts use one blue family: `--chart-accent` for the recommended 85%, `--chart-muted-1..3` for the rest. Print styles hide buttons and form controls (AC-25).
5. **Bad input rows.** Each CSV row is one completed item; rows are counted per week. Rows with an empty or unreadable date are skipped; the preview shows how many and which. They don't block the forecast. If no row has a readable date, there is no forecast, only a message saying why. In the weekly table only whole numbers ≥ 0 are accepted; anything else is flagged next to the cell and must be fixed.

7. **Accessibility audit (AC-29).** `src/App.test.tsx` walks every input tab and asserts each input, select, textarea and button has an accessible name (aria-label, aria-labelledby, label or text) and that none has a positive or negative tabindex, so all controls are reachable in natural tab order. Sliders and tabs use native or ARIA roles already covered by component tests.
8. **Contrast (AC-27).** `src/styles/theme.test.ts` checks WCAG ratios in light and dark: body and muted text at least 4.5:1, focus ring and chart accent at least 3:1. Component stylesheets must not hard-code colours (checked in `theme.test.ts`): they use tokens only. Added a `--danger` token (light `#b00020`, dark `#ff8a95`) for errors, and the run chart uses `--text-muted`, `--text`, `--chart-accent` and `--chart-muted-2`, so charts and errors follow the dark theme.
9. **Performance (AC-7).** Simulation runs in a Web Worker (`src/worker/`), so the UI thread only posts a job and renders the result. A test runs 10,000 runs of Question A in-process and asserts it takes under 1 second (a warm second run, after one warm-up). On the dev machine it is a small fraction of that. Because it runs off the main thread, typing and scrolling stay responsive while it works.
10. **Build (AC-8).** `npm test`, `npm run lint` and `npm run build` are the release gate.
11. **Default dates (hand fix after the Relay run).** A new forecast starts on today's local date and targets 8 weeks later. A shared link keeps the dates saved in it. The build had fixed both dates in early 2026.
