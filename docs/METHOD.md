# How the forecast works

Status: **approved by the owner on 2026-12-03.** It is binding.

Items marked **(choice)** are not settled by the brief. The owner approved them as written.

## Weekly history
- The history is a list of whole numbers: items finished in each week.
- From a CSV, dates are read as calendar dates with no time zones and grouped into weeks that start on Monday. **(choice)**
- Weeks between the first and last completion with nothing finished count as 0.
- The week containing today is left out if it is in the data, because it isn't over. **(choice)**
- You choose a window of weeks and can exclude any of them. What remains is the **sample**.
- If the sample is empty or every week in it is 0, there is no forecast, only a message saying why. **(choice)**

## One simulated week
Pick one week from the sample at random, each equally likely, with replacement. That many items get finished.

Simulated weeks are counted in blocks of 7 days **from your start date**, not calendar weeks. So "rounded up to the end of the week" means the end of the block in which the last item finishes: finishing in week *n* gives start date + 7 × *n* days. This is what makes 50 items at 5 a week land exactly 10 weeks after the start (AC-1). **(choice)**

## Question A: when will N items be done?
For each of 10,000 runs:
1. Take the remaining items. For a range, pick a whole number from low to high, each equally likely.
2. Apply scope growth: pick a percentage evenly from your low–high range (0 if not set). Items become N × (1 + growth), rounded up. A tiny tolerance stops 50 × 1.1 becoming 56.
3. Simulate weeks until the total finished reaches that number. The result is the number of weeks.

A run stops at 1,000 weeks and is reported as "more than 1,000 weeks". **(choice)**

## Question B: how many items by date D?
- Only whole weeks count: weeks = (D − start date) ÷ 7, rounded down. **(choice)**
- If that is 0, say that the date is less than a week away.
- For each run, simulate that many weeks and add up the items.
- With scope growth, the total is divided by (1 + growth) and rounded down, giving how much of **today's** scope gets done. **(choice)**

## Reading percentiles
Sort the 10,000 results.
- **Question A**, p%: the smallest number of weeks such that at least p% of runs finished in that many or fewer.
- **Question B**, p%: the largest number of items such that at least p% of runs finished that many or more.

So for A, higher confidence means a later date; for B, fewer items. The table shows 50, 70, 85 and 95%. 85% is the highlighted one.

## Randomness and the seed
- A small seedable generator (mulberry32) is used, never `Math.random`, except to pick a new seed. **(choice)**
- The seed is a whole number from 0 to 4,294,967,295, shown under "advanced" and included in the shared URL.
- Week picks use one random stream; item ranges and scope growth use a second one derived from the same seed. Turning scope growth on therefore leaves the week picks unchanged, so the median can never get earlier (AC-3). **(choice)**
- Each run gets its own streams, derived from the seed and the run number, so a run that needs more weeks doesn't shift the runs after it.
- The same data, settings and seed always give the same results (AC-2, AC-6). The URL holds the start date, so a shared forecast doesn't move with the calendar.

## Health checks
All are warnings only. The thresholds are not in the brief. **(choice)**

| Warning | Shown when |
|---|---|
| Not much history | the sample has fewer than 8 weeks |
| The process may have changed | the sample has at least 8 weeks, and the averages of its first and second halves differ by more than 40% of the overall average. With an odd count, the middle week is left out |
| Many weeks with nothing finished | at least 25% of sample weeks are 0 |
| Very large backlog | remaining items (the high end of a range) are more than 3 × the total finished across the sample |

## What this can't tell you
It assumes the coming weeks will look like the sampled ones. It forecasts a team, never a person.
