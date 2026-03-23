import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../../services/shared/supabaseClient'

const API_URL = import.meta.env.VITE_API_URL
const DEPT_OPTIONS = ['General', 'Cardiology', 'Orthopedics', 'Emergency', 'Pediatrics',
  'Gynecology', 'Neurology', 'Dermatology', 'Psychiatry', 'Oncology', 'Urology', 'ENT']

interface DoctorForm { full_name: string; specialization: string; department: string }
interface GeneratedCreds {
  staffEmail: string; staffPassword: string
  doctors: { name: string; email: string; password: string }[]
  hospitalName: string
}

export default function AdminDashboard() {
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState<'pending'|'active'|'add'|'stats'>('pending')
  const [pending, setPending] = useState<any[]>([])
  const [active, setActive] = useState<any[]>([])
  const [stats, setStats] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [formStep, setFormStep] = useState(1)
  const [successMsg, setSuccessMsg] = useState('')
  const [generatedCreds, setGeneratedCreds] = useState<GeneratedCreds | null>(null)
  const [departments, setDepartments] = useState<string[]>(['General'])
  const [doctors, setDoctors] = useState<DoctorForm[]>([
    { full_name: '', specialization: '', department: 'General' }
  ])
  const [form, setForm] = useState({
    name: '', area: '', city: 'Amravati',
    latitude: '', longitude: '',
    total_beds: '', emergency_capable: false, rating: '4.0'
  })

  useEffect(() => {
    checkAdmin()
    loadData()
  }, [])

  const checkAdmin = async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { navigate('/admin/login'); return }
    const role = localStorage.getItem('role')
    if (!role) { navigate('/admin/login'); return }
  }

  const loadData = async () => {
    setLoading(true)
    try {
      const [pendingRes, activeRes, statsRes] = await Promise.all([
        fetch(`${API_URL}/admin/hospitals/pending`).then(r => r.json()),
        fetch(`${API_URL}/hospital/list?status=active`).then(r => r.json()),
        fetch(`${API_URL}/admin/stats`).then(r => r.json())
      ])
      setPending(pendingRes.hospitals || [])
      setActive(activeRes.hospitals || [])
      setStats(statsRes)
    } catch(e) { console.error(e) }
    finally { setLoading(false) }
  }

  const handleApprove = async (id: string) => {
    await fetch(`${API_URL}/admin/hospitals/${id}/approve`, { method: 'POST' })
    loadData()
  }
  const handleReject = async (id: string) => {
    await fetch(`${API_URL}/admin/hospitals/${id}/reject`, { method: 'POST' })
    loadData()
  }
  const handleSuspend = async (id: string) => {
    await fetch(`${API_URL}/admin/hospitals/${id}/suspend`, { method: 'POST' })
    loadData()
  }
  const handleLogout = async () => {
    await supabase.auth.signOut()
    localStorage.clear()
    navigate('/admin/login')
  }

  const toggleDept = (dept: string) => {
    setDepartments(prev =>
      prev.includes(dept) ? prev.filter(d => d !== dept) : [...prev, dept])
  }

  const addDoctor = () => {
    setDoctors(prev => [...prev, { full_name: '', specialization: '', department: departments[0] || 'General' }])
  }

  const removeDoctor = (i: number) => {
    setDoctors(prev => prev.filter((_, idx) => idx !== i))
  }

  const updateDoctor = (i: number, field: keyof DoctorForm, value: string) => {
    setDoctors(prev => prev.map((d, idx) => idx === i ? { ...d, [field]: value } : d))
  }

  const getLocation = () => {
    navigator.geolocation.getCurrentPosition(pos => {
      setForm(f => ({
        ...f,
        latitude: pos.coords.latitude.toFixed(6),
        longitude: pos.coords.longitude.toFixed(6)
      }))
    }, () => alert('Location access denied. Enter coordinates manually.'))
  }

  const handleSubmitHospital = async () => {
    if (!form.name || !form.area || !form.latitude || !form.longitude || !form.total_beds) {
      alert('Please fill all required fields!')
      return
    }
    setSaving(true)
    try {
      const hospitalId = crypto.randomUUID()
      const hospitalSlug = form.name.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12)
      const staffEmail = `staff.${hospitalSlug}@amravati.com`
      const staffPassword = `Staff@${Math.floor(1000 + Math.random() * 9000)}`

      const { error: hErr } = await supabase.from('hospitals').insert({
        id: hospitalId, name: form.name, area: form.area, city: form.city,
        latitude: parseFloat(form.latitude), longitude: parseFloat(form.longitude),
        total_beds: parseInt(form.total_beds), available_beds: parseInt(form.total_beds),
        emergency_capable: form.emergency_capable,
        rating: parseFloat(form.rating), status: 'active'
      })
      if (hErr) throw hErr

      const deptMap: Record<string, string> = {}
      for (const dept of departments) {
        const deptId = crypto.randomUUID()
        deptMap[dept] = deptId
        await supabase.from('departments').insert({ id: deptId, hospital_id: hospitalId, name: dept })
      }

      const doctorCredentials: { name: string; email: string; password: string }[] = []
      for (const doc of doctors) {
        if (!doc.full_name) continue
        const deptId = deptMap[doc.department] || Object.values(deptMap)[0]
        const docSlug = doc.full_name.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12)
        const docEmail = `dr.${docSlug}@amravati.com`
        const docPassword = `Doctor@${Math.floor(1000 + Math.random() * 9000)}`
        const { data: authDoc } = await supabase.auth.signUp({ email: docEmail, password: docPassword })
        await supabase.from('doctors').insert({
          hospital_id: hospitalId, department_id: deptId,
          full_name: doc.full_name, specialization: doc.specialization || doc.department,
          status: 'available', shift_start: '00:00', shift_end: '23:59',
          supabase_auth_user_id: authDoc?.user?.id || null
        })
        doctorCredentials.push({ name: doc.full_name, email: docEmail, password: docPassword })
      }

      const { data: authStaff } = await supabase.auth.signUp({ email: staffEmail, password: staffPassword })
      await supabase.from('hospital_staff').insert({
        hospital_id: hospitalId, full_name: `Staff - ${form.name}`,
        role: 'staff', supabase_auth_user_id: authStaff?.user?.id || null
      })

      const totalBeds = parseInt(form.total_beds)
      const bedInserts: any[] = Array.from({ length: Math.min(totalBeds, 10) }, (_, i) => ({
        hospital_id: hospitalId, bed_number: `B-${String(i + 1).padStart(2, '0')}`,
        status: 'available', ward: 'General'
      }))
      if (form.emergency_capable) {
        bedInserts.push(
          { hospital_id: hospitalId, bed_number: 'EMRG-01', status: 'available', ward: 'Emergency' },
          { hospital_id: hospitalId, bed_number: 'EMRG-02', status: 'available', ward: 'Emergency' }
        )
      }
      await supabase.from('beds').insert(bedInserts)

      setGeneratedCreds({ staffEmail, staffPassword, doctors: doctorCredentials, hospitalName: form.name })
      setSuccessMsg(`✅ ${form.name} added! ${doctorCredentials.length} doctor(s) + 1 staff account created.`)
      setForm({ name: '', area: '', city: 'Amravati', latitude: '', longitude: '', total_beds: '', emergency_capable: false, rating: '4.0' })
      setDepartments(['General'])
      setDoctors([{ full_name: '', specialization: '', department: 'General' }])
      setFormStep(1)
      loadData()
    } catch(e: any) {
      alert(`Error: ${e.message}`)
    } finally {
      setSaving(false) }
  }

  const inputStyle: React.CSSProperties = {
    width: '100%', padding: '10px 12px', borderRadius: 8,
    border: '1.5px solid #E0E0E0', fontSize: 14, boxSizing: 'border-box'
  }

  return (
    <div style={{ minHeight: '100vh', background: '#F0F4FF' }}>
      {/* Header */}
      <div style={{ background: 'linear-gradient(135deg, #1A73E8 0%, #0D47A1 100%)',
        padding: '16px', color: 'white' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: 11, opacity: 0.8 }}>ADMIN PORTAL</div>
            <div style={{ fontWeight: 700, fontSize: 18 }}>Amravati Health System</div>
          </div>
          <button onClick={handleLogout}
            style={{ background: 'rgba(255,255,255,0.2)', border: 'none',
              color: 'white', padding: '8px 14px', borderRadius: 10,
              cursor: 'pointer', fontSize: 13, fontWeight: 600 }}>
            Logout
          </button>
        </div>
        {stats && (
          <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
            {[
              { label: 'Hospitals', value: stats.total_hospitals, color: '#fff' },
              { label: 'Active', value: stats.active_hospitals, color: '#A5D6A7' },
              { label: 'Pending', value: stats.pending_hospitals, color: '#FFE082' },
              { label: 'Tokens', value: stats.active_tokens, color: '#EF9A9A' }
            ].map(s => (
              <div key={s.label} style={{ flex: 1, background: 'rgba(255,255,255,0.15)',
                borderRadius: 10, padding: '8px 4px', textAlign: 'center' }}>
                <div style={{ fontSize: 20, fontWeight: 700, color: s.color }}>{s.value}</div>
                <div style={{ fontSize: 9, opacity: 0.8 }}>{s.label}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', background: 'white', borderBottom: '2px solid #eee' }}>
        {[
          { key: 'pending', label: `⏳ Pending`, count: pending.length },
          { key: 'active', label: `✅ Active`, count: active.length },
          { key: 'add', label: '➕ Add Hospital', count: 0 },
          { key: 'stats', label: '📊 Stats', count: 0 }
        ].map(tab => (
          <button key={tab.key} onClick={() => setActiveTab(tab.key as any)}
            style={{ flex: 1, padding: '12px 4px', border: 'none', background: 'none',
              fontSize: 11, fontWeight: 600, cursor: 'pointer',
              color: activeTab === tab.key ? '#1A73E8' : '#666',
              borderBottom: activeTab === tab.key ? '3px solid #1A73E8' : '3px solid transparent' }}>
            {tab.label}
            {tab.count > 0 && (
              <span style={{ background: '#FF6F00', color: 'white', fontSize: 10,
                fontWeight: 700, padding: '1px 5px', borderRadius: 10, marginLeft: 3 }}>
                {tab.count}
              </span>
            )}
          </button>
        ))}
      </div>

      <div style={{ padding: 16 }}>
        {loading && activeTab !== 'add' ? (
          <div style={{ textAlign: 'center', padding: 40, color: '#666' }}>Loading...</div>
        ) : (
          <>
            {/* PENDING TAB */}
            {activeTab === 'pending' && (
              <div>
                {pending.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: 60, background: 'white', borderRadius: 16 }}>
                    <div style={{ fontSize: 40, marginBottom: 8 }}>✅</div>
                    <div style={{ color: '#999' }}>No pending applications</div>
                  </div>
                ) : pending.map(h => (
                  <div key={h.id} style={{ background: 'white', borderRadius: 14,
                    padding: 16, marginBottom: 12, boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
                    <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 4 }}>{h.name}</div>
                    <div style={{ fontSize: 13, color: '#666', marginBottom: 12 }}>
                      📍 {h.area}, {h.city} • 🛏 {h.total_beds} beds
                      {h.emergency_capable ? ' • 🚨 Emergency' : ''}
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button onClick={() => handleApprove(h.id)}
                        style={{ flex: 1, padding: '10px', background: '#2E7D32',
                          color: 'white', border: 'none', borderRadius: 8,
                          fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>✓ Approve</button>
                      <button onClick={() => handleReject(h.id)}
                        style={{ flex: 1, padding: '10px', background: '#D32F2F',
                          color: 'white', border: 'none', borderRadius: 8,
                          fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>✕ Reject</button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* ACTIVE TAB */}
            {activeTab === 'active' && (
              <div>
                {active.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: 40, color: '#999' }}>No active hospitals</div>
                ) : active.map(h => (
                  <div key={h.id} style={{ background: 'white', borderRadius: 14,
                    padding: 16, marginBottom: 12, boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: 15 }}>{h.name}</div>
                        <div style={{ fontSize: 13, color: '#666', marginTop: 2 }}>
                          📍 {h.area} • 🛏 {h.available_beds}/{h.total_beds} • ⭐ {h.rating}
                        </div>
                        <div style={{ fontSize: 12, color: '#888' }}>
                          {h.emergency_capable ? '🚨 Emergency' : 'General'}
                        </div>
                      </div>
                      <button onClick={() => handleSuspend(h.id)}
                        style={{ padding: '6px 12px', background: '#FFF3E0', color: '#F57C00',
                          border: '1px solid #F57C00', borderRadius: 8,
                          fontSize: 12, cursor: 'pointer', fontWeight: 600 }}>
                        Suspend
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* ADD HOSPITAL TAB */}
            {activeTab === 'add' && (
              <div>
                {/* Success Message */}
                {successMsg && (
                  <div style={{ background: '#E8F5E9', border: '1px solid #A5D6A7',
                    borderRadius: 12, padding: 16, marginBottom: 16,
                    fontSize: 14, color: '#2E7D32', fontWeight: 600 }}>
                    {successMsg}
                  </div>
                )}

                {/* Generated Credentials */}
                {generatedCreds && (
                  <div style={{ background: '#1C1C1E', borderRadius: 16,
                    padding: 20, marginBottom: 16 }}>
                    <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 16, color: '#4CAF50' }}>
                      🔑 Login Credentials — Save These Now!
                    </div>
                    <div style={{ background: '#2C2C2E', borderRadius: 10, padding: 14, marginBottom: 12 }}>
                      <div style={{ color: '#888', fontSize: 12, marginBottom: 6 }}>STAFF ACCOUNT</div>
                      <div style={{ fontSize: 14, color: '#fff', marginBottom: 4 }}>
                        📧 {generatedCreds.staffEmail}
                      </div>
                      <div style={{ fontSize: 14, color: '#FFE082' }}>
                        🔑 {generatedCreds.staffPassword}
                      </div>
                    </div>
                    {generatedCreds.doctors.map((doc, i) => (
                      <div key={i} style={{ background: '#2C2C2E', borderRadius: 10,
                        padding: 14, marginBottom: 8 }}>
                        <div style={{ color: '#888', fontSize: 12, marginBottom: 6 }}>
                          👨‍⚕️ {doc.name}
                        </div>
                        <div style={{ fontSize: 14, color: '#fff', marginBottom: 4 }}>
                          📧 {doc.email}
                        </div>
                        <div style={{ fontSize: 14, color: '#FFE082' }}>
                          🔑 {doc.password}
                        </div>
                      </div>
                    ))}
                    <button onClick={() => {
                      const text = `HOSPITAL: ${generatedCreds.hospitalName}\n\nSTAFF:\nEmail: ${generatedCreds.staffEmail}\nPassword: ${generatedCreds.staffPassword}\n\nDOCTORS:\n${generatedCreds.doctors.map(d => `${d.name}\nEmail: ${d.email}\nPassword: ${d.password}`).join('\n\n')}`
                      navigator.clipboard.writeText(text)
                      alert('Credentials copied!')
                    }}
                      style={{ width: '100%', padding: '12px', background: '#1A73E8',
                        color: 'white', border: 'none', borderRadius: 10,
                        fontSize: 14, fontWeight: 600, cursor: 'pointer', marginTop: 8 }}>
                      📋 Copy All Credentials
                    </button>
                  </div>
                )}

                {/* Step Indicator */}
                <div style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
                  {['Basic Info', 'Departments', 'Doctors'].map((step, i) => (
                    <div key={step} style={{ flex: 1, textAlign: 'center' }}>
                      <div style={{ width: 28, height: 28, borderRadius: '50%',
                        background: formStep > i + 1 ? '#2E7D32' :
                          formStep === i + 1 ? '#1A73E8' : '#E0E0E0',
                        color: formStep >= i + 1 ? 'white' : '#999',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        margin: '0 auto 4px', fontSize: 13, fontWeight: 700 }}>
                        {formStep > i + 1 ? '✓' : i + 1}
                      </div>
                      <div style={{ fontSize: 11, fontWeight: 600,
                        color: formStep === i + 1 ? '#1A73E8' : '#999' }}>
                        {step}
                      </div>
                    </div>
                  ))}
                </div>

                {/* STEP 1 */}
                {formStep === 1 && (
                  <div style={{ background: 'white', borderRadius: 16, padding: 20,
                    boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
                    <h3 style={{ margin: '0 0 16px', fontSize: 16, color: '#333' }}>
                      🏥 Hospital Details
                    </h3>
                    {([
                      { label: 'Hospital Name *', key: 'name', placeholder: 'e.g. City Care Hospital' },
                      { label: 'Area / Locality *', key: 'area', placeholder: 'e.g. Rajapeth' },
                      { label: 'City', key: 'city', placeholder: 'Amravati' },
                      { label: 'Total Beds *', key: 'total_beds', placeholder: 'e.g. 50', type: 'number' },
                      { label: 'Rating (1-5)', key: 'rating', placeholder: '4.0', type: 'number' }
                    ] as const).map(field => (
                      <div key={field.key} style={{ marginBottom: 14 }}>
                        <label style={{ fontSize: 13, color: '#666', display: 'block', marginBottom: 4 }}>
                          {field.label}
                        </label>
                        <input type={('type' in field ? field.type : 'text') || 'text'}
                          value={(form as any)[field.key]}
                          onChange={e => setForm(f => ({ ...f, [field.key]: e.target.value }))}
                          placeholder={field.placeholder}
                          style={inputStyle} />
                      </div>
                    ))}

                    <div style={{ marginBottom: 14 }}>
                      <label style={{ fontSize: 13, color: '#666', display: 'block', marginBottom: 4 }}>
                        📍 GPS Coordinates *
                      </label>
                      <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
                        <input value={form.latitude}
                          onChange={e => setForm(f => ({ ...f, latitude: e.target.value }))}
                          placeholder="Latitude (e.g. 20.9374)"
                          style={{ ...inputStyle, flex: 1 }} />
                        <input value={form.longitude}
                          onChange={e => setForm(f => ({ ...f, longitude: e.target.value }))}
                          placeholder="Longitude (e.g. 77.7796)"
                          style={{ ...inputStyle, flex: 1 }} />
                      </div>
                      <button onClick={getLocation}
                        style={{ padding: '8px 16px', background: '#E3F2FD', color: '#1A73E8',
                          border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
                        📍 Use My Current Location
                      </button>
                      <div style={{ fontSize: 11, color: '#888', marginTop: 4 }}>
                        Tip: Google Maps → right click on location → copy coordinates
                      </div>
                    </div>

                    <label style={{ display: 'flex', alignItems: 'center', gap: 10,
                      cursor: 'pointer', marginBottom: 20 }}>
                      <input type="checkbox" checked={form.emergency_capable}
                        onChange={e => setForm(f => ({ ...f, emergency_capable: e.target.checked }))}
                        style={{ width: 18, height: 18 }} />
                      <span style={{ fontSize: 14, fontWeight: 600, color: '#D32F2F' }}>
                        🚨 Emergency Capable Hospital
                      </span>
                    </label>

                    <button onClick={() => {
                      if (!form.name || !form.area || !form.latitude || !form.longitude || !form.total_beds) {
                        alert('Please fill all required fields!')
                        return
                      }
                      setFormStep(2)
                    }}
                      style={{ width: '100%', padding: '14px',
                        background: 'linear-gradient(135deg, #1A73E8, #0D47A1)',
                        color: 'white', border: 'none', borderRadius: 12,
                        fontSize: 15, fontWeight: 700, cursor: 'pointer' }}>
                      Next: Select Departments →
                    </button>
                  </div>
                )}

                {/* STEP 2 */}
                {formStep === 2 && (
                  <div style={{ background: 'white', borderRadius: 16, padding: 20,
                    boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
                    <h3 style={{ margin: '0 0 4px', fontSize: 16, color: '#333' }}>
                      🏥 Select Departments
                    </h3>
                    <p style={{ fontSize: 13, color: '#888', margin: '0 0 16px' }}>
                      Choose departments for {form.name}
                    </p>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 20 }}>
                      {DEPT_OPTIONS.map(dept => (
                        <button key={dept} onClick={() => toggleDept(dept)}
                          style={{ padding: '8px 14px',
                            background: departments.includes(dept) ? '#1A73E8' : '#F5F5F5',
                            color: departments.includes(dept) ? 'white' : '#555',
                            border: departments.includes(dept) ? 'none' : '1px solid #ddd',
                            borderRadius: 20, fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
                          {departments.includes(dept) ? '✓ ' : ''}{dept}
                        </button>
                      ))}
                    </div>
                    <div style={{ background: '#E3F2FD', borderRadius: 10, padding: 12,
                      marginBottom: 16, fontSize: 13, color: '#1A73E8' }}>
                      Selected: {departments.join(', ') || 'None'}
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button onClick={() => setFormStep(1)}
                        style={{ flex: 1, padding: '14px', background: '#f5f5f5',
                          color: '#333', border: 'none', borderRadius: 12,
                          fontSize: 14, fontWeight: 700, cursor: 'pointer' }}>← Back</button>
                      <button onClick={() => {
                        if (departments.length === 0) { alert('Select at least one department!'); return }
                        setDoctors(d => d.map(doc => ({
                          ...doc,
                          department: departments.includes(doc.department) ? doc.department : departments[0]
                        })))
                        setFormStep(3)
                      }}
                        style={{ flex: 2, padding: '14px',
                          background: 'linear-gradient(135deg, #1A73E8, #0D47A1)',
                          color: 'white', border: 'none', borderRadius: 12,
                          fontSize: 14, fontWeight: 700, cursor: 'pointer' }}>
                        Next: Add Doctors →
                      </button>
                    </div>
                  </div>
                )}

                {/* STEP 3 */}
                {formStep === 3 && (
                  <div style={{ background: 'white', borderRadius: 16, padding: 20,
                    boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
                    <h3 style={{ margin: '0 0 4px', fontSize: 16, color: '#333' }}>
                      👨‍⚕️ Add Doctors
                    </h3>
                    <p style={{ fontSize: 13, color: '#888', margin: '0 0 16px' }}>
                      Doctor login credentials will be auto-generated
                    </p>

                    {doctors.map((doc, i) => (
                      <div key={i} style={{ background: '#F8F9FA', borderRadius: 12,
                        padding: 14, marginBottom: 12, border: '1px solid #E0E0E0' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between',
                          alignItems: 'center', marginBottom: 10 }}>
                          <span style={{ fontWeight: 600, fontSize: 14, color: '#1A73E8' }}>
                            Doctor {i + 1}
                          </span>
                          {doctors.length > 1 && (
                            <button onClick={() => removeDoctor(i)}
                              style={{ background: '#FFEBEE', color: '#D32F2F', border: 'none',
                                borderRadius: 6, padding: '4px 8px', fontSize: 12, cursor: 'pointer' }}>
                              Remove
                            </button>
                          )}
                        </div>
                        <input value={doc.full_name}
                          onChange={e => updateDoctor(i, 'full_name', e.target.value)}
                          placeholder="Full name (e.g. Dr. Rahul Sharma)"
                          style={{ ...inputStyle, marginBottom: 8 }} />
                        <input value={doc.specialization}
                          onChange={e => updateDoctor(i, 'specialization', e.target.value)}
                          placeholder="Specialization (e.g. Cardiologist)"
                          style={{ ...inputStyle, marginBottom: 8 }} />
                        <select value={doc.department}
                          onChange={e => updateDoctor(i, 'department', e.target.value)}
                          style={{ ...inputStyle, background: 'white' }}>
                          {departments.map(d => <option key={d} value={d}>{d}</option>)}
                        </select>
                      </div>
                    ))}

                    <button onClick={addDoctor}
                      style={{ width: '100%', padding: '12px', background: '#E3F2FD',
                        color: '#1A73E8', border: '2px dashed #1A73E8', borderRadius: 12,
                        fontSize: 14, fontWeight: 600, cursor: 'pointer', marginBottom: 16 }}>
                      + Add Another Doctor
                    </button>

                    {/* Summary */}
                    <div style={{ background: '#F8F9FA', borderRadius: 12, padding: 14, marginBottom: 16 }}>
                      <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 8, color: '#333' }}>
                        📋 Summary
                      </div>
                      <div style={{ fontSize: 13, color: '#666' }}>🏥 {form.name} • {form.area}, {form.city}</div>
                      <div style={{ fontSize: 13, color: '#666' }}>
                        🛏 {form.total_beds} beds {form.emergency_capable ? '• 🚨 Emergency' : ''}
                      </div>
                      <div style={{ fontSize: 13, color: '#666' }}>🏥 {departments.length} departments</div>
                      <div style={{ fontSize: 13, color: '#666' }}>
                        👨‍⚕️ {doctors.filter(d => d.full_name).length} doctors
                      </div>
                      <div style={{ fontSize: 13, color: '#1A73E8', marginTop: 4, fontWeight: 600 }}>
                        🔑 Staff + Doctor login credentials will be generated automatically
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: 8 }}>
                      <button onClick={() => setFormStep(2)}
                        style={{ flex: 1, padding: '14px', background: '#f5f5f5',
                          color: '#333', border: 'none', borderRadius: 12,
                          fontSize: 14, fontWeight: 700, cursor: 'pointer' }}>← Back</button>
                      <button onClick={handleSubmitHospital} disabled={saving}
                        style={{ flex: 2, padding: '14px',
                          background: saving ? '#ccc' : 'linear-gradient(135deg, #2E7D32, #1B5E20)',
                          color: 'white', border: 'none', borderRadius: 12,
                          fontSize: 14, fontWeight: 700, cursor: 'pointer' }}>
                        {saving ? '⏳ Adding Hospital...' : '🏥 Add Hospital to System'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* STATS TAB */}
            {activeTab === 'stats' && stats && (
              <div>
                <div style={{ background: 'white', borderRadius: 14, padding: 16,
                  boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
                  <h3 style={{ margin: '0 0 16px', fontSize: 16 }}>Platform Overview</h3>
                  {[
                    { label: 'Total Hospitals', value: stats.total_hospitals },
                    { label: 'Active Hospitals', value: stats.active_hospitals },
                    { label: 'Pending Approval', value: stats.pending_hospitals },
                    { label: 'Total Tokens Today', value: stats.total_tokens_today },
                    { label: 'Active Tokens', value: stats.active_tokens }
                  ].map(item => (
                    <div key={item.label} style={{ display: 'flex',
                      justifyContent: 'space-between', padding: '12px 0',
                      borderBottom: '1px solid #f5f5f5' }}>
                      <span style={{ color: '#666', fontSize: 15 }}>{item.label}</span>
                      <span style={{ fontWeight: 700, fontSize: 15, color: '#1A73E8' }}>{item.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}