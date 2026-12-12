import { describe, expect, it } from 'vitest';
import { defaultSpace, searchSeconds, settingsFromSpace } from '../src/training/search';

describe('settings search', () => {
  it('offers the ranges the registry marks for tuning, with their scale', () => {
    const forest = defaultSpace('random_forest', 'regression');
    expect(Object.keys(forest).sort()).toEqual(['max_depth', 'n_estimators']);
    expect(forest['n_estimators']).toMatchObject({ type: 'int', range: [50, 500] });
    const ridge = defaultSpace('ridge', 'regression');
    expect(ridge['alpha']?.scale).toBe('log');
    expect(defaultSpace('linear_regression', 'regression')).toEqual({});
  });

  it('every model that has tunable settings gives a range with the lowest value first', () => {
    for (const id of [
      'ridge',
      'lasso',
      'elastic_net',
      'random_forest',
      'extra_trees',
      'gradient_boosting',
      'hist_gradient_boosting',
      'lightgbm',
      'adaboost',
      'knn',
      'svm',
      'mlp',
      'decision_tree',
      'logistic_regression',
    ]) {
      for (const task of ['regression', 'classification'] as const) {
        for (const [name, s] of Object.entries(defaultSpace(id, task)))
          expect(s.range[0], `${id}.${name}`).toBeLessThan(s.range[1]);
      }
    }
  });

  it('estimates the time from the number of fits, each on part of the training rows', () => {
    const one = searchSeconds('random_forest', 30_000, 10, { nTrials: 1, folds: 3 });
    const many = searchSeconds('random_forest', 30_000, 10, { nTrials: 10, folds: 3 });
    expect(many).toBeCloseTo(one * 10);
    expect(searchSeconds('random_forest', 30_000, 10, { nTrials: 1, folds: 6 })).toBeGreaterThan(
      one,
    );
  });
});

describe('the search time estimate', () => {
  it('counts the rounds being searched, not the default', () => {
    const space = {
      n_estimators: {
        type: 'int' as const,
        range: [50, 500] as [number, number],
        scale: 'linear' as const,
      },
    };
    const settings = settingsFromSpace('lightgbm', space);
    expect(settings.rounds).toBe(275);
    const plain = searchSeconds('lightgbm', 30_000, 30, { nTrials: 12, folds: 3 });
    const aware = searchSeconds('lightgbm', 30_000, 30, { nTrials: 12, folds: 3 }, { settings });
    expect(aware).toBeGreaterThan(plain * 2);
  });

  it('takes the longer of the guess and what a real run of the model took', () => {
    const guess = searchSeconds('lightgbm', 30_000, 30, { nTrials: 12, folds: 3 });
    const measured = searchSeconds(
      'lightgbm',
      30_000,
      30,
      { nTrials: 12, folds: 3 },
      { lastFitSeconds: 6 },
    );
    expect(measured).toBeCloseTo(6 * (2 / 3) * 36, 5);
    expect(measured).toBeGreaterThan(guess);
    // a fast earlier run never makes the estimate shorter than the guess
    expect(
      searchSeconds('lightgbm', 30_000, 30, { nTrials: 12, folds: 3 }, { lastFitSeconds: 0.001 }),
    ).toBe(guess);
  });
});
