import { useEffect } from 'react'
import { supabase } from '../services/shared/supabaseClient'
import { useQueueStore } from '../store/queueStore'
import type { Token } from '../types/patient.types'

export function useRealtimeQueue(doctorId: string) {
  const { setQueue } = useQueueStore()

  useEffect(() => {
    if (!doctorId) return

    const fetchQueue = async () => {
      const { data } = await supabase.from('tokens')
        .select('*, patients(*)')
        .eq('doctor_id', doctorId)
        .in('status', ['waiting', 'called', 'in_consultation'])
        .order('queue_position')
      if (data) setQueue(data as Token[])
    }

    fetchQueue()
    const channel = supabase.channel(`queue-${doctorId}`)
      .on('postgres_changes', {
        event: '*', schema: 'public', table: 'tokens',
        filter: `doctor_id=eq.${doctorId}`
      }, () => fetchQueue()).subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [doctorId])
}