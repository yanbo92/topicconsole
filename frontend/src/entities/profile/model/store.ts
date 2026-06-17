import { create } from 'zustand'
import { GetActiveProfile, ListProfiles, SwitchProfile } from '@shared/api'
import type { Profile } from './types'

interface ProfileState {
  profiles: Profile[]
  activeProfileId: string | null
  isLoading: boolean

  setProfiles: (profiles: Profile[]) => void
  setActiveProfileId: (id: string | null) => void
  setLoading: (v: boolean) => void
  upsertProfile: (p: Profile) => void
  removeProfile: (id: string) => void
  loadProfiles: () => Promise<void>
}

export const useProfileStore = create<ProfileState>((set, get) => ({
  profiles: [],
  activeProfileId: null,
  isLoading: false,

  setProfiles: (profiles) => set({ profiles }),
  setActiveProfileId: (id) => set({ activeProfileId: id }),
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
      activeProfileId: s.activeProfileId === id ? null : s.activeProfileId,
    })),

  loadProfiles: async () => {
    set({ isLoading: true })
    try {
      const [all, active] = await Promise.all([ListProfiles(), GetActiveProfile()])
      get().setProfiles(all ?? [])
      if (active?.id) {
        set({ activeProfileId: active.id })
      } else if (all && all.length > 0) {
        await SwitchProfile(all[0].id)
        set({ activeProfileId: all[0].id })
      } else {
        set({ activeProfileId: null })
      }
    } finally {
      set({ isLoading: false })
    }
  },
}))

export const activeProfile = () => {
  const { profiles, activeProfileId } = useProfileStore.getState()
  return profiles.find((p) => p.id === activeProfileId) ?? null
}
