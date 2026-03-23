export interface Hospital {
  id: string
  name: string
  area: string
  city: string
  latitude: number
  longitude: number
  total_beds: number
  available_beds: number
  emergency_capable: boolean
  contact_number: string | null
  rating: number | null
  status: string
  created_at: string
  distance_km?: number
  recommendation_score?: number
  recommended?: boolean
}

export interface Department {
  id: string
  hospital_id: string
  name: string
  avg_consultation_minutes: number
  is_active: boolean
  doctors?: Doctor[]
}

export interface Doctor {
  id: string
  hospital_id: string
  department_id: string
  full_name: string
  specialization: string | null
  shift_start: string
  shift_end: string
  status: 'available' | 'in_consultation' | 'on_break' | 'off_shift'
  current_patient_token_id: string | null
  break_resume_time: string | null
}