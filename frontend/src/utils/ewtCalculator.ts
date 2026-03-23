export function calculateEWT(
  patientsAhead: number,
  avgConsultationMinutes: number,
  currentPatientMinutesIn: number = 0
): number {
  const currentCorrection = Math.max(
    0,
    avgConsultationMinutes - currentPatientMinutesIn
  )
  const ewt =
    patientsAhead * avgConsultationMinutes +
    patientsAhead * 2 +
    currentCorrection
  return Math.ceil(ewt / 5) * 5
}

export function formatEWT(minutes: number): string {
  if (minutes === 0) return 'Ready now'
  if (minutes < 60) return `~${minutes} min wait`
  const hours = Math.floor(minutes / 60)
  const mins = minutes % 60
  return `~${hours}h ${mins}m wait`
}