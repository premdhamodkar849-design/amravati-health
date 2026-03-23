import { useState, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { getTokenStatus } from '../../services/patient/trackingService'
import { cancelToken, confirmArrival } from '../../services/patient/registrationService'
import { supabase } from '../../services/shared/supabaseClient'

export default function TokenScreen() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [token, setToken] = useState<any>(null)
  const [ewt, setEwt] = useState(0)
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const [arriving, setArriving] = useState(false)
  const [cancelling, setCancelling] = useState(false)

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
      .channel(`token-${id}`)
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'tokens',
        filter: `id=eq.${id}`
      }, () => fetchToken())
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [id])

  const handleArrive = async () => {
    if (!id) return
    setArriving(true)
    await confirmArrival(id)
    await fetchToken()
    setArriving(false)
  }

  const handleCancel = async () => {
    if (!id) return
    if (!confirm('Cancel your token?')) return
    setCancelling(true)
    await cancelToken(id)
    navigate('/discover')
  }

  if (loading) return (
    <div style={{ padding: 40, textAlign: 'center' }}>Loading...</div>
  )

  if (!token) return (
    <div style={{ padding: 40, textAlign: 'center', color: '#D32F2F' }}>
      Token not found
    </div>
  )

  const isEmergency = token.type === 'emergency'
  const headerColor = isEmergency ? '#D32F2F' : '#1A73E8'

  return (
    <div style={{ minHeight: '100vh', background: '#F8FAFC' }}>
      <div style={{ background: headerColor, padding: '20px 16px',
        color: 'white' }}>
        <button onClick={() => navigate('/discover')}
          style={{ background: 'none', border: 'none',
            color: 'white', fontSize: 20, cursor: 'pointer' }}>
          ← Home
        </button>
        <h1 style={{ margin: '8px 0 0', fontSize: 20, fontWeight: 600 }}>
          {isEmergency ? '🚨 Emergency Token' : '🎫 Your Token'}
        </h1>
      </div>

      <div style={{ padding: 16 }}>
        {/* Token Code */}
        <div style={{ background: 'white', borderRadius: 16, padding: 24,
          textAlign: 'center', marginBottom: 16,
          boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
          border: isEmergency ? '3px solid #D32F2F' : 'none' }}>
          <div style={{ fontSize: 12, color: '#666', marginBottom: 8 }}>
            TOKEN NUMBER
          </div>
          <div style={{ fontSize: 32, fontWeight: 700,
            fontFamily: 'monospace', color: headerColor,
            letterSpacing: 2 }}>
            {token.token_code}
          </div>
          <div style={{ marginTop: 12, padding: '4px 16px',
            background: isEmergency ? '#FFEBEE' : '#E3F2FD',
            borderRadius: 20, display: 'inline-block',
            color: headerColor, fontWeight: 600, fontSize: 14 }}>
            {token.type === 'emergency' ? '🚨 EMERGENCY' :
              token.type === 'scheduled' ? '📅 Scheduled' : '🚶 Walk-in'}
          </div>
        </div>

        {/* Status Message */}
        <div style={{ background: '#E8F5E9', borderRadius: 12, padding: 16,
          marginBottom: 16, textAlign: 'center' }}>
          <div style={{ fontSize: 16, color: '#2E7D32', fontWeight: 600 }}>
            {message}
          </div>
          {ewt > 0 && (
            <div style={{ fontSize: 14, color: '#666', marginTop: 4 }}>
              Estimated wait: ~{ewt} min
            </div>
          )}
        </div>

        {/* Details */}
        <div style={{ background: 'white', borderRadius: 12, padding: 16,
          marginBottom: 16, boxShadow: '0 2px 8px rgba(0,0,0,0.08)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between',
            marginBottom: 12 }}>
            <span style={{ color: '#666', fontSize: 14 }}>Queue Position</span>
            <span style={{ fontWeight: 700, fontSize: 18, color: '#1A73E8' }}>
              #{token.queue_position || '-'}
            </span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between',
            marginBottom: 12 }}>
            <span style={{ color: '#666', fontSize: 14 }}>Doctor</span>
            <span style={{ fontWeight: 600, fontSize: 14 }}>
              {token.doctors?.full_name || '-'}
            </span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between',
            marginBottom: 12 }}>
            <span style={{ color: '#666', fontSize: 14 }}>Department</span>
            <span style={{ fontWeight: 600, fontSize: 14 }}>
              {token.departments?.name || '-'}
            </span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: '#666', fontSize: 14 }}>Hospital</span>
            <span style={{ fontWeight: 600, fontSize: 14 }}>
              {token.hospitals?.name || '-'}
            </span>
          </div>
        </div>

        {/* Arrival Button */}
        {!token.physical_arrival_confirmed &&
          token.status === 'waiting' && (
          <button
            onClick={handleArrive}
            disabled={arriving}
            style={{ width: '100%', padding: '16px',
              background: '#2E7D32', color: 'white', border: 'none',
              borderRadius: 12, fontSize: 16, fontWeight: 600,
              cursor: 'pointer', marginBottom: 12 }}>
            {arriving ? 'Confirming...' : "✅ I've Arrived"}
          </button>
        )}

        {token.physical_arrival_confirmed && (
          <div style={{ background: '#E8F5E9', borderRadius: 12,
            padding: 12, textAlign: 'center', marginBottom: 12,
            color: '#2E7D32', fontWeight: 600 }}>
            ✅ Arrival Confirmed
          </div>
        )}

        {/* Cancel Button */}
        {['waiting', 'called'].includes(token.status) && (
          <button
            onClick={handleCancel}
            disabled={cancelling}
            style={{ width: '100%', padding: '14px',
              background: 'white', color: '#D32F2F',
              border: '2px solid #D32F2F', borderRadius: 12,
              fontSize: 15, fontWeight: 600, cursor: 'pointer' }}>
            {cancelling ? 'Cancelling...' : '✕ Cancel Token'}
          </button>
        )}

        {/* Expired/Cancelled */}
        {['expired', 'cancelled'].includes(token.status) && (
          <div>
            <div style={{ background: '#FFEBEE', borderRadius: 12,
              padding: 16, textAlign: 'center', marginBottom: 12,
              color: '#D32F2F', fontWeight: 600 }}>
              {token.status === 'expired' ?
                '⏰ Token Expired' : '✕ Token Cancelled'}
            </div>
            <button
              onClick={() => navigate('/discover')}
              style={{ width: '100%', padding: '16px',
                background: '#1A73E8', color: 'white', border: 'none',
                borderRadius: 12, fontSize: 16, fontWeight: 600,
                cursor: 'pointer' }}>
              Register Again →
            </button>
          </div>
        )}
      </div>
    </div>
  )
}