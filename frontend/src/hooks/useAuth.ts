import { useEffect } from 'react'
import { supabase } from '../services/shared/supabaseClient'
import { useAuthStore } from '../store/authStore'

export function useAuth() {
  const { setToken, logout } = useAuthStore()

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        setToken(session.access_token)
      }
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (session) {
          setToken(session.access_token)
        } else {
          logout()
        }
      }
    )

    return () => subscription.unsubscribe()
  }, [])
}