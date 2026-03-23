from fastapi import APIRouter, HTTPException
from ..models.patient_model import PatientCreate, TokenCreate
from ..services.token_service import (
    create_token, check_duplicate_token, cancel_token
)
from ..services.scoring_service import get_nearby_hospitals
from ..services.wait_time_service import (
    calculate_ewt, get_queue_position_message
)
from ..core.supabase_client import get_supabase_admin

router = APIRouter(prefix="/patient", tags=["patient"])
supabase = get_supabase_admin()

@router.get("/hospitals/nearby")
async def get_nearby(
    lat: float,
    lon: float,
    department: str = None
):
    hospitals = get_nearby_hospitals(lat, lon, department)
    return {"hospitals": hospitals}

@router.get("/hospitals/{hospital_id}")
async def get_hospital(hospital_id: str):
    result = supabase.table("hospitals")\
        .select("*")\
        .eq("id", hospital_id)\
        .single()\
        .execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Hospital not found")
    return result.data

@router.get("/hospitals/{hospital_id}/departments")
async def get_departments(hospital_id: str):
    result = supabase.table("departments")\
        .select("*, doctors(*)")\
        .eq("hospital_id", hospital_id)\
        .eq("is_active", True)\
        .execute()
    return {"departments": result.data}

@router.get("/doctors/{doctor_id}/ewt")
async def get_ewt(doctor_id: str):
    ewt = calculate_ewt(doctor_id)
    return {"ewt_minutes": ewt}

@router.post("/register")
async def register_patient(data: PatientCreate):
    duplicate = check_duplicate_token(
        data.mobile_number,
        data.doctor_id if hasattr(data, 'doctor_id') else "",
        data.doctor_id if hasattr(data, 'doctor_id') else ""
    )
    if duplicate:
        return {"existing_token": duplicate, "is_duplicate": True}

    result = supabase.table("patients").insert({
        "full_name": data.full_name,
        "mobile_number": data.mobile_number,
        "chief_complaint": data.chief_complaint,
        "symptom_category": data.symptom_category,
        "visit_type": data.visit_type
    }).execute()

    return {"patient": result.data[0], "is_duplicate": False}

@router.post("/token/create")
async def create_patient_token(data: TokenCreate):
    duplicate = check_duplicate_token(
        "", data.hospital_id, data.doctor_id
    )
    token = create_token(
        patient_id=data.patient_id,
        doctor_id=data.doctor_id,
        hospital_id=data.hospital_id,
        department_id=data.department_id,
        token_type=data.type,
        scheduled_time=data.scheduled_time
    )
    return {"token": token}

@router.get("/token/{token_id}")
async def get_token(token_id: str):
    result = supabase.table("tokens")\
        .select("*, patients(*), doctors(*), hospitals(*), departments(*)")\
        .eq("id", token_id)\
        .single()\
        .execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Token not found")
    token = result.data
    ewt = calculate_ewt(token["doctor_id"])
    message = get_queue_position_message(
        token.get("queue_position", 0),
        token.get("hospitals", {}).get("name", ""),
        token.get("departments", {}).get("name", ""),
        ewt
    )
    return {"token": token, "ewt_minutes": ewt, "message": message}

@router.post("/token/{token_id}/arrive")
async def confirm_arrival(token_id: str):
    result = supabase.table("tokens")\
        .update({"physical_arrival_confirmed": True})\
        .eq("id", token_id)\
        .execute()
    supabase.table("queue_events").insert({
        "token_id": token_id,
        "event_type": "arrival_confirmed",
        "triggered_by_role": "patient",
        "metadata": {}
    }).execute()
    return {"success": True}

@router.post("/token/{token_id}/cancel")
async def cancel_patient_token(token_id: str):
    result = cancel_token(token_id)
    if not result:
        raise HTTPException(status_code=404, detail="Token not found")
    return result

@router.get("/symptoms/search")
async def search_symptoms(q: str):
    result = supabase.table("symptom_department_map")\
        .select("*")\
        .ilike("symptom_keyword", f"%{q}%")\
        .execute()
    return {"symptoms": result.data}

@router.get("/slots/{doctor_id}")
async def get_doctor_slots(doctor_id: str, date: str = None):
    query = supabase.table("slots")\
        .select("*")\
        .eq("doctor_id", doctor_id)\
        .eq("is_booked", False)
    if date:
        query = query.eq("date", date)
    result = query.execute()
    return {"slots": result.data}