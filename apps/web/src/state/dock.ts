import { create } from 'zustand';

/** The window docked under the screen: the data as it changes, or the user's own code. */
export type Panel = 'none' | 'data' | 'code';

interface DockState {
  panel: Panel;
  /** Opens a window, or closes it when it is already the one showing. */
  toggle: (panel: Exclude<Panel, 'none'>) => void;
  close: () => void;
}

export const useDock = create<DockState>((set) => ({
  panel: 'none',
  toggle: (panel) => set((s) => ({ panel: s.panel === panel ? 'none' : panel })),
  close: () => set({ panel: 'none' }),
}));
