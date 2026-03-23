import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getEmergencyHospitals, triggerEmergency } from '../../services/shared/emergencyService'
import { useGeolocation } from '../../hooks/useGeolocation'

export default function Emergency() {
  const navigate = useNavigate()
  const { lat, lon } = useGeolocation()
  const [step, setStep] = useState<'confirm' | 'form' | 'hospital' | 'done'>('confirm')
  const [hospitals, setHospitals] = useState<any[]>([])
  const [selectedHospital, setSelectedHospital] = useState<any>(null)
  const [form, setForm] = useState({
    full_name: '', mobile_number: '', chief_complaint: ''
  })
  const [result, setResult] = useState<any>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [cooldown, setCooldown] = useState(false)

  const handleConfirm = async () => {
    setLoading(true)
    const data = await getEmergencyHospitals(lat, lon)
    setHospitals(data.hospitals || [])
    setLoading(false)
    setStep('form')
  }

  const handleSelectHospital = (hospital: any) => {
    setSelectedHospital(hospital)
    setStep('hospital')
  }

  const handleSubmit = async () => {
    if (!form.full_name || !form.mobile_number || !form.chief_complaint) {
      setError('Please fill all fields')
      return
    }
    if (!selectedHospital) {
      setError('Please select a hospital')
      return
    }
    if (cooldown) {
      setError('Please wait before triggering another emergency')
      return
    }
    setLoading(true)
    setError('')
    setCooldown(true)
    setTimeout(() => setCooldown(false), 10000)
    try {
      const res = await triggerEmergency({
        ...form,
        hospital_id: selectedHospital.id,
        latitude: lat,
        longitude: lon
      })
      setResult(res)
      setStep('done')
    } catch (e: any) {
      setError(e.message || 'Emergency request failed')
    } finally {
      setLoading(false)
    }
  }

  if (step === 'confirm') return (
    <div style={{ minHeight: '100vh', background: '#FFF',
      display: 'flex', flexDirection: 'column' }}>
      <div style={{ background: '#D32F2F', padding: '20px 16px',
        color: 'white' }}>
        <button onClick={() => navigate(-1)}
          style={{ background: 'none', border: 'none',
            color: 'white', fontSize: 20, cursor: 'pointer' }}>
          ← Back
        </button>
        <h1 style={{ margin: '8px 0 0', fontSize: 22, fontWeight: 700 }}>
          🚨 Emergency
        </h1>
      </div>
      <div style={{ flex: 1, padding: 24, display: 'flex',
        flexDirection: 'column', alignItems: 'center',
        justifyContent: 'center', textAlign: 'center' }}>
        <div style={{ fontSize: 80, marginBottom: 24 }}>🚑</div>
        <h2 style={{ fontSize: 24, color: '#D32F2F', marginBottom: 12 }}>
          This is an Emergency?
        </h2>
        <p style={{ color: '#666', fontSize: 16, marginBottom: 32,
          lineHeight: 1.6 }}>
          Only use this for genuine medical emergencies.
          You will be connected to the nearest available hospital immediately.
        </p>
        <button
          onClick={handleConfirm}
          disabled={loading}
          style={{ width: '100%', maxWidth: 320, padding: '20px',
            background: '#D32F2F', color: 'white', border: 'none',
            borderRadius: 16, fontSize: 20, fontWeight: 700,
            cursor: 'pointer', marginBottom: 16 }}>
          {loading ? 'Finding Hospitals...' : '🚨 YES — EMERGENCY'}
        </button>
        <button
          onClick={() => navigate(-1)}
          style={{ width: '100%', maxWidth: 320, padding: '16px',
            background: 'white', color: '#666',
            border: '2px solid #ddd', borderRadius: 16,
            fontSize: 16, cursor: 'pointer' }}>
          No — Go Back
        </button>
        <p style={{ marginTop: 24, color: '#999', fontSize: 14 }}>
          For life-threatening emergencies also call 108
        </p>
      </div>
    </div>
  )

  if (step === 'form') return (
    <div style={{ minHeight: '100vh', background: '#F8FAFC' }}>
      <div style={{ background: '#D32F2F', padding: '16px', color: 'white' }}>
        <h1 style={{ margin: 0, fontSize: 20, fontWeight: 600 }}>
          🚨 Emergency Details
        </h1>
      </div>
      <div style={{ padding: 16 }}>
        <div style={{ background: 'white', borderRadius: 12, padding: 16,
          marginBottom: 16, boxShadow: '0 2px 8px rgba(0,0,0,0.08)' }}>
          {['full_name', 'mobile_number', 'chief_complaint'].map(field => (
            <div key={field} style={{ marginBottom: 16 }}>
              <label style={{ fontSize: 14, color: '#666',
                display: 'block', marginBottom: 6 }}>
                {field === 'full_name' ? 'Patient Name *' :
                  field === 'mobile_number' ? 'Mobile Number *' :
                  'Chief Complaint *'}
              </label>
              <input
                value={(form as any)[field]}
                onChange={e => setForm({ ...form, [field]: e.target.value })}
                placeholder={field === 'full_name' ? 'Full name' :
                  field === 'mobile_number' ? '10-digit number' :
                  'Describe emergency (e.g. chest pain, fracture)'}
                style={{ width: '100%', padding: '12px', borderRadius: 8,
                  border: '1px solid #ddd', fontSize: 15,
                  boxSizing: 'border-box' }}
              />
            </div>
          ))}
        </div>

        <h3 style={{ margin: '0 0 12px' }}>Select Hospital</h3>
        {hospitals.length === 0 ? (
          <div style={{ background: '#FFEBEE', borderRadius: 12,
            padding: 16, color: '#D32F2F', textAlign: 'center' }}>
            No emergency hospitals with available beds found nearby.
            Please call 108 immediately.
          </div>
        ) : (
          hospitals.map(h => (
            <div key={h.id}
              onClick={() => handleSelectHospital(h)}
              style={{ background: 'white', borderRadius: 12, padding: 16,
                marginBottom: 12, cursor: 'pointer',
                border: selectedHospital?.id === h.id ?
                  '2px solid #D32F2F' : '2px solid transparent',
                boxShadow: '0 2px 8px rgba(0,0,0,0.08)' }}>
              <div style={{ fontWeight: 600, fontSize: 16 }}>{h.name}</div>
              <div style={{ color: '#666', fontSize: 14, marginTop: 4 }}>
                📍 {h.area} •
                🛏 {h.available_beds} beds available
              </div>
            </div>
          ))
        )}

        {error && (
          <div style={{ background: '#FFEBEE', color: '#D32F2F',
            padding: 12, borderRadius: 8, marginBottom: 16, fontSize: 14 }}>
            ⚠️ {error}
          </div>
        )}

        {selectedHospital && (
          <button
            onClick={handleSubmit}
            disabled={loading || cooldown}
            style={{ width: '100%', padding: '16px',
              background: loading ? '#ccc' : '#D32F2F',
              color: 'white', border: 'none', borderRadius: 12,
              fontSize: 16, fontWeight: 700, cursor: 'pointer',
              marginTop: 8 }}>
            {loading ? 'Sending Emergency...' : '🚨 CONFIRM EMERGENCY'}
          </button>
        )}
      </div>
    </div>
  )

  if (step === 'done' && result) return (
    <div style={{ minHeight: '100vh', background: '#F8FAFC' }}>
      <div style={{ background: '#D32F2F', padding: '20px 16px',
        color: 'white', textAlign: 'center' }}>
        <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>
          🚨 Emergency Confirmed
        </h1>
      </div>
      <div style={{ padding: 16 }}>
        <div style={{ background: 'white', borderRadius: 16, padding: 24,
          textAlign: 'center', marginBottom: 16,
          boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
          border: '3px solid #D32F2F' }}>
          <div style={{ fontSize: 48, marginBottom: 8 }}>🚑</div>
          <div style={{ fontSize: 13, color: '#666' }}>EMERGENCY TOKEN</div>
          <div style={{ fontSize: 28, fontWeight: 700,
            fontFamily: 'monospace', color: '#D32F2F', marginTop: 4 }}>
            {result.token_code}
          </div>
        </div>

        <div style={{ background: '#FFEBEE', borderRadius: 12,
          padding: 16, marginBottom: 16 }}>
          <div style={{ color: '#D32F2F', fontWeight: 600,
            fontSize: 16, marginBottom: 8 }}>
            {result.message}
          </div>
          <div style={{ fontSize: 14, color: '#333' }}>
            🏥 {result.hospital_name}
          </div>
          <div style={{ fontSize: 14, color: '#333' }}>
            👨‍⚕️ {result.doctor_name}
          </div>
          <div style={{ fontSize: 14, color: '#333' }}>
            🏥 Department: {result.department_name}
          </div>
        </div>

        <div style={{ background: '#E8F5E9', borderRadius: 12,
          padding: 16, marginBottom: 16, textAlign: 'center' }}>
          <div style={{ color: '#2E7D32', fontWeight: 600 }}>
            Head to the hospital immediately!
          </div>
          <div style={{ color: '#666', fontSize: 14, marginTop: 4 }}>
            Also call 108 if needed
          </div>
        </div>

        <button
          onClick={() => navigate(`/token/${result.token_id}`)}
          style={{ width: '100%', padding: '16px',
            background: '#D32F2F', color: 'white', border: 'none',
            borderRadius: 12, fontSize: 16, fontWeight: 600,
            cursor: 'pointer' }}>
          Track My Emergency Token →
        </button>
      </div>
    </div>
  )

  return null
}