export const SYMPTOM_KEYWORDS: Record<string, string> = {
  'chest pain': 'Cardiology',
  'fracture': 'Orthopedics',
  'fever child': 'Pediatrics',
  'toothache': 'Dentistry',
  'breathlessness': 'Emergency',
  'pregnancy pain': 'Gynecology',
  'headache': 'General',
  'back pain': 'Orthopedics',
  'rash': 'General',
  'seizure': 'Neurology',
  'vomiting blood': 'Emergency',
  'joint pain': 'Orthopedics',
  'numbness': 'Neurology',
  'high bp': 'Cardiology',
  'broken bone': 'Orthopedics',
  'unconscious': 'Emergency',
  'stomach pain': 'General',
  'delivery pain': 'Gynecology',
  'heart attack': 'Cardiology',
  'stroke': 'Neurology'
}

export function mapSymptomToDepartment(complaint: string): string {
  const lower = complaint.toLowerCase()
  for (const [keyword, department] of Object.entries(SYMPTOM_KEYWORDS)) {
    if (lower.includes(keyword)) {
      return department
    }
  }
  return 'General'
}

export function isEmergencySymptom(complaint: string): boolean {
  const emergencyKeywords = [
    'chest pain', 'breathlessness', 'unconscious',
    'vomiting blood', 'seizure', 'fracture',
    'broken bone', 'heart attack', 'stroke',
    'pregnancy pain', 'delivery pain'
  ]
  const lower = complaint.toLowerCase()
  return emergencyKeywords.some(k => lower.includes(k))
}