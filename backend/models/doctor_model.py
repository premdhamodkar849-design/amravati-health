from pydantic import BaseModel
from typing import Optional
from datetime import datetime

class DoctorResponse(BaseModel):
    id: str
    hospital_id: str
    department_id: str
    full_name: str
    specialization: Optional[str]
    shift_start: str
    shift_end: str
    status: str
    current_patient_token_id: Optional[str]
    break_resume_time: Optional[datetime]

class DoctorStatusUpdate(BaseModel):
    status: str
    break_resume_time: Optional[datetime] = None

class DoctorQueueResponse(BaseModel):
    doctor: DoctorResponse
    waiting_count: int
    ewt_minutes: int