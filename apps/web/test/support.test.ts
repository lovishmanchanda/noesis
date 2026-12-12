import { describe, expect, it } from 'vitest';
import { HELP } from '../src/components/Help';
import { FULL_SHARE, nearlyFull } from '../src/state/meter';
import { checkSupport, isPhone } from '../src/state/support';

const good = {
  WebAssembly: {},
  Worker: class {},
  indexedDB: {},
  isSecureContext: true,
  crypto: { subtle: {} },
  crossOriginIsolated: true,
  SharedArrayBuffer: class {},
};

describe('browser support', () => {
  it('has nothing to say about a browser that has everything', () => {
    expect(checkSupport(good)).toEqual({ blocking: null, warnings: [] });
  });

  it('refuses, with a way forward, when the engine cannot run at all', () => {
    expect(checkSupport({ ...good, WebAssembly: undefined }).blocking).toMatch(
      /WebAssembly.*Chrome or Edge/,
    );
    expect(checkSupport({ ...good, Worker: undefined }).blocking).toMatch(/workers/);
    expect(checkSupport({ ...good, isSecureContext: false }).blocking).toMatch(/https/);
    expect(checkSupport({ ...good, crypto: {} }).blocking).toMatch(/secure address/);
  });

  it('warns, but still runs, when storage is blocked or the page is not isolated', () => {
    const a = checkSupport({ ...good, indexedDB: undefined });
    expect(a.blocking).toBeNull();
    expect(a.warnings[0]).toMatch(/project file/);
    const b = checkSupport({ ...good, crossOriginIsolated: false });
    expect(b.blocking).toBeNull();
    expect(b.warnings[0]).toMatch(/Stop has to restart/);
  });
});

describe('the storage meter', () => {
  it('calls storage nearly full from 80% of the quota', () => {
    expect(nearlyFull(null)).toBe(false);
    expect(nearlyFull({ usedMB: 100, quotaMB: 1000, persistent: true })).toBe(false);
    expect(nearlyFull({ usedMB: FULL_SHARE * 1000, quotaMB: 1000, persistent: null })).toBe(true);
    expect(nearlyFull({ usedMB: 5, quotaMB: 0, persistent: null })).toBe(false);
  });
});

describe('the help text', () => {
  it('answers the first questions a new user has', () => {
    const titles = HELP.map((h) => h.title).join(' | ');
    for (const word of [
      'order',
      'Training, validation and test',
      'leak',
      'Overfitting',
      'scores',
      'Suggestions',
      'Expert',
      'data',
      'stuck',
    ])
      expect(titles.toLowerCase()).toContain(word.toLowerCase());
    for (const h of HELP) expect(h.body.length).toBeGreaterThan(80);
  });
});

describe('the chart table', () => {
  it('lines the series up by step and keeps the last rows', async () => {
    const { tableRows } = await import('../src/components/train/CurveChart');
    const rows = tableRows(
      [
        {
          name: 'Training',
          className: 'train',
          points: [
            { x: 1, y: 3 },
            { x: 2, y: 2 },
            { x: 3, y: 1 },
          ],
        },
        {
          name: 'Validation',
          className: 'val',
          points: [
            { x: 2, y: 2.5 },
            { x: 3, y: 2 },
          ],
        },
      ],
      2,
    );
    expect(rows).toEqual([
      { x: 2, values: [2, 2.5] },
      { x: 3, values: [1, 2] },
    ]);
  });
});

describe('the error boundary', () => {
  it('turns a thrown error into state, so a message is shown instead of a blank page', async () => {
    const { ErrorBoundary } = await import('../src/components/ErrorBoundary');
    expect(ErrorBoundary.getDerivedStateFromError(new Error('boom'))).toEqual({
      error: new Error('boom'),
    });
  });
});

describe('phone detection', () => {
  it('flags a narrow window and a mobile browser, but not a laptop or a tablet', () => {
    expect(isPhone({ innerWidth: 390, userAgent: '' })).toBe(true);
    expect(isPhone({ innerWidth: 1200, userAgentData: { mobile: true } })).toBe(true);
    expect(
      isPhone({
        innerWidth: 1200,
        userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)',
      }),
    ).toBe(true);
    expect(
      isPhone({ innerWidth: 1440, userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X)' }),
    ).toBe(false);
    expect(isPhone({ innerWidth: 820, userAgent: 'Mozilla/5.0 (iPad; CPU OS 17_0)' })).toBe(false);
  });
});
