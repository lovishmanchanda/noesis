import { beforeEach, describe, expect, it } from 'vitest';
import { resetCacheState, restoreCache, saveCache } from '../src/state/cache';
import { useStorage } from '../src/state/persist';
import { memoryKv } from '../src/state/storage';

/** An engine whose cache is a map of byte strings, as the real one is. */
function fakeEngine(initial: Record<string, number[]> = {}) {
  const held = new Map<string, Uint8Array>(
    Object.entries(initial).map(([k, v]) => [k, Uint8Array.from(v)]),
  );
  return {
    held,
    cacheKeys: () => Promise.resolve([...held.keys()]),
    cacheExport: (key: string) => Promise.resolve(held.get(key) ?? null),
    cacheImport: (key: string, blob: Uint8Array) => {
      held.set(key, blob);
      return Promise.resolve(true);
    },
  };
}

describe('the saved result cache', () => {
  let store: ReturnType<typeof memoryKv>;
  beforeEach(() => {
    store = memoryKv();
    useStorage(store);
    resetCacheState();
  });

  it('saves what the engine holds and puts it back in a fresh engine', async () => {
    const first = fakeEngine({ aaa: [1, 2, 3], bbb: [4, 5] });
    await saveCache(first);
    expect(store.data.has('cache:aaa')).toBe(true);

    const fresh = fakeEngine();
    const restored = await restoreCache({ n1: 'aaa', n2: 'bbb', n3: 'never-saved' }, fresh);
    expect(restored).toBe(2);
    expect([...fresh.held.keys()].sort()).toEqual(['aaa', 'bbb']);
    expect([...(fresh.held.get('aaa') ?? [])]).toEqual([1, 2, 3]);
  });

  it('does not bring back an entry the engine already has', async () => {
    await saveCache(fakeEngine({ aaa: [1] }));
    expect(await restoreCache({ n1: 'aaa' }, fakeEngine({ aaa: [1] }))).toBe(0);
  });

  it('drops the entries used longest ago when the saved cache gets too big', async () => {
    await saveCache(fakeEngine({ old: [1, 1, 1, 1] }), 100);
    await new Promise((r) => setTimeout(r, 5));
    await saveCache(fakeEngine({ old: [1, 1, 1, 1], new: [2, 2, 2, 2] }), 6);
    const index = store.data.get('cache:index') as Record<string, unknown>;
    expect(Object.keys(index)).toEqual(['new']);
    expect(store.data.has('cache:old')).toBe(false);
  });

  it('never fails a run when storage breaks', async () => {
    useStorage({
      get: () => Promise.reject(new Error('blocked')),
      set: () => Promise.reject(new Error('blocked')),
      del: () => Promise.reject(new Error('blocked')),
    });
    await expect(saveCache(fakeEngine({ a: [1] }))).resolves.toBeUndefined();
    await expect(restoreCache({ n: 'a' }, fakeEngine())).resolves.toBe(0);
  });
});
