import { create } from 'zustand';

/** The window docked under the screen: the data as it changes, or the user's own code. */
export type Panel = 'none' | 'data' | 'code';

export const DOCK_MIN = 140;
export const DOCK_DEFAULT = 300;

interface DockState {
  panel: Panel;
  /** How tall the window is, in pixels. The person can drag it taller or shorter. */
  height: number;
  setHeight: (height: number) => void;
  /** Opens a window, or closes it when it is already the one showing. */
  toggle: (panel: Exclude<Panel, 'none'>) => void;
  close: () => void;
}

export const useDock = create<DockState>((set) => ({
  panel: 'none',
  height: DOCK_DEFAULT,
  setHeight: (height) => set({ height }),
  toggle: (panel) => set((s) => ({ panel: s.panel === panel ? 'none' : panel })),
  close: () => set({ panel: 'none' }),
}));
