const API_URL = import.meta.env.VITE_API_URL

export async function getNearbyHospitals(
  lat: number,
  lon: number,
  department?: string
) {
  const params = new URLSearchParams({
    lat: lat.toString(),
    lon: lon.toString(),
    ...(department && { department })
  })
  const res = await fetch(`${API_URL}/patient/hospitals/nearby?${params}`)
  const data = await res.json()
  return data.hospitals || []
}

export async function getHospitalDetail(hospitalId: string) {
  const res = await fetch(`${API_URL}/patient/hospitals/${hospitalId}`)
  return res.json()
}

export async function getHospitalDepartments(hospitalId: string) {
  const res = await fetch(`${API_URL}/patient/hospitals/${hospitalId}/departments`)
  const data = await res.json()
  return data.departments || []
}

export async function getDoctorSlots(doctorId: string, date?: string) {
  const params = date ? `?date=${date}` : ''
  const res = await fetch(`${API_URL}/patient/slots/${doctorId}${params}`)
  const data = await res.json()
  return data.slots || []
}

export async function searchSymptoms(query: string) {
  const res = await fetch(`${API_URL}/patient/symptoms/search?q=${query}`)
  const data = await res.json()
  return data.symptoms || []
}

export async function getDoctorEWT(doctorId: string) {
  const res = await fetch(`${API_URL}/patient/doctors/${doctorId}/ewt`)
  return res.json()
}