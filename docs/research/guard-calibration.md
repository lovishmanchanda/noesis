# Calibrating the memory and time guard

The Train screen estimates memory and time before a run, and warns or refuses when the browser would struggle (`apps/web/src/training/guard.ts`). The first version used factors from the 600-row sample and one Mac. This run measured them on tables of up to a million rows. It closes backlog item B06 for the Mac; the same script should be repeated on Windows.

## Method

[experiments/guard-calibration](../../experiments/guard-calibration) generates a table of `rows` by 10 number columns plus a target, writes it to Pyodide's file system, and runs the app's own `session.run_train` on it: a random split, scaling, one model, one holdout validation. Pyodide 314.0.7 ran in Node 26 on a MacBook Air M2, which is the same WebAssembly runtime the browser uses, without the page. One run per cell, one fresh process each, with scikit-learn and the data libraries already loaded before the first reading.

- **Memory** is the size of the WebAssembly heap after the run, minus its size after the libraries loaded. The heap only grows, so the final size is the peak. The factor is that growth divided by the size of the feature table (rows × 10 × 8 bytes).
- **Time** is the model step, and the whole run. Both include about 1.9 s, paid once, to import scikit-learn's modules.

## Results

| Model | Rows | Table (MB) | Model step (s) | Whole run (s) | Heap after (MB) | Growth ÷ table |
|---|---|---|---|---|---|---|
| linear regression | 200,000 | 17.6 | 0.7 | 2.6 | 338 | 14.1 |
| ridge | 200,000 | 17.6 | 0.5 | 2.8 | 282 | 10.6 |
| lasso | 200,000 | 17.6 | 0.5 | 2.5 | 282 | 10.6 |
| decision tree | 200,000 | 17.6 | 2.4 | 4.4 | 282 | 10.6 |
| logistic regression | 200,000 | 17.6 | 0.6 | 2.7 | 282 | 10.6 |
| naive bayes | 200,000 | 17.6 | 0.6 | 2.6 | 282 | 10.6 |
| linear regression | 1,000,000 | 88 | 0.6 | 2.9 | 725 | 7.7 |
| ridge | 1,000,000 | 88 | 0.6 | 2.7 | 725 | 7.7 |
| lasso | 1,000,000 | 88 | 0.6 | 2.8 | 725 | 7.7 |
| decision tree | 1,000,000 | 88 | 13.0 | 15.3 | 873 | 9.5 |
| logistic regression | 1,000,000 | 88 | 1.2 | 3.5 | 612 | 6.2 |
| naive bayes | 1,000,000 | 88 | 1.0 | 3.2 | 719 | 7.6 |
| random forest | 50,000 | 4.4 | 6.6 | 8.6 | 338 | 56.2 |
| random forest | 200,000 | 17.6 | 28.7 | 31.0 | 904 | 49.4 |
| random forest | 500,000 | 44 | 81.0 | 84.3 | 1951 | 46.0 |
| gradient boosting | 200,000 | 17.6 | 1.7 | 3.6 | 282 | 9.1 |
| gradient boosting | 1,000,000 | 88 | 6.1 | 8.3 | 615 | 6.0 |
| mlp | 100,000 | 8.8 | 1.9 | 3.8 | 235 | 15.2 |
| mlp | 500,000 | 44 | 7.4 | 9.4 | 452 | 8.5 |
| knn | 20,000 | 1.8 | 1.9 | 4.1 | 163 | 31.2 |
| knn | 100,000 | 8.8 | 17.0 | 22.6 | 235 | 15.2 |
| svm | 2,000 | 0.2 | 0.6 | 2.5 | 163 | 312.5 |
| svm | 5,000 | 0.4 | 1.5 | 3.5 | 196 | 207.5 |
| svm | 10,000 | 0.9 | 4.9 | 7.1 | 338 | 281.2 |
| svm | 20,000 | 1.8 | 18.0 | 21.6 | 406 | 183.1 |

The decision tree and random forest ran with scikit-learn's unlimited depth. The random forest had 50 trees, XGBoost 100 rounds of depth 3, the neural network one layer of 32 units for 5 epochs, nearest neighbours 5 neighbours, and the support vector machine the rbf kernel with C = 1.

## What changed in the guard

- **Memory factors** (growth ÷ table): linear, ridge, lasso, naive Bayes 8; logistic regression 7; decision tree 10; XGBoost 7; neural network 9; nearest neighbours 16; support vector machine 150 (its kernel cache); random forest 6 plus 0.85 per tree, because its memory grows with the number of trees (46 at 50 trees). The old factors were 2 to 6, which would have let a 1,000,000-row linear model through at about a third of its real size and a 500,000-row forest at an eighth. A fixed 220 MB is added for the libraries.
- **Time estimates** were added, because several models are far slower than their memory suggests: a forest takes about 3.3 µs per row per tree; XGBoost 60 ns per row per round at depth 3; a decision tree 15 µs per row; nearest neighbours 1.5 ns per row squared (it scores the training rows too); a support vector machine 40 ns per row squared (about 16 s at 20,000 rows and 400 s at 100,000). Runs estimated at over a minute get a warning with the time; over fifteen minutes they do not start. Cross-validation multiplies the estimate by the number of rounds.
- The earlier fixed row limit for support vector machines (a warning at 20,000 rows) is replaced by these time estimates.

## Limits of these numbers

- One machine, one run per cell, in Node rather than in a browser tab. A tab adds the page's own memory and, in Chrome, caps WebAssembly memory at 4 GB, which is why the guard refuses from 2.8 GB.
- The tables are 10 number columns. The time formulas scale with the square root of the column count, which was not measured. A table with many one-hot columns is both wider and, for forests, slower.
- A forest with limited depth uses less memory and time than unlimited depth; the guard does not know the depth, so it overestimates there.
- The Windows laptop has more cores and memory but the engine is single-threaded and its start-up was slower; the same script should be run there (backlog B22).
