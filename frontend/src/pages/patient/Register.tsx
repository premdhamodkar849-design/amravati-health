import { useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { registerPatient } from '../../services/patient/registrationService'
import { createToken } from '../../services/patient/registrationService'

export default function Register() {
  const navigate = useNavigate()
  const { state } = useLocation()
  const [form, setForm] = useState({
    full_name: '',
    mobile_number: '',
    chief_complaint: state?.symptom || ''
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async () => {
    if (!form.full_name || !form.mobile_number || !form.chief_complaint) {
      setError('Please fill all fields')
      return
    }
    if (form.mobile_number.length !== 10) {
      setError('Enter valid 10-digit mobile number')
      return
    }
    setLoading(true)
    setError('')
    try {
      const patientRes = await registerPatient({
        full_name: form.full_name,
        mobile_number: form.mobile_number,
        chief_complaint: form.chief_complaint,
        symptom_category: state?.department_name,
        visit_type: state?.visit_type || 'walkin'
      })

      if (patientRes.is_duplicate) {
        navigate(`/token/${patientRes.existing_token.id}`)
        return
      }

      const tokenRes = await createToken({
        patient_id: patientRes.patient.id,
        doctor_id: state?.doctor_id,
        hospital_id: state?.hospital_id,
        department_id: state?.department_id,
        type: state?.visit_type || 'walkin'
      })

      navigate(`/token/${tokenRes.token.id}`)
    } catch (e) {
      setError('Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{ minHeight: '100vh', background: '#F8FAFC' }}>
      <div style={{ background: '#1A73E8', padding: '16px', color: 'white' }}>
        <button onClick={() => navigate(-1)}
          style={{ background: 'none', border: 'none',
            color: 'white', fontSize: 20, cursor: 'pointer' }}>
          ← Back
        </button>
        <h1 style={{ margin: '8px 0 0', fontSize: 20, fontWeight: 600 }}>
          Patient Registration
        </h1>
      </div>

      <div style={{ padding: 16 }}>
        {/* Booking Summary */}
        <div style={{ background: '#E3F2FD', borderRadius: 12,
          padding: 16, marginBottom: 16 }}>
          <div style={{ fontWeight: 600, color: '#1A73E8', marginBottom: 4 }}>
            Booking Summary
          </div>
          <div style={{ fontSize: 14, color: '#333' }}>
            🏥 {state?.department_name} Department
          </div>
          <div style={{ fontSize: 14, color: '#333' }}>
            👨‍⚕️ {state?.doctor_name}
          </div>
          <div style={{ fontSize: 14, color: '#333' }}>
            🎫 {state?.visit_type === 'walkin' ? 'Walk-in' : 'Scheduled'}
          </div>
        </div>

        {/* Form */}
        <div style={{ background: 'white', borderRadius: 12, padding: 16,
          boxShadow: '0 2px 8px rgba(0,0,0,0.08)' }}>
          <div style={{ marginBottom: 16 }}>
            <label style={{ fontSize: 14, color: '#666',
              display: 'block', marginBottom: 6 }}>
              Full Name *
            </label>
            <input
              value={form.full_name}
              onChange={e => setForm({ ...form, full_name: e.target.value })}
              placeholder="Enter your full name"
              style={{ width: '100%', padding: '12px', borderRadius: 8,
                border: '1px solid #ddd', fontSize: 15,
                boxSizing: 'border-box' }}
            />
          </div>

          <div style={{ marginBottom: 16 }}>
            <label style={{ fontSize: 14, color: '#666',
              display: 'block', marginBottom: 6 }}>
              Mobile Number *
            </label>
            <input
              value={form.mobile_number}
              onChange={e => setForm({
                ...form,
                mobile_number: e.target.value.replace(/\D/g, '').slice(0, 10)
              })}
              placeholder="10-digit mobile number"
              style={{ width: '100%', padding: '12px', borderRadius: 8,
                border: '1px solid #ddd', fontSize: 15,
                boxSizing: 'border-box' }}
            />
          </div>

          <div style={{ marginBottom: 16 }}>
            <label style={{ fontSize: 14, color: '#666',
              display: 'block', marginBottom: 6 }}>
              Chief Complaint *
            </label>
            <textarea
              value={form.chief_complaint}
              onChange={e => setForm({
                ...form,
                chief_complaint: e.target.value.slice(0, 200)
              })}
              placeholder="Describe your main symptoms..."
              rows={3}
              style={{ width: '100%', padding: '12px', borderRadius: 8,
                border: '1px solid #ddd', fontSize: 15,
                boxSizing: 'border-box', resize: 'none' }}
            />
            <div style={{ fontSize: 12, color: '#999', textAlign: 'right' }}>
              {form.chief_complaint.length}/200
            </div>
          </div>

          {error && (
            <div style={{ background: '#FFEBEE', color: '#D32F2F',
              padding: 12, borderRadius: 8, marginBottom: 16, fontSize: 14 }}>
              ⚠️ {error}
            </div>
          )}

          <button
            onClick={handleSubmit}
            disabled={loading}
            style={{ width: '100%', padding: '16px',
              background: loading ? '#ccc' : '#1A73E8',
              color: 'white', border: 'none', borderRadius: 12,
              fontSize: 16, fontWeight: 600, cursor: 'pointer' }}>
            {loading ? 'Registering...' : 'Get Token →'}
          </button>
        </div>
      </div>
    </div>
  )
}