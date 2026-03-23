import { useState, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { getTokenStatus } from '../../services/patient/trackingService'
import { supabase } from '../../services/shared/supabaseClient'

export default function LiveTracking() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [token, setToken] = useState<any>(null)
  const [ewt, setEwt] = useState(0)
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(true)

  const fetchToken = async () => {
    if (!id) return
    const data = await getTokenStatus(id)
    setToken(data.token)
    setEwt(data.ewt_minutes)
    setMessage(data.message)
    setLoading(false)
  }

  useEffect(() => {
    fetchToken()
    if (!id) return
    const channel = supabase
      .channel(`tracking-${id}`)
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'tokens',
        filter: `id=eq.${id}`
      }, () => fetchToken())
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [id])

  if (loading) return (
    <div style={{ padding: 40, textAlign: 'center' }}>Loading...</div>
  )

  const position = token?.queue_position || 0
  const maxBar = 10
  const progress = Math.max(0, Math.min(100,
    ((maxBar - position) / maxBar) * 100
  ))

  return (
    <div style={{ minHeight: '100vh', background: '#F8FAFC' }}>
      <div style={{ background: '#1A73E8', padding: '16px', color: 'white' }}>
        <button onClick={() => navigate(`/token/${id}`)}
          style={{ background: 'none', border: 'none',
            color: 'white', fontSize: 20, cursor: 'pointer' }}>
          ← Token
        </button>
        <h1 style={{ margin: '8px 0 0', fontSize: 20, fontWeight: 600 }}>
          Live Queue Tracking
        </h1>
      </div>

      <div style={{ padding: 16 }}>
        {/* Position */}
        <div style={{ background: 'white', borderRadius: 16, padding: 24,
          textAlign: 'center', marginBottom: 16,
          boxShadow: '0 2px 8px rgba(0,0,0,0.08)' }}>
          <div style={{ fontSize: 13, color: '#666', marginBottom: 4 }}>
            YOUR POSITION
          </div>
          <div style={{ fontSize: 64, fontWeight: 700, color: '#1A73E8',
            lineHeight: 1 }}>
            #{position}
          </div>
          <div style={{ fontSize: 14, color: '#666', marginTop: 8 }}>
            in queue
          </div>
        </div>

        {/* Progress Bar */}
        <div style={{ background: 'white', borderRadius: 12, padding: 16,
          marginBottom: 16, boxShadow: '0 2px 8px rgba(0,0,0,0.08)' }}>
          <div style={{ fontSize: 14, color: '#666', marginBottom: 8 }}>
            Progress
          </div>
          <div style={{ background: '#eee', borderRadius: 8,
            height: 12, overflow: 'hidden' }}>
            <div style={{
              width: `${progress}%`, height: '100%',
              background: '#1A73E8', borderRadius: 8,
              transition: 'width 0.5s ease'
            }} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between',
            marginTop: 4, fontSize: 12, color: '#999' }}>
            <span>Waiting</span>
            <span>Your Turn</span>
          </div>
        </div>

        {/* Message */}
        <div style={{ background: '#E3F2FD', borderRadius: 12, padding: 16,
          marginBottom: 16, textAlign: 'center' }}>
          <div style={{ fontSize: 16, color: '#1A73E8', fontWeight: 600 }}>
            {message}
          </div>
          {ewt > 0 && (
            <div style={{ fontSize: 28, fontWeight: 700, color: '#1A73E8',
              marginTop: 8 }}>
              ~{ewt} min
            </div>
          )}
        </div>

        {/* Status indicators */}
        <div style={{ background: 'white', borderRadius: 12, padding: 16,
          boxShadow: '0 2px 8px rgba(0,0,0,0.08)' }}>
          {[
            { label: 'Token Created', done: true },
            { label: 'In Queue', done: true },
            { label: 'Getting Close', done: position <= 3 },
            { label: 'Your Turn', done: position === 0 ||
              token?.status === 'called' },
          ].map((step, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center',
              gap: 12, marginBottom: i < 3 ? 16 : 0 }}>
              <div style={{
                width: 28, height: 28, borderRadius: '50%',
                background: step.done ? '#1A73E8' : '#eee',
                display: 'flex', alignItems: 'center',
                justifyContent: 'center', color: 'white',
                fontSize: 14, flexShrink: 0
              }}>
                {step.done ? '✓' : i + 1}
              </div>
              <span style={{ fontSize: 15,
                color: step.done ? '#1A73E8' : '#999',
                fontWeight: step.done ? 600 : 400 }}>
                {step.label}
              </span>
            </div>
          ))}
        </div>

        <button
          onClick={() => navigate(`/token/${id}`)}
          style={{ width: '100%', padding: '16px', background: '#1A73E8',
            color: 'white', border: 'none', borderRadius: 12,
            fontSize: 16, fontWeight: 600, cursor: 'pointer', marginTop: 16 }}>
          View Token Details
        </button>
      </div>
    </div>
  )
}