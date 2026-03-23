const API_URL = import.meta.env.VITE_API_URL

export async function registerPatient(data: {
  full_name: string
  mobile_number: string
  chief_complaint: string
  symptom_category?: string
  visit_type: string
}) {
  const res = await fetch(`${API_URL}/patient/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  })
  return res.json()
}

export async function createToken(data: {
  patient_id: string
  doctor_id: string
  hospital_id: string
  department_id: string
  type: string
  scheduled_time?: string
}) {
  const res = await fetch(`${API_URL}/patient/token/create`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  })
  return res.json()
}

export async function cancelToken(tokenId: string) {
  const res = await fetch(`${API_URL}/patient/token/${tokenId}/cancel`, {
    method: 'POST'
  })
  return res.json()
}

export async function confirmArrival(tokenId: string) {
  const res = await fetch(`${API_URL}/patient/token/${tokenId}/arrive`, {
    method: 'POST'
  })
  return res.json()
}