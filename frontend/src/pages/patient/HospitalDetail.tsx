import { useState, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { getHospitalDetail } from '../../services/patient/discoveryService'

export default function HospitalDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [hospital, setHospital] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (id) {
      getHospitalDetail(id).then(data => {
        setHospital(data)
        setLoading(false)
      })
    }
  }, [id])

  if (loading) return (
    <div style={{ padding: 40, textAlign: 'center', color: '#666' }}>
      Loading...
    </div>
  )

  if (!hospital) return (
    <div style={{ padding: 40, textAlign: 'center', color: '#D32F2F' }}>
      Hospital not found
    </div>
  )

  return (
    <div style={{ minHeight: '100vh', background: '#F8FAFC' }}>
      {/* Header */}
      <div style={{ background: '#1A73E8', padding: '16px', color: 'white' }}>
        <button onClick={() => navigate(-1)}
          style={{ background: 'none', border: 'none', color: 'white',
            fontSize: 20, cursor: 'pointer', marginBottom: 8 }}>
          ← Back
        </button>
        <h1 style={{ margin: 0, fontSize: 20, fontWeight: 600 }}>
          {hospital.name}
        </h1>
        <p style={{ margin: '4px 0 0', opacity: 0.9, fontSize: 14 }}>
          📍 {hospital.area}, {hospital.city}
        </p>
      </div>

      <div style={{ padding: 16 }}>
        {/* Stats */}
        <div style={{
          display: 'grid', gridTemplateColumns: '1fr 1fr',
          gap: 12, marginBottom: 16
        }}>
          <div style={{ background: 'white', borderRadius: 12,
            padding: 16, textAlign: 'center',
            boxShadow: '0 2px 8px rgba(0,0,0,0.08)' }}>
            <div style={{ fontSize: 28, fontWeight: 700,
              color: hospital.available_beds > 4 ? '#2E7D32' :
                hospital.available_beds > 0 ? '#F57C00' : '#D32F2F' }}>
              {hospital.available_beds}
            </div>
            <div style={{ fontSize: 12, color: '#666' }}>Beds Available</div>
          </div>
          <div style={{ background: 'white', borderRadius: 12,
            padding: 16, textAlign: 'center',
            boxShadow: '0 2px 8px rgba(0,0,0,0.08)' }}>
            <div style={{ fontSize: 28, fontWeight: 700, color: '#1A73E8' }}>
              ⭐ {hospital.rating}
            </div>
            <div style={{ fontSize: 12, color: '#666' }}>Rating</div>
          </div>
        </div>

        {/* Emergency Badge */}
        {hospital.emergency_capable && (
          <div style={{ background: '#FFEBEE', border: '1px solid #D32F2F',
            borderRadius: 8, padding: 12, marginBottom: 16,
            display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 20 }}>🚨</span>
            <span style={{ color: '#D32F2F', fontWeight: 600 }}>
              Emergency services available 24/7
            </span>
          </div>
        )}

        {/* Contact */}
        <div style={{ background: 'white', borderRadius: 12, padding: 16,
          marginBottom: 16, boxShadow: '0 2px 8px rgba(0,0,0,0.08)' }}>
          <h3 style={{ margin: '0 0 8px', fontSize: 16 }}>Contact</h3>
          <p style={{ margin: 0, color: '#1A73E8', fontSize: 15 }}>
            📞 {hospital.contact_number || 'Not available'}
          </p>
        </div>

        {/* Departments */}
        {hospital.departments && hospital.departments.length > 0 && (
          <div style={{ background: 'white', borderRadius: 12, padding: 16,
            marginBottom: 16, boxShadow: '0 2px 8px rgba(0,0,0,0.08)' }}>
            <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>Departments</h3>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {hospital.departments.map((dept: any) => (
                <span key={dept.id} style={{
                  background: '#E3F2FD', color: '#1A73E8',
                  padding: '4px 12px', borderRadius: 20, fontSize: 13
                }}>
                  {dept.name}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Book Button */}
        <button
          onClick={() => navigate(`/hospital/${id}/department`)}
          style={{
            width: '100%', padding: '16px', background: '#1A73E8',
            color: 'white', border: 'none', borderRadius: 12,
            fontSize: 16, fontWeight: 600, cursor: 'pointer'
          }}>
          Book Appointment →
        </button>
      </div>
    </div>
  )
}