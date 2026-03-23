from pydantic import BaseModel
from typing import Optional
from datetime import datetime

class HospitalCreate(BaseModel):
    name: str
    area: str
    city: str = "Amravati"
    latitude: float
    longitude: float
    total_beds: int
    emergency_capable: bool = False
    contact_number: Optional[str] = None
    authorized_person_name: str
    authorized_person_designation: str

class HospitalResponse(BaseModel):
    id: str
    name: str
    area: str
    city: str
    latitude: float
    longitude: float
    total_beds: int
    available_beds: int
    emergency_capable: bool
    contact_number: Optional[str]
    rating: Optional[float]
    status: str
    created_at: datetime

class HospitalUpdate(BaseModel):
    status: Optional[str] = None
    available_beds: Optional[int] = None
    total_beds: Optional[int] = None
    rating: Optional[float] = None