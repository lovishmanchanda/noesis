import { describe, expect, it } from 'vitest';
import { defaultSpace, searchSeconds } from '../src/training/search';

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
