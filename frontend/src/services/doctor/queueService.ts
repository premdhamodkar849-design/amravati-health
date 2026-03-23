const API_URL = import.meta.env.VITE_API_URL

export async function getDoctorQueue(doctorId: string) {
  const res = await fetch(`${API_URL}/doctor/queue/${doctorId}`)
  return res.json()
}

export async function callNextPatient(doctorId: string) {
  const res = await fetch(`${API_URL}/doctor/queue/${doctorId}/call-next`, {
    method: 'POST'
  })
  return res.json()
}

export async function completeConsultation(tokenId: string, doctorId: string) {
  const res = await fetch(
    `${API_URL}/doctor/queue/complete/${tokenId}?doctor_id=${doctorId}`,
    { method: 'POST' }
  )
  return res.json()
}

export async function markNoShow(tokenId: string, doctorId: string) {
  const res = await fetch(
    `${API_URL}/doctor/queue/no-show/${tokenId}?doctor_id=${doctorId}`,
    { method: 'POST' }
  )
  return res.json()
}