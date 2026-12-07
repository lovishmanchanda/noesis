import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  BigHistogram,
  BoxPlots,
  CurvePlot,
  Heatmap,
  LabelledBars,
  ScatterPlot,
  short,
  ticks,
} from '../src/components/Graphs';

describe('axis ticks', () => {
  it('chooses round values inside the range', () => {
    expect(ticks(0, 100, 5)).toEqual([0, 25, 50, 75, 100]);
    const t = ticks(3.2, 97.9, 5);
    expect(t[0]).toBeGreaterThanOrEqual(3.2);
    expect(t.at(-1)).toBeLessThanOrEqual(97.9 + 1e-6);
    expect(t.length).toBeGreaterThanOrEqual(3);
  });

  it('copes with negative ranges, tiny ranges and a range of one value', () => {
    expect(ticks(-50, 50, 5)).toContain(0);
    const small = ticks(0.001, 0.004, 4);
    expect(small.length).toBeGreaterThanOrEqual(3);
    expect(ticks(7, 7)).toEqual([7]);
  });
});

describe('short numbers', () => {
  it('keeps axis labels brief', () => {
    expect(short(0)).toBe('0');
    expect(short(0.123)).toBe('0.12');
    expect(short(12.34)).toBe('12.3');
    expect(short(250.9)).toBe('251');
    expect(short(12500)).toBe('13k');
    expect(short(2_300_000)).toBe('2.3M');
    expect(short(-12500)).toBe('-13k');
  });
});

describe('the graphs draw without broken numbers', () => {
  const html = (node: React.ReactElement): string => renderToStaticMarkup(node);
  const clean = (markup: string): void => {
    expect(markup).not.toMatch(/NaN|Infinity|undefined/);
  };

  it('draws a ROC curve and a precision-recall curve', () => {
    const roc = html(
      createElement(CurvePlot, {
        points: [
          [0, 0],
          [0.1, 0.6],
          [0.4, 0.9],
          [1, 1],
        ],
        xLabel: 'false alarms',
        yLabel: 'found',
        label: 'ROC curve',
        reference: { from: [0, 0], to: [1, 1], name: 'A coin toss' },
      }),
    );
    expect(roc).toContain('<path');
    clean(roc);
  });

  it('draws a scatter, a heatmap, boxes and bars', () => {
    const scatter = html(
      createElement(ScatterPlot, {
        data: {
          kind: 'scatter',
          x: 'a',
          y: 'b',
          groups: ['yes', 'no'],
          points: [
            [1, 2, 0],
            [2, 3, 1],
            [3, 1, 0],
          ],
          rows: 3,
          used: 3,
          shown: 3,
          correlation: -0.02,
        },
      }),
    );
    expect(scatter.match(/<circle/g)).toHaveLength(3);
    clean(scatter);
    const same = html(
      createElement(ScatterPlot, {
        data: {
          kind: 'scatter',
          x: 'a',
          y: 'b',
          groups: [],
          points: [[5, 5, 0]],
          rows: 1,
          used: 1,
          shown: 1,
          correlation: null,
        },
      }),
    );
    clean(same);
    const heat = html(
      createElement(Heatmap, {
        data: {
          kind: 'correlation',
          columns: ['a', 'b', 'c'],
          matrix: [
            [1, 0.5, null],
            [0.5, 1, -0.3],
            [null, -0.3, 1],
          ],
        },
      }),
    );
    clean(heat);
    expect(heat).not.toContain('-0.00');
    const boxes = html(
      createElement(BoxPlots, {
        label: 'boxes',
        boxes: [{ name: 'a', min: 1, q1: 2, median: 3, q3: 4, max: 5, colour: 'red' }],
      }),
    );
    clean(boxes);
    clean(
      html(
        createElement(LabelledBars, {
          label: 'bars',
          items: [
            { name: 'a', value: 0 },
            { name: 'b', value: 0 },
          ],
        }),
      ),
    );
    clean(html(createElement(BigHistogram, { counts: [0, 0, 0], min: 4, max: 4, label: 'flat' })));
  });
});
