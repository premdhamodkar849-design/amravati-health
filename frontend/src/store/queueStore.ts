import { create } from 'zustand'
import type { Token } from '../types/patient.types'

interface QueueStore {
  queue: Token[]
  currentPatient: Token | null
  ewtMinutes: number
  setQueue: (queue: Token[]) => void
  setCurrentPatient: (patient: Token | null) => void
  setEWT: (minutes: number) => void
  addToQueue: (token: Token) => void
  removeFromQueue: (tokenId: string) => void
}

export const useQueueStore = create<QueueStore>((set) => ({
  queue: [],
  currentPatient: null,
  ewtMinutes: 0,
  setQueue: (queue) => set({ queue }),
  setCurrentPatient: (currentPatient) => set({ currentPatient }),
  setEWT: (ewtMinutes) => set({ ewtMinutes }),
  addToQueue: (token) =>
    set((state) => ({ queue: [...state.queue, token] })),
  removeFromQueue: (tokenId) =>
    set((state) => ({
      queue: state.queue.filter((t) => t.id !== tokenId)
    }))
}))