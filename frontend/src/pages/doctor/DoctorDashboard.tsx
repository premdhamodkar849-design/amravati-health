import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQueueStore } from '../../store/queueStore'
import { callNextPatient, completeConsultation, markNoShow } from '../../services/doctor/queueService'
import { updateDoctorStatus } from '../../services/doctor/statusService'
import { saveConsultation } from '../../services/doctor/consultationService'
import { supabase } from '../../services/shared/supabaseClient'

export default function DoctorDashboard() {
  const navigate = useNavigate()
  const [doctor, setDoctor] = useState<any>(null)
  const [doctorId, setDoctorId] = useState('')
  const [queue, setQueue] = useState<any[]>([])
  const [consultation, setConsultation] = useState({
    diagnosis_label: '', notes: '', prescription: [] as any[]
  })
  const [loading, setLoading] = useState(false)
  const [patientHistory, setPatientHistory] = useState<any[]>([])
  const [showHistory, setShowHistory] = useState(false)
  const { currentPatient, setCurrentPatient } = useQueueStore()

  useEffect(() => {
    const storedDoctorId = localStorage.getItem('doctor_id') || ''
    const storedDoctorName = localStorage.getItem('doctor_name') || ''
    const storedHospitalId = localStorage.getItem('hospital_id') || ''
    if (!storedDoctorId) { navigate('/doctor/login'); return }
    setDoctorId(storedDoctorId)
    const loadDoctor = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { navigate('/doctor/login'); return }
      const { data: doctorData } = await supabase
        .from('doctors').select('*').eq('id', storedDoctorId).maybeSingle()
      if (doctorData) {
        setDoctor(doctorData)
        if (doctorData.current_patient_token_id) {
          const { data: token } = await supabase
            .from('tokens').select('*, patients(*)')
            .eq('id', doctorData.current_patient_token_id).single()
          if (token) setCurrentPatient(token)
        }
      } else {
        setDoctor({ full_name: storedDoctorName, hospital_id: storedHospitalId,
          id: storedDoctorId, status: 'available', specialization: 'General Medicine' })
      }
      fetchQueue(storedDoctorId)
    }
    loadDoctor()
  }, [])

  const fetchQueue = async (did: string) => {
    const { data } = await supabase
      .from('tokens').select('*, patients(*)')
      .eq('doctor_id', did)
      .in('status', ['waiting', 'called', 'in_consultation'])
      .order('queue_position')
    setQueue(data || [])
  }

  const fetchPatientHistory = async (mobileNumber: string) => {
    if (!mobileNumber) return
    setShowHistory(false)
    const { data: patients } = await supabase
      .from('patients').select('id').eq('mobile_number', mobileNumber)
    if (!patients || patients.length === 0) {
      setPatientHistory([])
      setShowHistory(true)
      return
    }
    const patientIds = patients.map(p => p.id)
    const { data: history } = await supabase
      .from('tokens')
      .select('*, consultations(*), doctors(*)')
      .in('patient_id', patientIds)
      .eq('status', 'completed')
      .order('created_at', { ascending: false })
      .limit(10)
    setPatientHistory(history || [])
    setShowHistory(true)
  }

  useEffect(() => {
    if (!doctorId) return
    const channel = supabase.channel(`doctor-queue-${doctorId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tokens',
        filter: `doctor_id=eq.${doctorId}` }, () => fetchQueue(doctorId)).subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [doctorId])

  const handleCallNext = async () => {
    if (!doctorId) return
    setLoading(true)
    const res = await callNextPatient(doctorId)
    if (res.token) {
      setCurrentPatient(res.token)
      fetchQueue(doctorId)
      setShowHistory(false)
      setPatientHistory([])
    }
    setLoading(false)
  }

  const handleComplete = async () => {
    if (!currentPatient || !doctorId) return
    setLoading(true)
    await saveConsultation({ token_id: currentPatient.id, doctor_id: doctorId, ...consultation })
    await completeConsultation(currentPatient.id, doctorId)
    setCurrentPatient(null)
    setConsultation({ diagnosis_label: '', notes: '', prescription: [] })
    setShowHistory(false)
    setPatientHistory([])
    fetchQueue(doctorId)
    setLoading(false)
  }

  const handleNoShow = async () => {
    if (!currentPatient || !doctorId) return
    await markNoShow(currentPatient.id, doctorId)
    setCurrentPatient(null)
    setShowHistory(false)
    fetchQueue(doctorId)
  }

  const handleAdmit = async (wardType: string) => {
    if (!currentPatient || !doctorId) return
    setLoading(true)
    await supabase.from('tokens').update({ patient_state: 'both' }).eq('id', currentPatient.id)
    await supabase.from('notifications').insert({
      patient_mobile: currentPatient.patients?.mobile_number || '',
      token_id: currentPatient.id, type: 'bed_admission_alert',
      message: `🛏 Patient ${currentPatient.patients?.full_name} needs admission to ${wardType} Ward. Token: ${currentPatient.token_code}. Please assign a bed.`
    })
    await supabase.from('queue_events').insert({
      token_id: currentPatient.id, event_type: 'admitted', triggered_by_role: 'doctor',
      metadata: { ward_type: wardType, doctor_id: doctorId }
    })
    alert(`✅ Admission request sent!\nPatient: ${currentPatient.patients?.full_name}\nWard: ${wardType}`)
    setLoading(false)
  }

  const handleStatus = async (status: string) => {
    if (!doctorId) return
    await updateDoctorStatus(doctorId, status)
    setDoctor((prev: any) => ({ ...prev, status }))
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    localStorage.clear()
    navigate('/doctor/login')
  }

  const getTokenBadgeColor = (type: string) => {
    if (type === 'emergency') return '#D32F2F'
    if (type === 'scheduled') return '#1A73E8'
    return '#2E7D32'
  }

  const emergencyQueue = queue.filter(t => t.type === 'emergency')
  const normalQueue = queue.filter(t => t.type !== 'emergency')
  const sortedQueue = [...emergencyQueue, ...normalQueue]

  return (
    <div style={{ minHeight: '100vh', background: '#F8FAFC' }}>
      <div style={{ background: 'linear-gradient(135deg, #1A73E8 0%, #0D47A1 100%)',
        padding: '12px 16px', color: 'white', display: 'flex',
        justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: 16 }}>{doctor?.full_name || 'Doctor Dashboard'}</div>
          <div style={{ fontSize: 12, opacity: 0.9 }}>
            {doctor?.specialization || 'Loading...'} •
            <span style={{ marginLeft: 4, fontWeight: 600,
              color: doctor?.status === 'available' ? '#A5D6A7' :
                doctor?.status === 'on_break' ? '#FFE082' : '#EF9A9A' }}>
              ● {doctor?.status || 'loading'}
            </span>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          {['available', 'on_break', 'off_shift'].map(s => (
            <button key={s} onClick={() => handleStatus(s)}
              style={{ padding: '5px 10px', borderRadius: 8, border: 'none',
                fontSize: 11, fontWeight: 600, cursor: 'pointer',
                background: doctor?.status === s ? 'white' : 'rgba(255,255,255,0.2)',
                color: doctor?.status === s ? '#1A73E8' : 'white' }}>
              {s === 'available' ? '● Active' : s === 'on_break' ? '⏸ Break' : '⏹ End'}
            </button>
          ))}
          <button onClick={handleLogout}
            style={{ padding: '5px 10px', borderRadius: 8, border: 'none',
              background: 'rgba(255,255,255,0.2)', color: 'white', fontSize: 11, cursor: 'pointer' }}>
            Logout
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', height: 'calc(100vh - 56px)' }}>
        {/* LEFT */}
        <div style={{ width: '42%', borderRight: '1px solid #eee',
          overflowY: 'auto', padding: 16, background: '#FAFBFF' }}>
          <h3 style={{ margin: '0 0 12px', fontSize: 12, color: '#888',
            letterSpacing: 1, fontWeight: 700 }}>CURRENT PATIENT</h3>

          {!currentPatient ? (
            <div>
              <div style={{ background: 'white', borderRadius: 16, padding: 32,
                textAlign: 'center', boxShadow: '0 2px 12px rgba(0,0,0,0.06)', marginBottom: 16 }}>
                <div style={{ fontSize: 48, marginBottom: 8 }}>👨‍⚕️</div>
                <div style={{ color: '#999', fontSize: 14 }}>No active patient</div>
                <div style={{ color: '#bbb', fontSize: 12, marginTop: 4 }}>
                  {sortedQueue.length} patient{sortedQueue.length !== 1 ? 's' : ''} waiting
                </div>
              </div>
              <button onClick={handleCallNext} disabled={loading || sortedQueue.length === 0}
                style={{ width: '100%', padding: '16px',
                  background: sortedQueue.length === 0 ? '#ccc' :
                    'linear-gradient(135deg, #1A73E8, #0D47A1)',
                  color: 'white', border: 'none', borderRadius: 14,
                  fontSize: 15, fontWeight: 700, cursor: 'pointer',
                  boxShadow: sortedQueue.length > 0 ? '0 4px 15px rgba(26,115,232,0.4)' : 'none' }}>
                {loading ? '⏳ Calling...' : sortedQueue.length === 0 ?
                  '✅ No Patients Waiting' : `📢 Call Next Patient (${sortedQueue.length} waiting)`}
              </button>
            </div>
          ) : (
            <div>
              {/* Patient Card */}
              <div style={{ background: 'white', borderRadius: 14, padding: 16, marginBottom: 12,
                boxShadow: '0 4px 15px rgba(0,0,0,0.08)',
                borderLeft: `5px solid ${getTokenBadgeColor(currentPatient.type)}` }}>
                <div style={{ display: 'flex', justifyContent: 'space-between',
                  alignItems: 'center', marginBottom: 10 }}>
                  <div style={{ fontWeight: 700, fontSize: 17, color: '#1C1C1E' }}>
                    {currentPatient.patients?.full_name}
                  </div>
                  <span style={{ background: getTokenBadgeColor(currentPatient.type),
                    color: 'white', fontSize: 11, padding: '3px 10px',
                    borderRadius: 20, fontWeight: 700 }}>
                    {currentPatient.type?.toUpperCase()}
                  </span>
                </div>
                <div style={{ fontSize: 13, color: '#666', marginBottom: 4 }}>
                  📱 {currentPatient.patients?.mobile_number}
                </div>
                <div style={{ fontSize: 13, color: '#333', background: '#F8F9FA',
                  padding: '8px 12px', borderRadius: 8, marginTop: 8 }}>
                  💬 {currentPatient.patients?.chief_complaint}
                </div>
                <div style={{ fontSize: 11, color: '#aaa', marginTop: 8, fontFamily: 'monospace' }}>
                  {currentPatient.token_code}
                </div>

                {/* Patient History Button */}
                <button onClick={() => fetchPatientHistory(currentPatient.patients?.mobile_number)}
                  style={{ width: '100%', padding: '8px', background: '#E3F2FD',
                    color: '#1A73E8', border: 'none', borderRadius: 8,
                    fontSize: 13, fontWeight: 600, cursor: 'pointer', marginTop: 10 }}>
                  📋 View Patient History
                </button>

                {/* History Panel */}
                {showHistory && (
                  <div style={{ background: '#F8F9FA', borderRadius: 10,
                    padding: 12, marginTop: 8, maxHeight: 200, overflowY: 'auto',
                    border: '1px solid #E0E0E0' }}>
                    {patientHistory.length === 0 ? (
                      <div style={{ textAlign: 'center', color: '#999',
                        fontSize: 13, padding: '10px 0' }}>
                        🆕 First visit — no history found
                      </div>
                    ) : (
                      <>
                        <div style={{ fontWeight: 700, fontSize: 13,
                          marginBottom: 8, color: '#333' }}>
                          📋 Past Visits ({patientHistory.length})
                        </div>
                        {patientHistory.map((visit: any) => (
                          <div key={visit.id} style={{ background: 'white',
                            borderRadius: 8, padding: 10, marginBottom: 8,
                            border: '1px solid #E0E0E0' }}>
                            <div style={{ fontSize: 11, color: '#888', marginBottom: 4 }}>
                              📅 {new Date(visit.created_at).toLocaleDateString('en-IN')} •
                              👨‍⚕️ {visit.doctors?.full_name}
                            </div>
                            {visit.consultations?.map((c: any, i: number) => (
                              <div key={i}>
                                {c.diagnosis_label && (
                                  <div style={{ fontSize: 13, fontWeight: 600,
                                    color: '#D32F2F' }}>
                                    🩺 {c.diagnosis_label}
                                  </div>
                                )}
                                {c.notes && (
                                  <div style={{ fontSize: 12, color: '#555', marginTop: 2 }}>
                                    {c.notes}
                                  </div>
                                )}
                              </div>
                            ))}
                            {(!visit.consultations || visit.consultations.length === 0) && (
                              <div style={{ fontSize: 12, color: '#999' }}>No notes recorded</div>
                            )}
                          </div>
                        ))}
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* Consultation Form */}
              <div style={{ background: 'white', borderRadius: 14, padding: 16,
                marginBottom: 12, boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
                <div style={{ fontSize: 12, color: '#888', fontWeight: 700,
                  marginBottom: 12, letterSpacing: 1 }}>CONSULTATION NOTES</div>
                <div style={{ marginBottom: 12 }}>
                  <label style={{ fontSize: 13, color: '#666', display: 'block', marginBottom: 4 }}>
                    Diagnosis
                  </label>
                  <input value={consultation.diagnosis_label}
                    onChange={e => setConsultation({ ...consultation, diagnosis_label: e.target.value })}
                    placeholder="Enter diagnosis..."
                    style={{ width: '100%', padding: '10px 12px', borderRadius: 8,
                      border: '1.5px solid #E0E0E0', fontSize: 14,
                      boxSizing: 'border-box', outline: 'none' }} />
                </div>
                <div>
                  <label style={{ fontSize: 13, color: '#666', display: 'block', marginBottom: 4 }}>
                    Clinical Notes
                  </label>
                  <textarea value={consultation.notes}
                    onChange={e => setConsultation({ ...consultation, notes: e.target.value })}
                    placeholder="Clinical observations, treatment plan..."
                    rows={3}
                    style={{ width: '100%', padding: '10px 12px', borderRadius: 8,
                      border: '1.5px solid #E0E0E0', fontSize: 14,
                      boxSizing: 'border-box', resize: 'none', outline: 'none' }} />
                </div>
              </div>

              {/* Actions */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button onClick={handleComplete} disabled={loading}
                    style={{ flex: 2, padding: '13px',
                      background: 'linear-gradient(135deg, #2E7D32, #1B5E20)',
                      color: 'white', border: 'none', borderRadius: 12,
                      fontSize: 14, fontWeight: 700, cursor: 'pointer',
                      boxShadow: '0 4px 12px rgba(46,125,50,0.3)' }}>
                    ✓ Complete
                  </button>
                  <button onClick={handleNoShow}
                    style={{ flex: 1, padding: '13px', background: 'white',
                      color: '#D32F2F', border: '2px solid #D32F2F',
                      borderRadius: 12, fontSize: 14, fontWeight: 700, cursor: 'pointer' }}>
                    No Show
                  </button>
                </div>
                <div style={{ background: '#FFF8E1', borderRadius: 12,
                  padding: 12, border: '1px solid #FFE082' }}>
                  <div style={{ fontSize: 12, color: '#F57C00', fontWeight: 700, marginBottom: 8 }}>
                    🛏 ADMIT PATIENT TO WARD
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    {[
                      { label: 'General Ward', icon: '🏥', bg: '#E8F5E9', color: '#2E7D32', border: '#A5D6A7' },
                      { label: 'Emergency Ward', icon: '🚨', bg: '#FFEBEE', color: '#C62828', border: '#EF9A9A' },
                      { label: 'ICU', icon: '❤️', bg: '#F3E5F5', color: '#6A1B9A', border: '#CE93D8' },
                      { label: 'Pediatric Ward', icon: '👶', bg: '#E8F5E9', color: '#2E7D32', border: '#A5D6A7' },
                      { label: 'Maternity Ward', icon: '🤱', bg: '#FFF3E0', color: '#E65100', border: '#FFCC80' },
                      { label: 'Orthopedic Ward', icon: '🦴', bg: '#E0F7FA', color: '#00838F', border: '#80DEEA' }
                    ].map(ward => (
                      <button key={ward.label} onClick={() => handleAdmit(ward.label)} disabled={loading}
                        style={{ padding: '10px 8px', background: ward.bg, color: ward.color,
                          border: `1.5px solid ${ward.border}`, borderRadius: 10,
                          fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>
                        {ward.icon} {ward.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* RIGHT: Queue */}
        <div style={{ flex: 1, overflowY: 'auto', padding: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between',
            alignItems: 'center', marginBottom: 12 }}>
            <h3 style={{ margin: 0, fontSize: 12, color: '#888',
              letterSpacing: 1, fontWeight: 700 }}>
              WAITING QUEUE ({sortedQueue.length})
            </h3>
            {sortedQueue.length > 0 && !currentPatient && (
              <button onClick={handleCallNext} disabled={loading}
                style={{ padding: '8px 16px', background: '#1A73E8', color: 'white',
                  border: 'none', borderRadius: 20, fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
                Call Next →
              </button>
            )}
          </div>

          {sortedQueue.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 60, color: '#999' }}>
              <div style={{ fontSize: 48, marginBottom: 8 }}>🎉</div>
              <div style={{ fontSize: 15 }}>Queue is empty!</div>
            </div>
          ) : sortedQueue.map((token: any, index: number) => (
            <div key={token.id} style={{ background: 'white', borderRadius: 14,
              padding: 14, marginBottom: 10, boxShadow: '0 2px 10px rgba(0,0,0,0.06)',
              borderLeft: `4px solid ${getTokenBadgeColor(token.type)}`,
              display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                  <span style={{ background: '#E3F2FD', color: '#1A73E8', fontWeight: 700,
                    fontSize: 13, width: 28, height: 28, borderRadius: '50%',
                    display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    {index + 1}
                  </span>
                  <span style={{ fontWeight: 700, fontSize: 15, color: '#1C1C1E' }}>
                    {token.patients?.full_name}
                  </span>
                  <span style={{ background: getTokenBadgeColor(token.type), color: 'white',
                    fontSize: 10, padding: '2px 8px', borderRadius: 20, fontWeight: 700 }}>
                    {token.type?.toUpperCase()}
                  </span>
                </div>
                <div style={{ fontSize: 13, color: '#666', marginLeft: 36 }}>
                  {token.patients?.chief_complaint?.slice(0, 60)}
                </div>
                <div style={{ fontSize: 11, fontFamily: 'monospace', color: '#aaa',
                  marginLeft: 36, marginTop: 2 }}>
                  {token.token_code}
                </div>
              </div>
              <div style={{ textAlign: 'right', marginLeft: 12 }}>
                {token.physical_arrival_confirmed ? (
                  <span style={{ color: '#2E7D32', fontSize: 12, fontWeight: 700,
                    background: '#E8F5E9', padding: '4px 8px', borderRadius: 20 }}>
                    ✅ Arrived
                  </span>
                ) : (
                  <span style={{ color: '#F57C00', fontSize: 12, background: '#FFF3E0',
                    padding: '4px 8px', borderRadius: 20 }}>
                    ⏳ Waiting
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}