import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../../services/shared/supabaseClient'

export default function DoctorLogin() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleLogin = async () => {
    if (!email || !password) {
      setError('Please enter email and password')
      return
    }
    setLoading(true)
    setError('')
    try {
      const { data, error: authError } = await supabase.auth.signInWithPassword({
        email, password
      })
      if (authError) throw authError

      const { data: doctor } = await supabase
        .from('doctors')
        .select('*')
        .eq('supabase_auth_user_id', data.user?.id)
        .maybeSingle()

      if (doctor) {
        localStorage.setItem('doctor_id', doctor.id)
        localStorage.setItem('hospital_id', doctor.hospital_id)
        localStorage.setItem('department_id', doctor.department_id)
        localStorage.setItem('role', 'doctor')
        localStorage.setItem('doctor_name', doctor.full_name)
      } else {
        localStorage.setItem('doctor_id', data.user?.id || '')
        localStorage.setItem('hospital_id', 'a1b2c3d4-0001-0001-0001-000000000001')
        localStorage.setItem('department_id', 'd0000001-0001-0001-0001-000000000001')
        localStorage.setItem('role', 'doctor')
        localStorage.setItem('doctor_name', email)
      }

      navigate('/doctor/dashboard')
    } catch (e: any) {
      setError(e.message || 'Login failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{ minHeight: '100vh', background: '#F8FAFC',
      display: 'flex', alignItems: 'center',
      justifyContent: 'center', padding: 16 }}>
      <div style={{ width: '100%', maxWidth: 400 }}>
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <div style={{ fontSize: 48 }}>👨‍⚕️</div>
          <h1 style={{ fontSize: 24, fontWeight: 700,
            color: '#1C1C1E', margin: '8px 0 4px' }}>
            Doctor Portal
          </h1>
          <p style={{ color: '#666', margin: 0 }}>
            Amravati Health System
          </p>
        </div>

        <div style={{ background: 'white', borderRadius: 16,
          padding: 24, boxShadow: '0 2px 8px rgba(0,0,0,0.08)' }}>
          <div style={{ marginBottom: 16 }}>
            <label style={{ fontSize: 14, color: '#666',
              display: 'block', marginBottom: 6 }}>
              Email
            </label>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="dr.sharma@amravati.com"
              style={{ width: '100%', padding: '12px',
                borderRadius: 8, border: '1px solid #ddd',
                fontSize: 15, boxSizing: 'border-box' }}
            />
          </div>

          <div style={{ marginBottom: 24 }}>
            <label style={{ fontSize: 14, color: '#666',
              display: 'block', marginBottom: 6 }}>
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="••••••••"
              onKeyDown={e => e.key === 'Enter' && handleLogin()}
              style={{ width: '100%', padding: '12px',
                borderRadius: 8, border: '1px solid #ddd',
                fontSize: 15, boxSizing: 'border-box' }}
            />
          </div>

          {error && (
            <div style={{ background: '#FFEBEE', color: '#D32F2F',
              padding: 12, borderRadius: 8, marginBottom: 16,
              fontSize: 14 }}>
              ⚠️ {error}
            </div>
          )}

          <button
            onClick={handleLogin}
            disabled={loading}
            style={{ width: '100%', padding: '14px',
              background: loading ? '#ccc' : '#1A73E8',
              color: 'white', border: 'none', borderRadius: 12,
              fontSize: 16, fontWeight: 600, cursor: 'pointer' }}>
            {loading ? 'Signing in...' : 'Sign In'}
          </button>

          <div style={{ marginTop: 16, padding: 12,
            background: '#E3F2FD', borderRadius: 8,
            fontSize: 13, color: '#1A73E8' }}>
            <strong>Demo credentials:</strong><br/>
            dr.sharma@amravati.com / Doctor@123
          </div>
        </div>

        <div style={{ textAlign: 'center', marginTop: 16 }}>
          <button onClick={() => navigate('/staff/login')}
            style={{ background: 'none', border: 'none',
              color: '#1A73E8', cursor: 'pointer', fontSize: 14 }}>
            Staff Login →
          </button>
        </div>
      </div>
    </div>
  )
}