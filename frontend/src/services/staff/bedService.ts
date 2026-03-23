import { supabase } from '../shared/supabaseClient'

export async function releaseBed(bedId: string, _staffId: string) {
  const { error } = await supabase
    .from('beds')
    .update({
      status: 'available',
      occupied_by_token_id: null,
      assigned_by_staff_id: null,
      assigned_at: null,
      released_at: new Date().toISOString()
    })
    .eq('id', bedId)
  if (error) console.error('Release bed error:', error)
  return { success: !error }
}