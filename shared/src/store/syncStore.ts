import { create } from "zustand";
import type { SyncStatus } from "../types";

export interface SyncStoreState {
  syncStatus: SyncStatus;
  setSyncStatus: (update: Partial<SyncStatus>) => void;
  incrementPendingChanges: () => void;
  decrementPendingChanges: () => void;
  resetSyncStatus: () => void;

  /** Whether the local server is reachable via LAN. */
  lanConnected: boolean;
  setLanConnected: (connected: boolean) => void;

  /** The LAN server URL, if discovered. */
  lanServerUrl: string | null;
  setLanServerUrl: (url: string | null) => void;
}

const defaultSyncStatus: SyncStatus = {
  lastPush: null,
  lastPull: null,
  pendingChanges: 0,
  inProgress: false,
  error: null,
};

export const useSyncStore = create<SyncStoreState>((set) => ({
  syncStatus: { ...defaultSyncStatus },
  setSyncStatus: (update) =>
    set((s) => ({ syncStatus: { ...s.syncStatus, ...update } })),
  incrementPendingChanges: () =>
    set((s) => ({
      syncStatus: {
        ...s.syncStatus,
        pendingChanges: s.syncStatus.pendingChanges + 1,
      },
    })),
  decrementPendingChanges: () =>
    set((s) => ({
      syncStatus: {
        ...s.syncStatus,
        pendingChanges: Math.max(0, s.syncStatus.pendingChanges - 1),
      },
    })),
  resetSyncStatus: () => set({ syncStatus: { ...defaultSyncStatus } }),

  lanConnected: false,
  setLanConnected: (connected) => set({ lanConnected: connected }),

  lanServerUrl: null,
  setLanServerUrl: (url) => set({ lanServerUrl: url }),
}));
