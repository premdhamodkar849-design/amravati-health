from fastapi import APIRouter, HTTPException
from ..models.emergency_model import EmergencyRequest
from ..services.emergency_service import (
    create_emergency_token,
    find_emergency_hospitals
)
from ..core.supabase_client import get_supabase_admin
from datetime import datetime, timedelta

router = APIRouter(prefix="/emergency", tags=["emergency"])
supabase = get_supabase_admin()

@router.get("/hospitals")
async def get_emergency_hospitals(lat: float = None, lon: float = None):
    hospitals = find_emergency_hospitals(lat, lon)
    if not hospitals:
        all_emergency = supabase.table("hospitals")\
            .select("*")\
            .eq("emergency_capable", True)\
            .eq("status", "active")\
            .execute()
        return {
            "hospitals": all_emergency.data,
            "warning": "No hospitals with available beds found. Showing all emergency hospitals.",
            "helpline": "108"
        }
    return {"hospitals": hospitals}

@router.post("/trigger")
async def trigger_emergency(data: EmergencyRequest):
    thirty_min_ago = (datetime.utcnow() - timedelta(minutes=30)).isoformat()
    recent = supabase.table("patients")\
        .select("id")\
        .eq("mobile_number", data.mobile_number)\
        .execute()

    if recent.data:
        patient_ids = [p["id"] for p in recent.data]
        for pid in patient_ids:
            recent_emergency = supabase.table("tokens")\
                .select("id")\
                .eq("patient_id", pid)\
                .eq("type", "emergency")\
                .gte("created_at", thirty_min_ago)\
                .execute()
            if recent_emergency.data:
                raise HTTPException(
                    status_code=429,
                    detail="Emergency already triggered in last 30 minutes. If this is a new emergency call 108."
                )

    result = create_emergency_token(
        full_name=data.full_name,
        mobile_number=data.mobile_number,
        chief_complaint=data.chief_complaint,
        hospital_id=data.hospital_id
    )
    return result

@router.get("/token/{token_id}/status")
async def get_emergency_status(token_id: str):
    result = supabase.table("tokens")\
        .select("*, patients(*), doctors(*), hospitals(*), beds(*)")\
        .eq("id", token_id)\
        .single()\
        .execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Token not found")
    return result.data

@router.post("/accept/{token_id}")
async def accept_emergency(token_id: str, doctor_id: str):
    token = supabase.table("tokens")\
        .select("*")\
        .eq("id", token_id)\
        .single()\
        .execute()
    if not token.data:
        raise HTTPException(status_code=404, detail="Token not found")
    if token.data["doctor_id"] != doctor_id:
        supabase.table("tokens")\
            .update({"doctor_id": doctor_id})\
            .eq("id", token_id)\
            .execute()
    supabase.table("queue_events").insert({
        "token_id": token_id,
        "event_type": "doctor_notified",
        "triggered_by_role": "doctor",
        "triggered_by_user_id": doctor_id,
        "metadata": {
            "accepted_at": datetime.utcnow().isoformat(),
            "doctor_id": doctor_id
        }
    }).execute()
    return {"success": True, "message": "Emergency accepted"}