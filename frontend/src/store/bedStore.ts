import { create } from 'zustand'
import type { Bed } from '../types/bed.types'

interface BedStore {
  beds: Bed[]
  totalBeds: number
  availableBeds: number
  setBeds: (beds: Bed[]) => void
  setTotals: (total: number, available: number) => void
  updateBed: (bedId: string, updates: Partial<Bed>) => void
}

export const useBedStore = create<BedStore>((set) => ({
  beds: [],
  totalBeds: 0,
  availableBeds: 0,
  setBeds: (beds) => set({ beds }),
  setTotals: (totalBeds, availableBeds) => set({ totalBeds, availableBeds }),
  updateBed: (bedId, updates) =>
    set((state) => ({
      beds: state.beds.map((b) => b.id === bedId ? { ...b, ...updates } : b)
    }))
}))