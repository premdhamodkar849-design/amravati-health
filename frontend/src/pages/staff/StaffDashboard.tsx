import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useRealtimeBeds } from '../../hooks/useRealtimeBeds'
import { useEmergencyAlert } from '../../hooks/useEmergencyAlert'
import { useBedStore } from '../../store/bedStore'
import { useAlertStore } from '../../store/alertStore'
import { releaseBed } from '../../services/staff/bedService'
import { confirmPatientArrival, getPendingArrivals } from '../../services/staff/arrivalService'
import { supabase } from '../../services/shared/supabaseClient'

const WARDS = ['General', 'Emergency', 'ICU', 'Pediatric', 'Maternity', 'Orthopedic']
const WARD_COLORS: Record<string, { bg: string, border: string, text: string, icon: string }> = {
  'General':    { bg: '#E3F2FD', border: '#1A73E8', text: '#1A73E8', icon: '🏥' },
  'Emergency':  { bg: '#FFEBEE', border: '#D32F2F', text: '#D32F2F', icon: '🚨' },
  'ICU':        { bg: '#F3E5F5', border: '#7B1FA2', text: '#7B1FA2', icon: '❤️' },
  'Pediatric':  { bg: '#E8F5E9', border: '#2E7D32', text: '#2E7D32', icon: '👶' },
  'Maternity':  { bg: '#FFF3E0', border: '#F57C00', text: '#F57C00', icon: '🤱' },
  'Orthopedic': { bg: '#E0F7FA', border: '#00838F', text: '#00838F', icon: '🦴' },
}

