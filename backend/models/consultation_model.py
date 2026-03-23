from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime, date

class PrescriptionItem(BaseModel):
    medicine: str
    dosage: str
    frequency: str
    duration_days: int

class ConsultationCreate(BaseModel):
    token_id: str
    doctor_id: str
    diagnosis_code: Optional[str] = None
    diagnosis_label: Optional[str] = None
    notes: Optional[str] = None
    prescription: Optional[List[PrescriptionItem]] = []
    follow_up_date: Optional[date] = None
    referred_to_department_id: Optional[str] = None

class ConsultationResponse(BaseModel):
    id: str
    token_id: str
    doctor_id: str
    started_at: datetime
    ended_at: Optional[datetime]
    diagnosis_code: Optional[str]
    diagnosis_label: Optional[str]
    notes: Optional[str]
    prescription: Optional[List[dict]]
    follow_up_date: Optional[date]
    referred_to_department_id: Optional[str]