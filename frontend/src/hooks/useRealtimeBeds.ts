import { useEffect } from 'react'
import { supabase } from '../services/shared/supabaseClient'
import { useBedStore } from '../store/bedStore'
import type { Bed } from '../types/bed.types'

export function useRealtimeBeds(hospitalId: string) {
  const { setBeds, setTotals } = useBedStore()

  useEffect(() => {
    if (!hospitalId) return

    const fetchBeds = async () => {
      const { data: beds, error } = await supabase
        .from('beds')
        .select('*')
        .eq('hospital_id', hospitalId)
        .order('bed_number')

      console.log('Beds fetched:', beds, 'Error:', error)

      if (beds && beds.length > 0) {
        setBeds(beds as Bed[])
        const available = beds.filter(b => b.status === 'available').length
        const total = beds.length
        setTotals(total, available)
      }
    }

    fetchBeds()

    const channel = supabase
      .channel(`beds-${hospitalId}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'beds',
        filter: `hospital_id=eq.${hospitalId}`
      }, () => fetchBeds())
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [hospitalId])
}