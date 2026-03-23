from fastapi import APIRouter, HTTPException, Depends
from ..services.queue_service import (
    get_priority_queue, call_next_patient,
    complete_consultation, mark_no_show
)
from ..services.wait_time_service import calculate_ewt
from ..models.consultation_model import ConsultationCreate
from ..models.doctor_model import DoctorStatusUpdate
from ..core.supabase_client import get_supabase_admin
from datetime import datetime

router = APIRouter(prefix="/doctor", tags=["doctor"])
supabase = get_supabase_admin()

@router.get("/queue/{doctor_id}")
async def get_queue(doctor_id: str):
    queue = get_priority_queue(doctor_id)
    ewt = calculate_ewt(doctor_id)
    return {"queue": queue, "ewt_minutes": ewt}

@router.post("/queue/{doctor_id}/call-next")
async def call_next(doctor_id: str):
    doctor = supabase.table("doctors")\
        .select("*")\
        .eq("id", doctor_id)\
        .single()\
        .execute()
    if not doctor.data:
        raise HTTPException(status_code=404, detail="Doctor not found")
    if doctor.data["status"] == "in_consultation":
        raise HTTPException(
            status_code=400,
            detail="Complete current consultation first"
        )
    result = call_next_patient(doctor_id)
    if not result:
        return {"message": "No patients in queue"}
    return {"token": result}

@router.post("/queue/complete/{token_id}")
async def complete(token_id: str, doctor_id: str):
    complete_consultation(token_id, doctor_id)
    return {"success": True}

@router.post("/queue/no-show/{token_id}")
async def no_show(token_id: str, doctor_id: str):
    result = mark_no_show(token_id, doctor_id)
    return result

@router.post("/consultation/save")
async def save_consultation(data: ConsultationCreate):
    existing = supabase.table("consultations")\
        .select("id")\
        .eq("token_id", data.token_id)\
        .execute()

    prescription_data = []
    if data.prescription:
        prescription_data = [p.dict() for p in data.prescription]

    if existing.data:
        result = supabase.table("consultations")\
            .update({
                "diagnosis_code": data.diagnosis_code,
                "diagnosis_label": data.diagnosis_label,
                "notes": data.notes,
                "prescription": prescription_data,
                "follow_up_date": str(data.follow_up_date) if data.follow_up_date else None,
                "referred_to_department_id": data.referred_to_department_id,
                "ended_at": datetime.utcnow().isoformat()
            })\
            .eq("token_id", data.token_id)\
            .execute()
    else:
        result = supabase.table("consultations").insert({
            "token_id": data.token_id,
            "doctor_id": data.doctor_id,
            "diagnosis_code": data.diagnosis_code,
            "diagnosis_label": data.diagnosis_label,
            "notes": data.notes,
            "prescription": prescription_data,
            "follow_up_date": str(data.follow_up_date) if data.follow_up_date else None,
            "referred_to_department_id": data.referred_to_department_id
        }).execute()

    return {"consultation": result.data[0] if result.data else {}}

@router.patch("/status/{doctor_id}")
async def update_status(doctor_id: str, data: DoctorStatusUpdate):
    update_data = {"status": data.status}
    if data.break_resume_time:
        update_data["break_resume_time"] = data.break_resume_time.isoformat()
    if data.status == "available":
        update_data["break_resume_time"] = None

    supabase.table("doctors")\
        .update(update_data)\
        .eq("id", doctor_id)\
        .execute()
    return {"success": True}

@router.get("/status/{doctor_id}")
async def get_doctor_status(doctor_id: str):
    result = supabase.table("doctors")\
        .select("*")\
        .eq("id", doctor_id)\
        .single()\
        .execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Doctor not found")
    return result.data

@router.get("/consultations/{doctor_id}/today")
async def get_today_consultations(doctor_id: str):
    today = datetime.utcnow().date().isoformat()
    result = supabase.table("consultations")\
        .select("*, tokens(*, patients(*))")\
        .eq("doctor_id", doctor_id)\
        .gte("started_at", today)\
        .execute()
    return {"consultations": result.data}

@router.get("/notifications/{doctor_id}")
async def get_doctor_notifications(doctor_id: str):
    doctor = supabase.table("doctors")\
        .select("id")\
        .eq("id", doctor_id)\
        .single()\
        .execute()
    if not doctor.data:
        raise HTTPException(status_code=404, detail="Doctor not found")
    result = supabase.table("notifications")\
        .select("*")\
        .eq("is_read", False)\
        .order("created_at", desc=True)\
        .limit(10)\
        .execute()
    return {"notifications": result.data}