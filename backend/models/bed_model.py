from pydantic import BaseModel
from typing import Optional
from datetime import datetime

class BedCreate(BaseModel):
    hospital_id: str
    department_id: Optional[str] = None
    bed_number: str

class BedUpdate(BaseModel):
    status: str
    occupied_by_token_id: Optional[str] = None
    assigned_by_staff_id: Optional[str] = None

class BedResponse(BaseModel):
    id: str
    hospital_id: str
    department_id: Optional[str]
    bed_number: str
    status: str
    occupied_by_token_id: Optional[str]
    assigned_by_staff_id: Optional[str]
    assigned_at: Optional[datetime]
    released_at: Optional[datetime]