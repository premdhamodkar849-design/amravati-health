import { create } from 'zustand'

interface AuthUser {
  id: string
  email: string
  role: 'patient' | 'doctor' | 'staff' | 'admin'
  hospital_id?: string
  doctor_id?: string
  staff_id?: string
}

interface AuthStore {
  user: AuthUser | null
  token: string | null
  isLoading: boolean
  setUser: (user: AuthUser | null) => void
  setToken: (token: string | null) => void
  setLoading: (loading: boolean) => void
  logout: () => void
}

export const useAuthStore = create<AuthStore>((set) => ({
  user: null,
  token: null,
  isLoading: false,
  setUser: (user) => set({ user }),
  setToken: (token) => set({ token }),
  setLoading: (isLoading) => set({ isLoading }),
  logout: () => set({ user: null, token: null })
}))