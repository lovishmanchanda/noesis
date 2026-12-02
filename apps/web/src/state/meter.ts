import { create } from 'zustand';

/** How much of the browser's storage for this site is used, and whether it may be cleared. */
export interface StorageUse {
  usedMB: number;
  quotaMB: number;
  /** True when the browser promised not to clear the saved work. */
  persistent: boolean | null;
}

export const useStorageUse = create<{ use: StorageUse | null }>(() => ({ use: null }));

/** Above this share of the quota the user is told to make room. */
export const FULL_SHARE = 0.8;

export const nearlyFull = (use: StorageUse | null): boolean =>
  use !== null && use.quotaMB > 0 && use.usedMB / use.quotaMB >= FULL_SHARE;

export async function refreshStorageUse(): Promise<void> {
  try {
    const estimate = await navigator.storage?.estimate?.();
    if (!estimate) return;
    const persistent = (await navigator.storage.persisted?.()) ?? null;
    useStorageUse.setState({
      use: {
        usedMB: Math.round(((estimate.usage ?? 0) / 1e6) * 10) / 10,
        quotaMB: Math.round((estimate.quota ?? 0) / 1e6),
        persistent,
      },
    });
  } catch {
    /* storage estimates are a nicety; the app works without them */
  }
}

let asked = false;
/** Asks the browser not to clear the saved work. Done once, after the first save. */
export async function requestPersistence(): Promise<void> {
  if (asked) return;
  asked = true;
  try {
    await navigator.storage?.persist?.();
  } catch {
    /* the browser may refuse; saved work then lives on the browser's terms */
  }
  await refreshStorageUse();
}
