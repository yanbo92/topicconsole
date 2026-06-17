import { create } from 'zustand'
import { useMemo } from 'react'
import { ListProfiles, CreateProfile } from '@shared/api'
import type { Profile, Broker } from './types'

// A broker flattened out of its profile, carrying the profileId needed for RPC writes
// now that the UI no longer groups brokers under profiles.
export interface FlatBroker extends Broker {
  profileId: string
}

export function flatBrokers(profiles: Profile[]): FlatBroker[] {
  return profiles.flatMap((p) => p.brokers.map((b) => ({ ...b, profileId: p.id })))
}

// The flat UI keeps every broker under one implicit profile, fixed by name so that
// export files and keychain keys stay stable across locales.
const DEFAULT_PROFILE_NAME = 'Default'

function findDefaultProfile(profiles: Profile[]): Profile | null {
  return profiles.find((p) => p.name === DEFAULT_PROFILE_NAME) ?? null
}

interface ProfileState {
  profiles: Profile[]
  activeProfileId: string | null
  activeBrokerId: string | null
  defaultProfileId: string | null
  isLoading: boolean

  setProfiles: (profiles: Profile[]) => void
  setActiveProfileId: (id: string | null) => void
  setActiveBroker: (id: string | null) => void
  setLoading: (v: boolean) => void
  upsertProfile: (p: Profile) => void
  removeProfile: (id: string) => void
  loadProfiles: () => Promise<void>
}

export const useProfileStore = create<ProfileState>((set, get) => ({
  profiles: [],
  activeProfileId: null,
  activeBrokerId: null,
  defaultProfileId: null,
  isLoading: false,

  setProfiles: (profiles) =>
    set((s) => {
      const def = findDefaultProfile(profiles)
      const activeBrokerId =
        s.activeBrokerId && profiles.some((p) => p.brokers.some((b) => b.id === s.activeBrokerId))
          ? s.activeBrokerId
          : null
      return { profiles, defaultProfileId: def?.id ?? null, activeBrokerId }
    }),

  setActiveProfileId: (id) => set({ activeProfileId: id }),
  setActiveBroker: (id) => set({ activeBrokerId: id }),
  setLoading: (isLoading) => set({ isLoading }),

  upsertProfile: (p) =>
    set((s) => {
      const idx = s.profiles.findIndex((x) => x.id === p.id)
      if (idx === -1) return { profiles: [...s.profiles, p] }
      const next = [...s.profiles]
      next[idx] = p
      return { profiles: next }
    }),

  removeProfile: (id) =>
    set((s) => ({
      profiles: s.profiles.filter((p) => p.id !== id),
      defaultProfileId: s.defaultProfileId === id ? null : s.defaultProfileId,
    })),

  // Loads every profile once on startup and guarantees the implicit Default profile
  // exists, since the flat UI always adds brokers to it. Replaces the per-mount load
  // that used to live in the profile switcher.
  loadProfiles: async () => {
    set({ isLoading: true })
    try {
      let all = await ListProfiles()
      if (!all) {
        all = []
      }
      if (!findDefaultProfile(all)) {
        const created = await CreateProfile(DEFAULT_PROFILE_NAME)
        all = [...all, created]
      }
      get().setProfiles(all)
    } finally {
      set({ isLoading: false })
    }
  },
}))

// Derived flat broker list across all profiles; recomputes only when profiles change.
export function useFlatBrokers(): FlatBroker[] {
  const profiles = useProfileStore((s) => s.profiles)
  return useMemo(() => flatBrokers(profiles), [profiles])
}

export const activeProfile = () => {
  const { profiles, activeProfileId } = useProfileStore.getState()
  return profiles.find((p) => p.id === activeProfileId) ?? null
}
