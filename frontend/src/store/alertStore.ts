import { create } from 'zustand'

interface Alert {
  id: string
  type: 'danger' | 'warning' | 'info'
  message: string
  timestamp: string
  dismissed: boolean
}

interface AlertStore {
  alerts: Alert[]
  addAlert: (alert: Omit<Alert, 'id' | 'timestamp' | 'dismissed'>) => void
  dismissAlert: (id: string) => void
  clearAll: () => void
}

export const useAlertStore = create<AlertStore>((set) => ({
  alerts: [],
  addAlert: (alert) =>
    set((state) => ({
      alerts: [
        ...state.alerts,
        {
          ...alert,
          id: crypto.randomUUID(),
          timestamp: new Date().toISOString(),
          dismissed: false
        }
      ]
    })),
  dismissAlert: (id) =>
    set((state) => ({
      alerts: state.alerts.map((a) =>
        a.id === id ? { ...a, dismissed: true } : a
      )
    })),
  clearAll: () => set({ alerts: [] })
}))