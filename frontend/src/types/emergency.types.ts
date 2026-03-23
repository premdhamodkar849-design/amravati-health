export interface EmergencyRequest {
  full_name: string
  mobile_number: string
  chief_complaint: string
  hospital_id: string
  latitude?: number
  longitude?: number
}

export interface EmergencyResponse {
  token_id: string
  token_code: string
  hospital_id: string
  hospital_name: string
  department_id: string
  department_name: string
  doctor_id: string
  doctor_name: string
  queue_position: number
  message: string
}