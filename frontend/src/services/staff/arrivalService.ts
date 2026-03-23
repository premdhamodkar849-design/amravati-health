const API_URL = import.meta.env.VITE_API_URL

export async function confirmPatientArrival(tokenId: string, staffId: string) {
  const res = await fetch(
    `${API_URL}/staff/arrival/confirm/${tokenId}?staff_id=${staffId}`,
    { method: 'POST' }
  )
  return res.json()
}

export async function getPendingArrivals(hospitalId: string) {
  const res = await fetch(`${API_URL}/staff/arrivals/${hospitalId}`)
  const data = await res.json()
  return data.arrivals || []
}