# Decisions

Operator's answers from the plan.

1. **Health check wording.** AC-22 / feature 6 say "3× larger than anything seen in the history window". Build the `docs/METHOD.md` definition: remaining items (high end) > 3 × the total finished across the sample.
2. **Saved scenarios (AC-26).** Kept in localStorage in this browser. A shared URL carries only the current scenario, not saved ones. AC-6 applies to the current scenario and its results only.
3. **Compare chart (AC-26).** Each saved scenario keeps its own settings (history window, scope change), which may differ. A set may mix Question A and Question B, up to 3 in total. The chart shows one question type at a time, with a switch when both exist.
4. **Date parsing (AC-4, AC-9).** Default format DD/MM/YYYY; the user can pick DD/MM/YYYY, MM/DD/YYYY or ISO.
6. **Theme (AC-27, AC-30).** Light/dark follows `prefers-color-scheme` only; no manual toggle (none in the spec). Charts use one blue family: `--chart-accent` for the recommended 85%, `--chart-muted-1..3` for the rest. Print styles hide buttons and form controls (AC-25).
5. **Bad input rows.** Each CSV row is one completed item; rows are counted per week. Rows with an empty or unreadable date are skipped; the preview shows how many and which. They don't block the forecast. If no row has a readable date, there is no forecast, only a message saying why. In the weekly table only whole numbers ≥ 0 are accepted; anything else is flagged next to the cell and must be fixed.
