import { useEffect } from 'react'
import { supabase } from '../services/shared/supabaseClient'
import { useAlertStore } from '../store/alertStore'

export function useEmergencyAlert(hospitalId: string) {
  const { addAlert } = useAlertStore()

  useEffect(() => {
    if (!hospitalId) return

    const channel = supabase
      .channel(`emergency-${hospitalId}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'tokens',
        filter: `hospital_id=eq.${hospitalId}`
      }, (payload) => {
        const token = payload.new as any
        if (token.type === 'emergency') {
          addAlert({
            type: 'danger',
            message: `EMERGENCY patient inbound! Token: ${token.token_code}`
          })
        }
      })
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [hospitalId])
}