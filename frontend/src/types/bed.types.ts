export interface Bed {
  id: string
  hospital_id: string
  department_id: string | null
  bed_number: string
  status: 'available' | 'occupied' | 'reserved' | 'maintenance'
  occupied_by_token_id: string | null
  assigned_by_staff_id: string | null
  assigned_at: string | null
  released_at: string | null
}