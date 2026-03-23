from pydantic import BaseModel
from typing import Optional

class EmergencyRequest(BaseModel):
    full_name: str
    mobile_number: str
    chief_complaint: str
    hospital_id: str
    latitude: Optional[float] = None
    longitude: Optional[float] = None

class EmergencyResponse(BaseModel):
    token_id: str
    token_code: str
    hospital_id: str
    hospital_name: str
    department_id: str
    department_name: str
    doctor_id: str
    doctor_name: str
    queue_position: int
    message: str