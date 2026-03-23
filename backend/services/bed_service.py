from ..core.supabase_client import get_supabase_admin
from datetime import datetime
from fastapi import HTTPException

supabase = get_supabase_admin()

def get_hospital_beds(hospital_id: str):
    result = supabase.table("beds")\
        .select("*")\
        .eq("hospital_id", hospital_id)\
        .order("bed_number")\
        .execute()
    return result.data

def admit_patient_to_bed(
    bed_id: str,
    token_id: str,
    staff_id: str,
    hospital_id: str
):
    hospital = supabase.table("hospitals")\
        .select("available_beds")\
        .eq("id", hospital_id)\
        .single()\
        .execute()

    if not hospital.data or hospital.data["available_beds"] <= 0:
        raise HTTPException(
            status_code=400,
            detail="No beds available at this hospital."
        )

    bed = supabase.table("beds")\
        .select("*")\
        .eq("id", bed_id)\
        .single()\
        .execute()

    if not bed.data or bed.data["status"] != "available":
        raise HTTPException(
            status_code=400,
            detail="This bed is not available."
        )

    supabase.table("beds")\
        .update({
            "status": "occupied",
            "occupied_by_token_id": token_id,
            "assigned_by_staff_id": staff_id,
            "assigned_at": datetime.utcnow().isoformat()
        })\
        .eq("id", bed_id)\
        .execute()

    token = supabase.table("tokens")\
        .select("*")\
        .eq("id", token_id)\
        .single()\
        .execute()

    if token.data:
        current_state = token.data.get("patient_state", "queued")
        new_state = "both" if current_state == "queued" else "admitted"
        supabase.table("tokens")\
            .update({"patient_state": new_state})\
            .eq("id", token_id)\
            .execute()

        if token.data.get("doctor_id"):
            supabase.table("notifications").insert({
                "patient_mobile": "",
                "token_id": token_id,
                "type": "bed_admission_alert",
                "message": f"Patient with token {token.data.get('token_code')} admitted to bed. Please visit when available."
            }).execute()

    supabase.table("queue_events").insert({
        "token_id": token_id,
        "event_type": "bed_assigned",
        "triggered_by_role": "staff",
        "triggered_by_user_id": staff_id,
        "metadata": {
            "bed_id": bed_id,
            "assigned_at": datetime.utcnow().isoformat()
        }
    }).execute()

    return {"success": True, "bed_id": bed_id, "token_id": token_id}

def release_bed(bed_id: str, staff_id: str):
    bed = supabase.table("beds")\
        .select("*")\
        .eq("id", bed_id)\
        .single()\
        .execute()

    if not bed.data:
        raise HTTPException(status_code=404, detail="Bed not found")

    supabase.table("beds")\
        .update({
            "status": "available",
            "occupied_by_token_id": None,
            "assigned_by_staff_id": None,
            "released_at": datetime.utcnow().isoformat()
        })\
        .eq("id", bed_id)\
        .execute()

    if bed.data.get("occupied_by_token_id"):
        supabase.table("tokens")\
            .update({"patient_state": "queued"})\
            .eq("id", bed.data["occupied_by_token_id"])\
            .execute()

    supabase.table("queue_events").insert({
        "token_id": bed.data.get("occupied_by_token_id", ""),
        "event_type": "admitted",
        "triggered_by_role": "staff",
        "triggered_by_user_id": staff_id,
        "metadata": {
            "bed_id": bed_id,
            "released_at": datetime.utcnow().isoformat()
        }
    }).execute()

    return {"success": True, "bed_id": bed_id}

def add_bed(hospital_id: str, department_id: str, bed_number: str):
    existing = supabase.table("beds")\
        .select("id")\
        .eq("hospital_id", hospital_id)\
        .eq("bed_number", bed_number)\
        .execute()

    if existing.data:
        raise HTTPException(status_code=400, detail="Bed number already exists")

    result = supabase.table("beds").insert({
        "hospital_id": hospital_id,
        "department_id": department_id,
        "bed_number": bed_number,
        "status": "available"
    }).execute()

    supabase.table("hospitals")\
        .update({"total_beds": supabase.rpc("total_beds + 1")})\
        .eq("id", hospital_id)\
        .execute()

    return result.data[0]