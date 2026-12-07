# Rule audit on public datasets

Until now the rules had only been tried on two small generated sample files. This audit runs them on five well-known public tables, with the real engine, and then does what a beginner would do: apply the advice one suggestion at a time, train three models, and read the advice that comes after the runs.

## How it was done

`experiments/rule-audit/` holds everything needed to repeat it:

- `fetch.py` downloads the five files into `.local/datasets/` (ignored by git, deleted when the work was done).
- `bridge.py` opens a file, runs the early steps and trains pipelines with the same Python code the page runs, but natively.
- `audit.test.ts` builds each project the way the app does (default column roles, the app's own pipeline builder, the app's own way of applying a suggestion) and runs all rules.

```bash
.local/env/bin/python experiments/rule-audit/fetch.py
pnpm vitest run --config experiments/rule-audit/vitest.config.ts
```

The raw results are written to `.local/rule-audit.json`. The audit is not part of the normal test run, because it needs the downloaded files.

| Dataset | Rows × columns | Predicts | Why it was chosen |
|---|---|---|---|
| Iris | 150 × 5 | species (3 balanced classes) | tiny and clean: the rules should stay almost silent |
| Titanic | 891 × 12 | survived | missing values, text columns with many values, identifier-like columns |
| Telco churn | 7,043 × 21 | churned | 15 yes-or-no text columns, a number column stored as text, uneven classes |
| Adult income | 48,842 × 15 | income above 50K | 48,842 rows, text columns with 16 to 41 values, `?` for missing |
| California housing | 20,640 × 9 | median house value | all numbers, very long tails |

Three models were trained on each: logistic or linear regression (the baseline), a random forest and a neural network, each with the "balanced" preset. The random forest was also tested once on the test rows.

## What was found, and what was changed

| # | Finding | Change |
|---|---|---|
| 1 | **A `?` or a blank space in a column was read as a value.** Adult uses `?` for missing in three columns (6,465 cells). Telco has 11 blank `TotalCharges` cells, which made the whole column text, and 4,655 "categories". Nothing said so. | New rule **D06**: when a text column holds a stand-in such as `?`, `-`, a blank space or `unknown`, offer to read it as empty. The profile now reports these cells. The load setting for missing markers also reaches the saved pipeline and the exported code, which it did not before. Applying the suggestion re-reads the file. |
| 2 | **No advice for extreme values, though the Missing values screen can handle them.** California housing has rooms per house up to 141 and occupants per house up to 1,243, and no suggestion appeared. | New rule **C10** (from the design catalogue): at least 1% of rows beyond the usual fence and the furthest value 8 standard deviations from the middle. A first version used the width of the middle half and flagged Adult's hours per week (28% "extreme"), because most people work exactly 40; the standard-deviation measure does not. |
| 3 | **No advice for long tails.** | New rule **C11** (from the design catalogue): all values above zero and skew above 2, offer the logarithm as a new column. A first version also left out the original column, which made the engine reject the result when a clip had been applied to it, so the original is kept. |
| 4 | **A gap between the two category rules.** C08 covered up to 15 values, C09 more than 50. Adult's `education` (16 values) and `native-country` (41) got no advice, and training stopped with "these columns are not numbers yet". | Both now meet at 30. A test checks that every count from 2 to 600 is covered by exactly one of them. |
| 5 | **The scaling warning fired for plain linear regression**, whose predictions do not depend on units. It also wrote "a mlp model". | Linear regression removed from the list; models are named the way a person does ("neural network"). The "run a baseline first" suggestion adds scaling only when the baseline is logistic regression. |
| 6 | **The overfitting warning fired on every random forest**, including California housing, where the forest had the best score on new rows of the three models. | When a forest or boosted-tree model has the best validation score of all runs, the same message is shown as a tip, with a different explanation. Any other model with that gap, or a forest that is not the best, still gets the warning. |
| 7 | **Removing a column after another step was set up for it broke the run** ("no such column"). Found when the audit applied "fill" or "encode" and then "remove column" for the same column. | Removing a column now also takes it out of steps already set up for it, and drops a step left with no columns. |
| 8 | Small wording: "1 rows", "(0%)" for a share under half a percent. | "1 row", "<1%". |

## What fired where

After applying the advice and training (S = tip, W = warning):

| Rule | Iris | Titanic | Telco | Adult | California |
|---|---|---|---|---|---|
| D01 few rows | W | | | | |
| D06 stand-in for missing | | | W | W | |
| C04 mostly missing | | W | | | |
| C05 / C06 some missing | | W | | | |
| C08 few categories | | S | S | S | |
| C09 many categories | | W | W | W | |
| C10 extreme values | | S | | S | S |
| C11 long tail | | | | | S |
| S01 keep class shares | S | S | S | S | |
| M01 needs scaling (neural network) | W | W | W | W | W |
| M04 no baseline | S | S | S | S | S |
| M05 neural network on few rows | W | W | | | |
| M09 slow network in the browser | | | | S | |
| R01 overfitting | | S (forest best) | W | W | S (forest best) |
| R03 not better than baseline | W | | W | W | |
| R06 not converged | S | | | | |
| R09 ready for the final test | info | info | info | info | info |

Reading the table:

- **Iris** stays quiet except for the size warning and the honest finding that a baseline beats the forest and the network, which it does.
- **Quiet where it should be:** nothing fired on Telco for correlation or leakage (C12), and no dataset triggered the rare-class rule (T04): the smallest class is 24% (Adult) and 26% (Telco), above the 10% limit, so the split rule S01 is the one that applies. The limit was left at 10%.
- **Telco gets 15 identical "few categories" tips** (one per yes-or-no column). They are all in the "More" list and the Features screen applies them together, so they were left at first. Afterwards more than three such columns became one grouped suggestion that covers all of them.

## Scores that came out

Validation scores of the three runs (F1 for categories, RMSE for numbers). They are not tuned; they show that the whole path from the file to a score works on real data, and that the baseline is hard to beat on small tables.

| Dataset | Baseline | Random forest | Neural network |
|---|---|---|---|
| Iris | 1.000 | 0.958 | 0.958 |
| Titanic | 0.701 | 0.725 | 0.729 |
| Telco | 0.561 | 0.542 | 0.562 |
| Adult | 0.602 | 0.594 | 0.621 |
| California (RMSE, lower is better) | 0.643 | 0.512 | 0.525 |

## What this audit does not cover

- Only advice a person would see in the normal flow was checked. Time-based and grouped splits, the rules about the loss curve (R05, R07), the missed-class rule (R10) and the test-gap rule (R11) did not fire on these files, so their thresholds are still untested on real data.
- Neither the Windows laptop nor Firefox was involved; the audit ran natively on one Mac.
- Five datasets are a start. The thresholds are still starting values (see [rule-engine.md](../design/rule-engine.md)), and the beta needs people's own files.
