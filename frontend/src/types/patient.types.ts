export interface Patient {
  id: string
  full_name: string
  mobile_number: string
  chief_complaint: string | null
  symptom_category: string | null
  visit_type: 'walkin' | 'scheduled' | 'emergency'
  created_at: string
}

export interface Token {
  id: string
  patient_id: string
  doctor_id: string
  hospital_id: string
  department_id: string
  token_code: string
  type: 'walkin' | 'scheduled' | 'emergency'
  status: 'waiting' | 'called' | 'in_consultation' | 'consulted' |
          'admitted' | 'no_show' | 'cancelled' | 'expired' | 'late_cancel'
  queue_position: number | null
  scheduled_time: string | null
  physical_arrival_confirmed: boolean
  no_show_count: number
  patient_state: 'queued' | 'admitted' | 'both'
  created_at: string
  expires_at: string
  called_at: string | null
  completed_at: string | null
  patients?: Patient
  doctors?: any
  hospitals?: any
  departments?: any
}

export interface Symptom {
  id: string
  symptom_keyword: string
  department_name: string
  is_emergency_flag: boolean
}