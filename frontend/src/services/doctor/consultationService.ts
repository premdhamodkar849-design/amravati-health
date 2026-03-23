const API_URL = import.meta.env.VITE_API_URL

export async function saveConsultation(data: {
  token_id: string
  doctor_id: string
  diagnosis_code?: string
  diagnosis_label?: string
  notes?: string
  prescription?: Array<{
    medicine: string
    dosage: string
    frequency: string
    duration_days: number
  }>
  follow_up_date?: string
  referred_to_department_id?: string
}) {
  const res = await fetch(`${API_URL}/doctor/consultation/save`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  })
  return res.json()
}

export async function getTodayConsultations(doctorId: string) {
  const res = await fetch(`${API_URL}/doctor/consultations/${doctorId}/today`)
  return res.json()
}