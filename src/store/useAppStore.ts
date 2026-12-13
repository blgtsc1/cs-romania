import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Role, ThemeId } from '@/src/types/domain';

export interface AuthSession {
  userId: string;
  username: string;
  displayName: string;
  email: string;
  role: Role;
  avatarColor: string;
  emailVerified?: boolean;
}

interface AppState {
  session: AuthSession | null;
  theme: ThemeId;
  themeInitialized: boolean;
  favoriteServerIds: string[];
  upvotedServerIds: string[];
  drafts: Record<string, { title?: string; body: string; prefix?: string; tags?: string; savedAt: string }>;
  readNotificationIds: string[];
  lastPostTimestampMs: number | null;
  serverSubmissionTimestampsMs: number[];
  recentSearches: string[];
  commandPaletteOpen: boolean;

  setSession: (session: AuthSession | null) => void;
  setTheme: (theme: ThemeId) => void;
  initThemeFromSystem: () => void;
  setFavoriteServerIds: (ids: string[]) => void;
  toggleFavoriteServer: (serverId: string) => void;
  markUpvotedServer: (serverId: string) => void;
  saveDraft: (key: string, draft: { title?: string; body: string; prefix?: string; tags?: string }) => void;
  clearDraft: (key: string) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: (ids: string[]) => void;
  recordPostTimestamp: (ts?: number) => void;
  recordServerSubmission: (ts?: number) => void;
  addRecentSearch: (q: string) => void;
  setCommandPaletteOpen: (open: boolean) => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      session: null,
      theme: 'tactical-dark',
      themeInitialized: false,
      favoriteServerIds: ['srv-staff-1', 'srv-staff-2', 'srv-ts3-1'],
      upvotedServerIds: [],
      drafts: {},
      readNotificationIds: [],
      lastPostTimestampMs: null,
      serverSubmissionTimestampsMs: [],
      recentSearches: ['de_dust2', 'ReHLDS 1000 FPS', 'AMX Mod X'],
      commandPaletteOpen: false,

      setSession: (session) => set({ session }),
      setTheme: (theme) => set({ theme, themeInitialized: true }),
      initThemeFromSystem: () => {
        if (get().themeInitialized || typeof window === 'undefined') return;
        const prefersLight = window.matchMedia('(prefers-color-scheme: light)').matches;
        set({
          theme: prefersLight ? 'clean-light' : 'tactical-dark',
          themeInitialized: true,
        });
      },
      setFavoriteServerIds: (ids) => set({ favoriteServerIds: ids.slice(0, 50) }),
      toggleFavoriteServer: (serverId) =>
        set((state) => {
          const exists = state.favoriteServerIds.includes(serverId);
          return {
            favoriteServerIds: exists
              ? state.favoriteServerIds.filter((id) => id !== serverId)
              : [...state.favoriteServerIds, serverId].slice(0, 50),
          };
        }),
      markUpvotedServer: (serverId) =>
        set((state) => ({
          upvotedServerIds: state.upvotedServerIds.includes(serverId)
            ? state.upvotedServerIds
            : [...state.upvotedServerIds, serverId],
        })),
      saveDraft: (key, draft) =>
        set((state) => ({
          drafts: {
            ...state.drafts,
            [key]: { ...draft, savedAt: new Date().toISOString() },
          },
        })),
      clearDraft: (key) =>
        set((state) => {
          const next = { ...state.drafts };
          delete next[key];
          return { drafts: next };
        }),
      markNotificationRead: (id) =>
        set((state) => ({
          readNotificationIds: state.readNotificationIds.includes(id)
            ? state.readNotificationIds
            : [...state.readNotificationIds, id],
        })),
      markAllNotificationsRead: (ids) =>
        set((state) => ({
          readNotificationIds: Array.from(new Set([...state.readNotificationIds, ...ids])),
        })),
      recordPostTimestamp: (ts = Date.now()) => set({ lastPostTimestampMs: ts }),
      recordServerSubmission: (ts = Date.now()) =>
        set((state) => ({
          serverSubmissionTimestampsMs: [...state.serverSubmissionTimestampsMs, ts].slice(-20),
        })),
      addRecentSearch: (q) =>
        set((state) => {
          const trimmed = q.trim();
          if (!trimmed) return state;
          return {
            recentSearches: [trimmed, ...state.recentSearches.filter((x) => x !== trimmed)].slice(0, 6),
          };
        }),
      setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),
    }),
    {
      name: 'cs-romania-store-v1',
      partialize: (state) => ({
        session: state.session,
        theme: state.theme,
        themeInitialized: state.themeInitialized,
        favoriteServerIds: state.favoriteServerIds,
        upvotedServerIds: state.upvotedServerIds,
        drafts: state.drafts,
        readNotificationIds: state.readNotificationIds,
        lastPostTimestampMs: state.lastPostTimestampMs,
        serverSubmissionTimestampsMs: state.serverSubmissionTimestampsMs,
        recentSearches: state.recentSearches,
      }),
    }
  )
);
