from fastapi import APIRouter, HTTPException
from ..services.bed_service import (
    get_hospital_beds, admit_patient_to_bed,
    release_bed, add_bed
)
from ..models.bed_model import BedCreate, BedUpdate
from ..core.supabase_client import get_supabase_admin
from datetime import datetime

router = APIRouter(prefix="/staff", tags=["staff"])
supabase = get_supabase_admin()

@router.get("/beds/{hospital_id}")
async def get_beds(hospital_id: str):
    beds = get_hospital_beds(hospital_id)
    hospital = supabase.table("hospitals")\
        .select("total_beds, available_beds")\
        .eq("id", hospital_id)\
        .single()\
        .execute()
    return {
        "beds": beds,
        "total": hospital.data.get("total_beds", 0) if hospital.data else 0,
        "available": hospital.data.get("available_beds", 0) if hospital.data else 0
    }

@router.post("/beds/admit")
async def admit_patient(
    bed_id: str,
    token_id: str,
    staff_id: str,
    hospital_id: str
):
    token = supabase.table("tokens")\
        .select("doctor_id")\
        .eq("id", token_id)\
        .single()\
        .execute()
    if not token.data or not token.data.get("doctor_id"):
        raise HTTPException(
            status_code=400,
            detail="A doctor must be assigned before admitting patient to bed"
        )
    result = admit_patient_to_bed(bed_id, token_id, staff_id, hospital_id)
    return result

@router.post("/beds/release/{bed_id}")
async def release_patient_bed(bed_id: str, staff_id: str):
    result = release_bed(bed_id, staff_id)
    return result

@router.post("/beds/add")
async def add_new_bed(data: BedCreate):
    result = add_bed(
        data.hospital_id,
        data.department_id,
        data.bed_number
    )
    return result

@router.post("/arrival/confirm/{token_id}")
async def confirm_patient_arrival(token_id: str, staff_id: str):
    result = supabase.table("tokens")\
        .update({"physical_arrival_confirmed": True})\
        .eq("id", token_id)\
        .execute()
    supabase.table("queue_events").insert({
        "token_id": token_id,
        "event_type": "arrival_confirmed",
        "triggered_by_role": "staff",
        "triggered_by_user_id": staff_id,
        "metadata": {"confirmed_at": datetime.utcnow().isoformat()}
    }).execute()
    token = supabase.table("tokens")\
        .select("doctor_id, token_code")\
        .eq("id", token_id)\
        .single()\
        .execute()
    if token.data and token.data.get("doctor_id"):
        supabase.table("notifications").insert({
            "patient_mobile": "",
            "token_id": token_id,
            "type": "queue_update",
            "message": f"Patient with token {token.data.get('token_code')} has arrived."
        }).execute()
    return {"success": True}

@router.get("/queue/{hospital_id}")
async def get_hospital_queue(hospital_id: str):
    departments = supabase.table("departments")\
        .select("*")\
        .eq("hospital_id", hospital_id)\
        .eq("is_active", True)\
        .execute()
    queue_data = []
    for dept in departments.data:
        doctors = supabase.table("doctors")\
            .select("*")\
            .eq("department_id", dept["id"])\
            .execute()
        dept_queue = []
        for doctor in doctors.data:
            tokens = supabase.table("tokens")\
                .select("*, patients(*)")\
                .eq("doctor_id", doctor["id"])\
                .in_("status", ["waiting", "called", "in_consultation"])\
                .order("queue_position")\
                .execute()
            dept_queue.append({
                "doctor": doctor,
                "tokens": tokens.data
            })
        queue_data.append({
            "department": dept,
            "doctors": dept_queue
        })
    return {"queue": queue_data}

@router.get("/alerts/{hospital_id}")
async def get_hospital_alerts(hospital_id: str):
    alerts = []
    hospital = supabase.table("hospitals")\
        .select("available_beds")\
        .eq("id", hospital_id)\
        .single()\
        .execute()
    if hospital.data and hospital.data["available_beds"] <= 3:
        alerts.append({
            "type": "warning",
            "message": f"Only {hospital.data['available_beds']} beds available"
        })
    doctors = supabase.table("doctors")\
        .select("*")\
        .eq("hospital_id", hospital_id)\
        .execute()
    for doctor in doctors.data:
        if doctor["status"] == "on_break":
            alerts.append({
                "type": "warning",
                "message": f"Dr. {doctor['full_name']} is on break"
            })
        if doctor["status"] == "off_shift":
            queue = supabase.table("tokens")\
                .select("id")\
                .eq("doctor_id", doctor["id"])\
                .eq("status", "waiting")\
                .execute()
            if queue.data:
                alerts.append({
                    "type": "danger",
                    "message": f"Dr. {doctor['full_name']} went off shift with {len(queue.data)} patients waiting"
                })
    departments = supabase.table("departments")\
        .select("id, name")\
        .eq("hospital_id", hospital_id)\
        .execute()
    for dept in departments.data:
        queue = supabase.table("tokens")\
            .select("id")\
            .eq("department_id", dept["id"])\
            .eq("status", "waiting")\
            .execute()
        if len(queue.data) >= 15:
            alerts.append({
                "type": "warning",
                "message": f"Queue overflow in {dept['name']} — {len(queue.data)} waiting"
            })
    return {"alerts": alerts}

@router.get("/arrivals/{hospital_id}")
async def get_pending_arrivals(hospital_id: str):
    result = supabase.table("tokens")\
        .select("*, patients(*), doctors(*), departments(*)")\
        .eq("hospital_id", hospital_id)\
        .eq("physical_arrival_confirmed", False)\
        .in_("status", ["waiting", "called"])\
        .lte("queue_position", 3)\
        .execute()
    return {"arrivals": result.data}