# Sample vaccination cards

| Cards | Images | Dose precision | Dose recall | Exact date on matches | Corrections |
|---|---:|---:|---:|---:|---:|
| All | 15 | 60/60 | 60/60 | 56/60 | 4 |
| en | 8 | 32/32 | 32/32 | 28/32 | 4 |
| hi | 7 | 28/28 | 28/28 | 28/28 | 0 |
| printed | 5 | 20/20 | 20/20 | 16/20 | 4 |
| handwritten-style | 10 | 40/40 | 40/40 | 40/40 | 0 |
| distorted | 7 | 28/28 | 28/28 | 24/28 | 4 |

Gemini 3.1 Flash-Lite returned 15 of 15 cards. Each card is matched independently by item code, once per row. Corrections count wrong dates plus the larger of missing and surplus rows per card. A missing response counts as missing rows. Distorted cards overlap other groups. Synthetic dates and combinations are arbitrary, with simulated handwriting using styled fonts. This is a pipeline check, with no clinical validation.

Reproduce from the repository root with Node 22, Playwright Chromium and the existing server key. Run `node --env-file=.env.local --experimental-strip-types data-science/card-scan/evaluate.mjs` to resume missing predictions, then execute the notebook from this folder. On Windows the generator uses Comic Sans MS and Nirmala UI. No real cards are used.
