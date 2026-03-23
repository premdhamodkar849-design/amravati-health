const API_URL = import.meta.env.VITE_API_URL

export async function updateDoctorStatus(
  doctorId: string,
  status: string,
  breakResumeTime?: string
) {
  const res = await fetch(`${API_URL}/doctor/status/${doctorId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status, break_resume_time: breakResumeTime })
  })
  return res.json()
}

export async function getDoctorStatus(doctorId: string) {
  const res = await fetch(`${API_URL}/doctor/status/${doctorId}`)
  return res.json()
}