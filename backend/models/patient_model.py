from pydantic import BaseModel
from typing import Optional
from datetime import datetime

class PatientCreate(BaseModel):
    full_name: str
    mobile_number: str
    chief_complaint: str
    symptom_category: Optional[str] = None
    visit_type: str = "walkin"

class PatientResponse(BaseModel):
    id: str
    full_name: str
    mobile_number: str
    chief_complaint: Optional[str]
    symptom_category: Optional[str]
    visit_type: str
    created_at: datetime

class TokenCreate(BaseModel):
    patient_id: str
    doctor_id: str
    hospital_id: str
    department_id: str
    type: str = "walkin"
    scheduled_time: Optional[datetime] = None

class TokenResponse(BaseModel):
    id: str
    token_code: str
    type: str
    status: str
    queue_position: Optional[int]
    scheduled_time: Optional[datetime]
    physical_arrival_confirmed: bool
    no_show_count: int
    created_at: datetime
    expires_at: datetime