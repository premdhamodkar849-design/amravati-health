const API_URL = import.meta.env.VITE_API_URL

export async function getEmergencyHospitals(lat?: number, lon?: number) {
  const params = new URLSearchParams()
  if (lat) params.append('lat', lat.toString())
  if (lon) params.append('lon', lon.toString())
  const res = await fetch(`${API_URL}/emergency/hospitals?${params}`)
  return res.json()
}

export async function triggerEmergency(data: {
  full_name: string
  mobile_number: string
  chief_complaint: string
  hospital_id: string
  latitude?: number
  longitude?: number
}) {
  const res = await fetch(`${API_URL}/emergency/trigger`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  })
  if (!res.ok) {
    const err = await res.json()
    throw new Error(err.detail?.message || err.detail || 'Emergency request failed')
  }
  return res.json()
}

export async function acceptEmergency(tokenId: string, doctorId: string) {
  const res = await fetch(
    `${API_URL}/emergency/accept/${tokenId}?doctor_id=${doctorId}`,
    { method: 'POST' }
  )
  return res.json()
}