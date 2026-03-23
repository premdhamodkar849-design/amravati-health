import { useState, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { getHospitalDepartments } from '../../services/patient/discoveryService'
import { mapSymptomToDepartment } from '../../utils/symptomMapper'

export default function DepartmentSelect() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [departments, setDepartments] = useState<any[]>([])
  const [selectedDept, setSelectedDept] = useState<any>(null)
  const [selectedDoctor, setSelectedDoctor] = useState<any>(null)
  const [symptom, setSymptom] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (id) {
      getHospitalDepartments(id).then(data => {
        setDepartments(data)
        setLoading(false)
      })
    }
  }, [id])

  useEffect(() => {
    if (symptom.length > 2) {
      const mapped = mapSymptomToDepartment(symptom)
      const found = departments.find(d => d.name === mapped)
      if (found) setSelectedDept(found)
    }
  }, [symptom, departments])

  const handleProceed = (type: 'walkin' | 'scheduled') => {
    if (!selectedDept || !selectedDoctor) return
    navigate('/register', {
      state: {
        hospital_id: id,
        department_id: selectedDept.id,
        department_name: selectedDept.name,
        doctor_id: selectedDoctor.id,
        doctor_name: selectedDoctor.full_name,
        visit_type: type,
        symptom
      }
    })
  }

  if (loading) return (
    <div style={{ padding: 40, textAlign: 'center' }}>Loading...</div>
  )

  return (
    <div style={{ minHeight: '100vh', background: '#F8FAFC' }}>
      <div style={{ background: '#1A73E8', padding: '16px', color: 'white' }}>
        <button onClick={() => navigate(-1)}
          style={{ background: 'none', border: 'none',
            color: 'white', fontSize: 20, cursor: 'pointer' }}>
          ← Back
        </button>
        <h1 style={{ margin: '8px 0 0', fontSize: 20, fontWeight: 600 }}>
          Select Department
        </h1>
      </div>

      <div style={{ padding: 16 }}>
        {/* Symptom Search */}
        <div style={{ background: 'white', borderRadius: 12, padding: 16,
          marginBottom: 16, boxShadow: '0 2px 8px rgba(0,0,0,0.08)' }}>
          <label style={{ fontSize: 14, color: '#666', display: 'block',
            marginBottom: 8 }}>
            Describe your symptoms (optional)
          </label>
          <input
            value={symptom}
            onChange={e => setSymptom(e.target.value)}
            placeholder="e.g. chest pain, headache, fracture..."
            style={{ width: '100%', padding: '12px', borderRadius: 8,
              border: '1px solid #ddd', fontSize: 15, boxSizing: 'border-box' }}
          />
          {symptom.length > 2 && (
            <p style={{ margin: '8px 0 0', color: '#1A73E8', fontSize: 13 }}>
              💡 Suggested: {mapSymptomToDepartment(symptom)}
            </p>
          )}
        </div>

        {/* Departments */}
        <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>Choose Department</h3>
        {departments.map(dept => (
          <div key={dept.id}>
            <div
              onClick={() => {
                setSelectedDept(dept)
                setSelectedDoctor(null)
              }}
              style={{
                background: 'white', borderRadius: 12, padding: 16,
                marginBottom: 8, cursor: 'pointer',
                border: selectedDept?.id === dept.id ?
                  '2px solid #1A73E8' : '2px solid transparent',
                boxShadow: '0 2px 8px rgba(0,0,0,0.08)'
              }}>
              <div style={{ fontWeight: 600, fontSize: 16 }}>{dept.name}</div>
              <div style={{ color: '#666', fontSize: 13, marginTop: 4 }}>
                ~{dept.avg_consultation_minutes} min per consultation
              </div>
            </div>

            {/* Doctors under selected dept */}
            {selectedDept?.id === dept.id && dept.doctors && (
              <div style={{ paddingLeft: 16, marginBottom: 8 }}>
                {dept.doctors.map((doc: any) => (
                  <div
                    key={doc.id}
                    onClick={() => setSelectedDoctor(doc)}
                    style={{
                      background: selectedDoctor?.id === doc.id ?
                        '#E3F2FD' : 'white',
                      borderRadius: 8, padding: 12, marginBottom: 8,
                      cursor: 'pointer',
                      border: selectedDoctor?.id === doc.id ?
                        '2px solid #1A73E8' : '1px solid #eee'
                    }}>
                    <div style={{ fontWeight: 600 }}>{doc.full_name}</div>
                    <div style={{ fontSize: 13, color: '#666' }}>
                      {doc.specialization} •
                      <span style={{
                        color: doc.status === 'available' ?
                          '#2E7D32' : '#F57C00',
                        fontWeight: 600, marginLeft: 4
                      }}>
                        {doc.status === 'available' ? '● Available' :
                          doc.status === 'in_consultation' ?
                          '● In Consultation' : '● ' + doc.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}

        {/* Action Buttons */}
        {selectedDoctor && (
          <div style={{ marginTop: 16, display: 'flex', gap: 12 }}>
            <button
              onClick={() => handleProceed('walkin')}
              style={{ flex: 1, padding: '16px', background: '#1A73E8',
                color: 'white', border: 'none', borderRadius: 12,
                fontSize: 15, fontWeight: 600, cursor: 'pointer' }}>
              Walk-in Now
            </button>
            <button
              onClick={() => handleProceed('scheduled')}
              style={{ flex: 1, padding: '16px', background: 'white',
                color: '#1A73E8', border: '2px solid #1A73E8',
                borderRadius: 12, fontSize: 15, fontWeight: 600,
                cursor: 'pointer' }}>
              Book Slot
            </button>
          </div>
        )}
      </div>
    </div>
  )
}