export default function StaffDashboard() {
  const navigate = useNavigate()
  const storedHospitalId = localStorage.getItem('hospital_id') || ''
  const storedStaffId = localStorage.getItem('staff_id') || ''
  const [activeTab, setActiveTab] = useState<'beds'|'emergency'|'admissions'|'arrivals'|'queue'|'alerts'>('beds')
  const [arrivals, setArrivals] = useState<any[]>([])
  const [queue, setQueue] = useState<any[]>([])
  const [admissionRequests, setAdmissionRequests] = useState<any[]>([])
  const [emergencyPatients, setEmergencyPatients] = useState<any[]>([])
  const [hospitalDoctors, setHospitalDoctors] = useState<any[]>([])
  const [hospitalName, setHospitalName] = useState('')
  const [selectedBed, setSelectedBed] = useState('')
  const [newBedNumber, setNewBedNumber] = useState('')
  const [newBedWard, setNewBedWard] = useState('General')
  const [activeWardFilter, setActiveWardFilter] = useState('All')
  const [showWalkinForm, setShowWalkinForm] = useState(false)
  const [walkin, setWalkin] = useState({ full_name: '', mobile: '', complaint: '' })
  const [walkinDoctorId, setWalkinDoctorId] = useState('')
  const [walkinBedId, setWalkinBedId] = useState('')
  const { beds, totalBeds, availableBeds } = useBedStore()
  const { alerts, dismissAlert } = useAlertStore()

  useRealtimeBeds(storedHospitalId)
  useEmergencyAlert(storedHospitalId)

  useEffect(() => {
    const load = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { navigate('/staff/login'); return }
      if (!storedHospitalId) { navigate('/staff/login'); return }
      loadAll()
    }
    load()
  }, [])

  useEffect(() => {
    if (!storedHospitalId) return
    const channel = supabase.channel(`staff-rt-${storedHospitalId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tokens',
        filter: `hospital_id=eq.${storedHospitalId}` }, () => loadAll())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications' },
        () => { loadAdmissionRequests(); loadEmergencyPatients() })
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [storedHospitalId])

  const loadAll = () => {
    loadHospitalName(); loadArrivals(); loadQueue()
    loadAdmissionRequests(); loadEmergencyPatients()
  }

  const loadHospitalName = async () => {
    const { data } = await supabase.from('hospitals')
      .select('name').eq('id', storedHospitalId).single()
    if (data) setHospitalName(data.name)
  }

  const loadArrivals = async () => {
    const data = await getPendingArrivals(storedHospitalId)
    setArrivals(data)
  }

  const loadAdmissionRequests = async () => {
    const { data } = await supabase
      .from('notifications')
      .select('*, tokens(*, patients(*))')
      .eq('type', 'bed_admission_alert')
      .eq('is_read', false)
      .order('created_at', { ascending: false })
    setAdmissionRequests((data || []).filter((n: any) => n.tokens?.type !== 'emergency'))
  }

  const loadEmergencyPatients = async () => {
    const { data } = await supabase
      .from('tokens').select('*, patients(*), doctors(*)')
      .eq('hospital_id', storedHospitalId).eq('type', 'emergency')
      .in('status', ['waiting', 'called', 'in_consultation'])
      .order('created_at', { ascending: false })
    setEmergencyPatients(data || [])
  }

  const loadHospitalDoctors = async () => {
    const { data } = await supabase
      .from('doctors').select('*, departments(*)')
      .eq('hospital_id', storedHospitalId)
      .neq('status', 'off_shift')
    setHospitalDoctors(data || [])
  }

  const loadQueue = async () => {
    const { data } = await supabase
      .from('tokens')
      .select('*, patients(*), doctors(*), departments(*)')
      .eq('hospital_id', storedHospitalId)
      .in('status', ['waiting', 'called', 'in_consultation', 'admitted'])
      .order('queue_position')
    setQueue(data || [])
  }

  const handleAssignBed = async (bedId: string, tokenId: string, notifId: string) => {
    if (!bedId || !tokenId) return
    const bed = beds.find(b => b.id === bedId)
    if (!bed) return
    await supabase.from('beds').update({
      status: 'occupied', occupied_by_token_id: tokenId,
      assigned_by_staff_id: storedStaffId, assigned_at: new Date().toISOString()
    }).eq('id', bedId)
    await supabase.from('tokens')
      .update({ patient_state: 'both', status: 'admitted' }).eq('id', tokenId)
    if (notifId) await supabase.from('notifications')
      .update({ is_read: true }).eq('id', notifId)
    await supabase.from('queue_events').insert({
      token_id: tokenId, event_type: 'bed_assigned', triggered_by_role: 'staff',
      triggered_by_user_id: storedStaffId,
      metadata: { bed_number: bed.bed_number, ward: bed.ward, bed_id: bedId }
    })
    setSelectedBed('')
    loadAll()
    alert(`✅ Patient admitted to ${bed.ward} Ward — Bed ${bed.bed_number}!`)
  }

  const handleEmergencyAdmit = async (token: any, bedId: string) => {
    if (!bedId) { alert('Select a bed first!'); return }
    await handleAssignBed(bedId, token.id, '')
    await supabase.from('notifications').insert({
      patient_mobile: token.patients?.mobile_number || '',
      token_id: token.id, type: 'emergency_admitted',
      message: `🚨 ${token.patients?.full_name} admitted to Emergency. Token: ${token.token_code}`
    })
  }

  const handleWalkinEmergency = async () => {
    if (!walkin.full_name || !walkin.mobile || !walkinBedId) {
      alert('Fill patient name, mobile and select a bed!')
      return
    }
    const bed = beds.find(b => b.id === walkinBedId)
    if (!bed) return

    const { data: patient, error: patErr } = await supabase
      .from('patients').insert({
        full_name: walkin.full_name,
        mobile_number: walkin.mobile,
        chief_complaint: walkin.complaint
      }).select().single()

    if (patErr || !patient) {
      alert(`Failed to create patient: ${patErr?.message}`)
      return
    }

    const { data: dept } = await supabase
      .from('departments')
      .select('id')
      .eq('hospital_id', storedHospitalId)
      .limit(1)
      .single()

    const tokenCode = `EMRG-WALK-${Date.now().toString().slice(-4)}`
    const { data: token, error: tokErr } = await supabase
      .from('tokens').insert({
        hospital_id: storedHospitalId,
        patient_id: patient.id,
        doctor_id: walkinDoctorId || null,
        department_id: dept?.id || null,
        token_code: tokenCode,
        type: 'emergency',
        status: 'admitted',
        patient_state: 'both',
        queue_position: 0,
        physical_arrival_confirmed: true
      }).select().single()

    if (tokErr || !token) {
      alert(`Failed to create token: ${tokErr?.message}`)
      return
    }

    await supabase.from('beds').update({
      status: 'occupied',
      occupied_by_token_id: token.id,
      assigned_by_staff_id: storedStaffId,
      assigned_at: new Date().toISOString()
    }).eq('id', walkinBedId)

    if (walkinDoctorId) {
      await supabase.from('notifications').insert({
        patient_mobile: walkin.mobile,
        token_id: token.id,
        type: 'emergency_walkin',
        message: `🚨 WALK-IN EMERGENCY: ${walkin.full_name} admitted to Bed ${bed.bed_number}. Complaint: ${walkin.complaint}. Please attend immediately.`
      })
    }

    alert(`✅ Emergency patient admitted!\nBed: ${bed.bed_number}\nToken: ${tokenCode}`)
    setShowWalkinForm(false)
    setWalkin({ full_name: '', mobile: '', complaint: '' })
    setWalkinDoctorId('')
    setWalkinBedId('')
    loadAll()
  }
  const handleAddBed = async () => {
    const wardBeds = beds.filter(b => b.ward === newBedWard)
    const prefix = newBedWard === 'General' ? 'B' : newBedWard === 'Emergency' ? 'EMRG' :
      newBedWard === 'ICU' ? 'ICU' : newBedWard === 'Pediatric' ? 'PEDS' :
      newBedWard === 'Maternity' ? 'MAT' : 'ORT'
    const autoNumber = `${prefix}-${String(wardBeds.length + 1).padStart(2, '0')}`
    await supabase.from('beds').insert({
      hospital_id: storedHospitalId, bed_number: newBedNumber || autoNumber,
      status: 'available', ward: newBedWard
    })
    await supabase.from('hospitals')
      .update({ total_beds: totalBeds + 1, available_beds: availableBeds + 1 })
      .eq('id', storedHospitalId)
    setNewBedNumber('')
    loadAll()
  }

  const handleRemoveBed = async (bedId: string, bedNumber: string) => {
    if (!confirm(`Remove bed ${bedNumber}?`)) return
    const { error } = await supabase.from('beds').delete().eq('id', bedId)
    if (error) { alert(`Error: ${error.message}`); return }
    await supabase.from('hospitals')
      .update({ total_beds: Math.max(0, totalBeds - 1), available_beds: Math.max(0, availableBeds - 1) })
      .eq('id', storedHospitalId)
    loadAll()
  }

  const handleReleaseBed = async (bedId: string) => {
    await releaseBed(bedId, storedStaffId)
    await supabase.from('hospitals')
      .update({ available_beds: availableBeds + 1 }).eq('id', storedHospitalId)
    loadAll()
  }

  const handleConfirmArrival = async (tokenId: string) => {
    await confirmPatientArrival(tokenId, storedStaffId)
    loadArrivals()
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    localStorage.clear()
    navigate('/staff/login')
  }

  const getBedStyle = (status: string) => {
    if (status === 'available') return { bg: '#E8F5E9', border: '#2E7D32', text: '#2E7D32', icon: '🟢' }
    if (status === 'occupied') return { bg: '#FFEBEE', border: '#D32F2F', text: '#D32F2F', icon: '🔴' }
    if (status === 'reserved') return { bg: '#FFF3E0', border: '#F57C00', text: '#F57C00', icon: '🟡' }
    return { bg: '#F5F5F5', border: '#999', text: '#999', icon: '⚫' }
  }

  const activeAlerts = alerts.filter(a => !a.dismissed)
  const occupiedBeds = beds.filter(b => b.status === 'occupied').length
  const availableBedsList = beds.filter(b => b.status === 'available')
  const wardGroups = WARDS.reduce((acc, ward) => {
    acc[ward] = beds.filter(b => b.ward === ward); return acc
  }, {} as Record<string, any[]>)
  const filteredBeds = activeWardFilter === 'All' ? beds : beds.filter(b => b.ward === activeWardFilter)
  const emergAvailableBeds = beds.filter(b => b.status === 'available' &&
    (b.ward === 'Emergency' || b.ward === 'General'))

  const tabs = [
    { key: 'beds', label: '🛏 Beds', count: totalBeds },
    { key: 'emergency', label: '🚨 Emergency', count: emergencyPatients.length },
    { key: 'admissions', label: '🏥 Admissions', count: admissionRequests.length },
    { key: 'arrivals', label: '✅ Arrivals', count: arrivals.length },
    { key: 'queue', label: '👥 Queue', count: queue.length },
    { key: 'alerts', label: '🔔 Alerts', count: activeAlerts.length }
  ]

  const BedCard = ({ bed }: { bed: any }) => {
    const s = getBedStyle(bed.status)
    const occupant = queue.find(t => t.id === bed.occupied_by_token_id)
    return (
      <div style={{ background: s.bg, borderRadius: 12, padding: 10,
        textAlign: 'center', border: `2px solid ${s.border}` }}>
        <div style={{ fontSize: 18, marginBottom: 2 }}>{s.icon}</div>
        <div style={{ fontSize: 13, fontWeight: 700, color: s.text }}>{bed.bed_number}</div>
        {occupant && (
          <div style={{ fontSize: 9, color: '#D32F2F', marginTop: 3,
            background: '#FFEBEE', borderRadius: 4, padding: '1px 4px', fontWeight: 600 }}>
            {occupant.patients?.full_name?.split(' ')[0]}
          </div>
        )}
        <div style={{ display: 'flex', gap: 4, marginTop: 6, justifyContent: 'center' }}>
          {bed.status === 'occupied' && (
            <button onClick={() => handleReleaseBed(bed.id)}
              style={{ fontSize: 9, padding: '2px 6px', background: '#D32F2F',
                color: 'white', border: 'none', borderRadius: 4, cursor: 'pointer' }}>
              Release
            </button>
          )}
          {bed.status === 'available' && (
            <button onClick={() => handleRemoveBed(bed.id, bed.bed_number)}
              style={{ fontSize: 9, padding: '2px 6px', background: '#757575',
                color: 'white', border: 'none', borderRadius: 4, cursor: 'pointer' }}>
              Remove
            </button>
          )}
        </div>
      </div>
    )
  }

  const inputStyle: React.CSSProperties = {
    width: '100%', padding: '10px 12px', borderRadius: 8,
    border: '1.5px solid #FFCDD2', fontSize: 14, boxSizing: 'border-box'
  }

  return (
    <div style={{ minHeight: '100vh', background: '#F0F4FF' }}>
      <div style={{ background: 'linear-gradient(135deg, #1A73E8 0%, #0D47A1 100%)',
        padding: '16px', color: 'white' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: 11, opacity: 0.8 }}>STAFF PORTAL</div>
            <div style={{ fontWeight: 700, fontSize: 18 }}>{hospitalName || 'Loading...'}</div>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            {emergencyPatients.length > 0 && (
              <div onClick={() => setActiveTab('emergency')}
                style={{ background: '#D32F2F', borderRadius: 20, padding: '4px 10px',
                  fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>
                🚨 {emergencyPatients.length} EMERGENCY
              </div>
            )}
            {admissionRequests.length > 0 && (
              <div onClick={() => setActiveTab('admissions')}
                style={{ background: '#FF6F00', borderRadius: 20, padding: '4px 10px',
                  fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>
                🏥 {admissionRequests.length} Pending
              </div>
            )}
            <button onClick={handleLogout}
              style={{ background: 'rgba(255,255,255,0.2)', border: 'none',
                color: 'white', padding: '8px 14px', borderRadius: 10,
                cursor: 'pointer', fontSize: 13, fontWeight: 600 }}>
              Logout
            </button>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 6, marginTop: 16 }}>
          {[
            { label: 'Total', value: totalBeds, color: '#fff' },
            { label: 'Available', value: availableBeds, color: '#A5D6A7' },
            { label: 'Occupied', value: occupiedBeds, color: '#EF9A9A' },
            { label: 'Emergency', value: emergencyPatients.length, color: '#FF8A80' },
            { label: 'Admissions', value: admissionRequests.length, color: '#FFE082' }
          ].map(s => (
            <div key={s.label} style={{ flex: 1, background: 'rgba(255,255,255,0.15)',
              borderRadius: 10, padding: '8px 4px', textAlign: 'center' }}>
              <div style={{ fontSize: 18, fontWeight: 700, color: s.color }}>{s.value}</div>
              <div style={{ fontSize: 9, opacity: 0.8 }}>{s.label}</div>
            </div>
          ))}
        </div>
      </div>

      <div style={{ display: 'flex', background: 'white',
        borderBottom: '2px solid #eee', overflowX: 'auto' }}>
        {tabs.map(tab => (
          <button key={tab.key} onClick={() => setActiveTab(tab.key as any)}
            style={{ flex: 1, padding: '12px 4px', border: 'none', background: 'none',
              fontSize: 11, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap',
              color: activeTab === tab.key ? '#1A73E8' : '#666',
              borderBottom: activeTab === tab.key ? '3px solid #1A73E8' : '3px solid transparent' }}>
            {tab.label}
            {tab.count > 0 && (
              <span style={{
                background: tab.key === 'emergency' ? '#D32F2F' :
                  tab.key === 'admissions' ? '#FF6F00' :
                  activeTab === tab.key ? '#1A73E8' : '#ddd',
                color: 'white', fontSize: 10, fontWeight: 700,
                padding: '1px 5px', borderRadius: 10, marginLeft: 3 }}>
                {tab.count}
              </span>
            )}
          </button>
        ))}
      </div>

      <div style={{ padding: 16 }}>

        {activeTab === 'beds' && (
          <div>
            <div style={{ background: 'white', borderRadius: 14, padding: 16,
              marginBottom: 16, boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: '#333', marginBottom: 12 }}>➕ Add New Bed</div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <input value={newBedNumber} onChange={e => setNewBedNumber(e.target.value)}
                  placeholder="Leave empty for auto-number"
                  style={{ flex: 2, minWidth: 150, padding: '10px 12px', borderRadius: 8,
                    border: '1.5px solid #E0E0E0', fontSize: 14, boxSizing: 'border-box' }} />
                <select value={newBedWard} onChange={e => setNewBedWard(e.target.value)}
                  style={{ flex: 1, minWidth: 130, padding: '10px 12px', borderRadius: 8,
                    border: '1.5px solid #E0E0E0', fontSize: 14, background: 'white' }}>
                  {WARDS.map(w => <option key={w} value={w}>{WARD_COLORS[w].icon} {w}</option>)}
                </select>
                <button onClick={handleAddBed}
                  style={{ padding: '10px 20px', background: '#2E7D32', color: 'white',
                    border: 'none', borderRadius: 10, fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>
                  + Add
                </button>
              </div>
              <div style={{ fontSize: 12, color: '#888', marginTop: 8 }}>
                {totalBeds} total • {availableBeds} available • {occupiedBeds} occupied
              </div>
            </div>

            <div style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
              {['All', ...WARDS].map(ward => (
                <button key={ward} onClick={() => setActiveWardFilter(ward)}
                  style={{ padding: '6px 12px', borderRadius: 20, border: 'none',
                    fontSize: 12, fontWeight: 600, cursor: 'pointer',
                    background: activeWardFilter === ward ?
                      (WARD_COLORS[ward]?.border || '#1A73E8') : '#E8EAF6',
                    color: activeWardFilter === ward ? 'white' : '#555' }}>
                  {ward === 'All' ? '🏨 All' : `${WARD_COLORS[ward].icon} ${ward}`}
                  <span style={{ marginLeft: 4, opacity: 0.8 }}>
                    ({ward === 'All' ? beds.length : beds.filter(b => b.ward === ward).length})
                  </span>
                </button>
              ))}
            </div>

            {activeWardFilter === 'All' ? (
              WARDS.filter(w => wardGroups[w]?.length > 0).map(ward => (
                <div key={ward} style={{ marginBottom: 20 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                    <span style={{ fontSize: 16 }}>{WARD_COLORS[ward].icon}</span>
                    <span style={{ fontWeight: 700, fontSize: 14, color: WARD_COLORS[ward].text }}>
                      {ward} Ward
                    </span>
                    <span style={{ background: WARD_COLORS[ward].bg, color: WARD_COLORS[ward].text,
                      fontSize: 11, padding: '2px 8px', borderRadius: 10, fontWeight: 600 }}>
                      {wardGroups[ward].filter(b => b.status === 'available').length} free / {wardGroups[ward].length} total
                    </span>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
                    {wardGroups[ward].map(bed => <BedCard key={bed.id} bed={bed} />)}
                  </div>
                </div>
              ))
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
                {filteredBeds.map(bed => <BedCard key={bed.id} bed={bed} />)}
              </div>
            )}

            <div style={{ display: 'flex', gap: 16, marginTop: 16, flexWrap: 'wrap' }}>
              {[{ icon: '🟢', label: 'Available' }, { icon: '🔴', label: 'Occupied' },
                { icon: '🟡', label: 'Reserved' }, { icon: '⚫', label: 'Maintenance' }
              ].map(l => (
                <div key={l.label} style={{ display: 'flex', alignItems: 'center',
                  gap: 4, fontSize: 12, color: '#666' }}>
                  <span>{l.icon}</span> {l.label}
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'emergency' && (
          <div>
            <button onClick={() => { setShowWalkinForm(!showWalkinForm); loadHospitalDoctors() }}
              style={{ width: '100%', padding: '14px',
                background: 'linear-gradient(135deg, #D32F2F, #B71C1C)',
                color: 'white', border: 'none', borderRadius: 14,
                fontSize: 15, fontWeight: 700, cursor: 'pointer', marginBottom: 16,
                boxShadow: '0 4px 15px rgba(211,47,47,0.4)' }}>
              🚨 + Admit Walk-in Emergency Patient
            </button>

            {showWalkinForm && (
              <div style={{ background: 'white', borderRadius: 16, padding: 16,
                marginBottom: 16, border: '2px solid #FFCDD2' }}>
                <div style={{ fontWeight: 700, fontSize: 15, color: '#D32F2F', marginBottom: 14 }}>
                  🚨 Walk-in Emergency — Direct Admission
                </div>
                {([
                  { label: 'Patient Full Name *', key: 'full_name', placeholder: 'Enter full name' },
                  { label: 'Mobile Number *', key: 'mobile', placeholder: '10-digit number' },
                  { label: 'Chief Complaint / Injury', key: 'complaint', placeholder: 'e.g. Road accident, chest pain' }
                ] as const).map(field => (
                  <div key={field.key} style={{ marginBottom: 10 }}>
                    <label style={{ fontSize: 12, color: '#666', display: 'block', marginBottom: 4 }}>
                      {field.label}
                    </label>
                    <input value={walkin[field.key]}
                      onChange={e => setWalkin(w => ({ ...w, [field.key]: e.target.value }))}
                      placeholder={field.placeholder} style={inputStyle} />
                  </div>
                ))}

                <div style={{ marginBottom: 10 }}>
                  <label style={{ fontSize: 12, color: '#666', display: 'block', marginBottom: 4 }}>
                    Assign Specialist Doctor (Optional)
                  </label>
                  <select value={walkinDoctorId} onChange={e => setWalkinDoctorId(e.target.value)}
                    style={{ ...inputStyle, background: 'white' }}>
                    <option value=''>-- Select Doctor / Specialist --</option>
                    {hospitalDoctors.map(doc => (
                      <option key={doc.id} value={doc.id}>
                        {doc.full_name} — {doc.specialization || doc.departments?.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div style={{ marginBottom: 14 }}>
                  <label style={{ fontSize: 12, color: '#666', display: 'block', marginBottom: 6 }}>
                    Select Bed *
                  </label>
                  {emergAvailableBeds.length === 0 ? (
                    <div style={{ color: '#D32F2F', fontSize: 13, fontWeight: 600 }}>
                      ❌ No emergency beds! Add beds in Beds tab.
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {emergAvailableBeds.map(bed => (
                        <button key={bed.id}
                          onClick={() => setWalkinBedId(walkinBedId === bed.id ? '' : bed.id)}
                          style={{ padding: '7px 12px',
                            background: walkinBedId === bed.id ? '#D32F2F' : '#FFEBEE',
                            color: walkinBedId === bed.id ? 'white' : '#D32F2F',
                            border: '2px solid #D32F2F', borderRadius: 10,
                            fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>
                          🛏 {bed.bed_number} ({bed.ward})
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div style={{ display: 'flex', gap: 8 }}>
                  <button onClick={handleWalkinEmergency}
                    disabled={!walkin.full_name || !walkin.mobile || !walkinBedId}
                    style={{ flex: 2, padding: '13px',
                      background: walkin.full_name && walkin.mobile && walkinBedId ?
                        'linear-gradient(135deg, #D32F2F, #B71C1C)' : '#ccc',
                      color: 'white', border: 'none', borderRadius: 12,
                      fontSize: 14, fontWeight: 700, cursor: 'pointer' }}>
                    🚨 Admit Emergency Patient
                  </button>
                  <button onClick={() => setShowWalkinForm(false)}
                    style={{ flex: 1, padding: '13px', background: '#f5f5f5',
                      color: '#333', border: 'none', borderRadius: 12, cursor: 'pointer' }}>
                    Cancel
                  </button>
                </div>
              </div>
            )}

            <div style={{ background: '#FFEBEE', borderRadius: 12, padding: 12,
              marginBottom: 16, fontSize: 13, color: '#D32F2F',
              border: '2px solid #FFCDD2', fontWeight: 600 }}>
              🚨 BOOKED EMERGENCY PATIENTS — Admit immediately!
            </div>
            {emergencyPatients.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 40, background: 'white', borderRadius: 16 }}>
                <div style={{ fontSize: 40, marginBottom: 8 }}>✅</div>
                <div style={{ color: '#999' }}>No booked emergency patients</div>
              </div>
            ) : emergencyPatients.map((token: any) => (
              <div key={token.id} style={{ background: 'white', borderRadius: 16,
                padding: 16, marginBottom: 16,
                boxShadow: '0 4px 15px rgba(211,47,47,0.15)', border: '2px solid #FFCDD2' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between',
                  alignItems: 'flex-start', marginBottom: 12 }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 18, color: '#D32F2F', marginBottom: 4 }}>
                      🚨 {token.patients?.full_name}
                    </div>
                    <div style={{ fontSize: 13, color: '#666' }}>📱 {token.patients?.mobile_number}</div>
                    <div style={{ fontSize: 13, color: '#333', marginTop: 4, fontWeight: 600 }}>
                      💬 {token.patients?.chief_complaint}
                    </div>
                    <div style={{ fontSize: 12, color: '#D32F2F', fontFamily: 'monospace', marginTop: 4 }}>
                      {token.token_code}
                    </div>
                  </div>
                  <span style={{ background: '#D32F2F', color: 'white',
                    fontSize: 12, padding: '4px 12px', borderRadius: 20, fontWeight: 700 }}>
                    🚨 EMERGENCY
                  </span>
                </div>
                <div style={{ background: '#FFF8F8', borderRadius: 10, padding: 12, marginBottom: 12 }}>
                  <div style={{ fontSize: 13, fontWeight: 600, color: '#D32F2F', marginBottom: 8 }}>
                    Select Bed:
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {emergAvailableBeds.map(bed => (
                      <button key={bed.id}
                        onClick={() => setSelectedBed(selectedBed === bed.id ? '' : bed.id)}
                        style={{ padding: '8px 14px',
                          background: selectedBed === bed.id ? '#D32F2F' : '#FFEBEE',
                          color: selectedBed === bed.id ? 'white' : '#D32F2F',
                          border: '2px solid #D32F2F', borderRadius: 10,
                          fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>
                        🛏 {bed.bed_number} ({bed.ward})
                      </button>
                    ))}
                  </div>
                </div>
                <button onClick={() => handleEmergencyAdmit(token, selectedBed)}
                  disabled={!selectedBed}
                  style={{ width: '100%', padding: '14px',
                    background: selectedBed ? 'linear-gradient(135deg, #D32F2F, #B71C1C)' : '#ccc',
                    color: 'white', border: 'none', borderRadius: 12,
                    fontSize: 15, fontWeight: 700, cursor: 'pointer' }}>
                  {selectedBed ? `🚨 Admit to ${beds.find(b => b.id === selectedBed)?.bed_number}` : 'Select a bed'}
                </button>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'admissions' && (
          <div>
            <div style={{ background: '#FFF8E1', borderRadius: 12, padding: 12,
              marginBottom: 16, fontSize: 13, color: '#F57C00', border: '1px solid #FFE082' }}>
              🏥 Doctor requested admissions — select a ward bed and confirm
            </div>
            {admissionRequests.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 60, background: 'white', borderRadius: 16 }}>
                <div style={{ fontSize: 40, marginBottom: 8 }}>✅</div>
                <div style={{ color: '#999' }}>No pending admissions</div>
              </div>
            ) : admissionRequests.map((notif: any) => {
              const token = notif.tokens
              const patient = token?.patients
              return (
                <div key={notif.id} style={{ background: 'white', borderRadius: 16,
                  padding: 16, marginBottom: 16,
                  boxShadow: '0 4px 15px rgba(0,0,0,0.08)', border: '2px solid #FFE082' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between',
                    alignItems: 'flex-start', marginBottom: 12 }}>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 17, color: '#1C1C1E', marginBottom: 4 }}>
                        🏥 {patient?.full_name || 'Unknown'}
                      </div>
                      <div style={{ fontSize: 13, color: '#666' }}>📱 {patient?.mobile_number}</div>
                      <div style={{ fontSize: 12, color: '#1A73E8', fontFamily: 'monospace', marginTop: 4 }}>
                        {token?.token_code}
                      </div>
                      <div style={{ fontSize: 13, color: '#D32F2F', marginTop: 4, fontWeight: 600 }}>
                        {notif.message}
                      </div>
                    </div>
                    <span style={{ background: '#FFF3E0', color: '#F57C00',
                      fontSize: 11, padding: '4px 10px', borderRadius: 20, fontWeight: 700 }}>
                      PENDING
                    </span>
                  </div>
                  {WARDS.filter(w => availableBedsList.filter(b => b.ward === w).length > 0).map(ward => (
                    <div key={ward} style={{ marginBottom: 10 }}>
                      <div style={{ fontSize: 12, fontWeight: 700,
                        color: WARD_COLORS[ward].text, marginBottom: 6 }}>
                        {WARD_COLORS[ward].icon} {ward} Ward
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                        {availableBedsList.filter(b => b.ward === ward).map(bed => (
                          <button key={bed.id}
                            onClick={() => setSelectedBed(selectedBed === bed.id ? '' : bed.id)}
                            style={{ padding: '7px 12px',
                              background: selectedBed === bed.id ? WARD_COLORS[ward].border : WARD_COLORS[ward].bg,
                              color: selectedBed === bed.id ? 'white' : WARD_COLORS[ward].text,
                              border: `2px solid ${WARD_COLORS[ward].border}`,
                              borderRadius: 10, fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>
                            🛏 {bed.bed_number}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                  {availableBedsList.length === 0 && (
                    <div style={{ color: '#D32F2F', fontSize: 13, fontWeight: 600, marginBottom: 12 }}>
                      ❌ No beds available!
                    </div>
                  )}
                  <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                    <button onClick={() => {
                      if (!selectedBed) { alert('Select a bed!'); return }
                      handleAssignBed(selectedBed, token?.id, notif.id)
                    }} disabled={!selectedBed}
                      style={{ flex: 2, padding: '14px',
                        background: selectedBed ? 'linear-gradient(135deg, #2E7D32, #1B5E20)' : '#ccc',
                        color: 'white', border: 'none', borderRadius: 12,
                        fontSize: 14, fontWeight: 700, cursor: 'pointer' }}>
                      {selectedBed ?
                        `✅ Admit to ${beds.find(b => b.id === selectedBed)?.bed_number} — ${beds.find(b => b.id === selectedBed)?.ward} Ward` :
                        'Select a bed above'}
                    </button>
                    <button onClick={async () => {
                      await supabase.from('notifications').update({ is_read: true }).eq('id', notif.id)
                      loadAdmissionRequests()
                    }}
                      style={{ flex: 1, padding: '14px', background: 'white',
                        color: '#D32F2F', border: '2px solid #D32F2F',
                        borderRadius: 12, fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>
                      ✕ Decline
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {activeTab === 'arrivals' && (
          <div>
            {arrivals.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 60, background: 'white', borderRadius: 16 }}>
                <div style={{ fontSize: 40, marginBottom: 8 }}>✅</div>
                <div style={{ color: '#999' }}>All arrivals confirmed</div>
              </div>
            ) : arrivals.map((token: any) => (
              <div key={token.id} style={{ background: 'white', borderRadius: 14,
                padding: 16, marginBottom: 12, boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 16 }}>{token.patients?.full_name}</div>
                    <div style={{ fontSize: 13, color: '#888', marginTop: 2 }}>📱 {token.patients?.mobile_number}</div>
                    <div style={{ fontSize: 12, color: '#1A73E8', fontFamily: 'monospace', marginTop: 4 }}>
                      {token.token_code}
                    </div>
                  </div>
                  <button onClick={() => handleConfirmArrival(token.id)}
                    style={{ padding: '12px 16px',
                      background: 'linear-gradient(135deg, #2E7D32, #1B5E20)',
                      color: 'white', border: 'none', borderRadius: 12,
                      fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>
                    ✅ Confirm
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'queue' && (
          <div>
            {queue.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 60, background: 'white', borderRadius: 16 }}>
                <div style={{ fontSize: 40, marginBottom: 8 }}>🎉</div>
                <div style={{ color: '#999' }}>No patients in queue</div>
              </div>
            ) : queue.map((token: any, i) => (
              <div key={token.id} style={{ background: 'white', borderRadius: 14,
                padding: 14, marginBottom: 8, boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
                borderLeft: `4px solid ${token.type === 'emergency' ? '#D32F2F' :
                  token.type === 'scheduled' ? '#1A73E8' : '#2E7D32'}` }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                      <span style={{ fontWeight: 700, color: '#1A73E8' }}>#{i+1}</span>
                      <span style={{ fontWeight: 600, fontSize: 15 }}>{token.patients?.full_name}</span>
                      <span style={{ background: token.type === 'emergency' ? '#D32F2F' :
                        token.type === 'scheduled' ? '#1A73E8' : '#2E7D32',
                        color: 'white', fontSize: 10, padding: '2px 6px', borderRadius: 4, fontWeight: 600 }}>
                        {token.type?.toUpperCase()}
                      </span>
                      {token.status === 'admitted' && (
                        <span style={{ background: '#E8F5E9', color: '#2E7D32',
                          fontSize: 10, padding: '2px 6px', borderRadius: 4, fontWeight: 600 }}>
                          🛏 ADMITTED
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 12, color: '#888' }}>
                      👨‍⚕️ {token.doctors?.full_name} • 🏥 {token.departments?.name}
                    </div>
                  </div>
                  <div style={{ fontSize: 12, fontWeight: 600,
                    color: token.physical_arrival_confirmed ? '#2E7D32' : '#F57C00' }}>
                    {token.physical_arrival_confirmed ? '✅ Arrived' : '⏳ Waiting'}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'alerts' && (
          <div>
            {activeAlerts.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 60, background: 'white', borderRadius: 16 }}>
                <div style={{ fontSize: 40, marginBottom: 8 }}>🔔</div>
                <div style={{ color: '#999' }}>No active alerts</div>
              </div>
            ) : activeAlerts.map(alert => (
              <div key={alert.id} style={{ background: 'white', borderRadius: 14,
                padding: 16, marginBottom: 12, boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
                borderLeft: `4px solid ${alert.type === 'danger' ? '#D32F2F' :
                  alert.type === 'warning' ? '#F57C00' : '#1A73E8'}` }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 4,
                      color: alert.type === 'danger' ? '#D32F2F' :
                        alert.type === 'warning' ? '#F57C00' : '#1A73E8' }}>
                      {alert.type === 'danger' ? '🚨' : alert.type === 'warning' ? '⚠️' : 'ℹ️'} {alert.message}
                    </div>
                    <div style={{ fontSize: 12, color: '#999' }}>
                      {new Date(alert.timestamp).toLocaleTimeString()}
                    </div>
                  </div>
                  <button onClick={() => dismissAlert(alert.id)}
                    style={{ padding: '8px 14px', background: '#f5f5f5', border: 'none',
                      borderRadius: 8, cursor: 'pointer', fontSize: 13, color: '#666' }}>
                    Dismiss
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}