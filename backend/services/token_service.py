from ..core.supabase_client import get_supabase_admin
from datetime import datetime, timedelta
import random
import string

supabase = get_supabase_admin()

def generate_token_code(hospital_id: str, department_id: str, doctor_id: str, token_type: str) -> str:
    hospital = supabase.table("hospitals")\
        .select("name")\
        .eq("id", hospital_id)\
        .single()\
        .execute()
    department = supabase.table("departments")\
        .select("name")\
        .eq("id", department_id)\
        .single()\
        .execute()
    doctor = supabase.table("doctors")\
        .select("full_name")\
        .eq("id", doctor_id)\
        .single()\
        .execute()

    hosp_code = hospital.data["name"][:2].upper() if hospital.data else "HO"
    dept_code = department.data["name"][:4].upper() if department.data else "DEPT"
    doc_name = doctor.data["full_name"].replace("Dr. ", "") if doctor.data else ""
    doc_code = doc_name[:4].upper() if doc_name else "DOCT"
    number = str(random.randint(1000, 9999))

    if token_type == "emergency":
        return f"EMRG-{dept_code}-{doc_code}-{number}"
    elif token_type == "scheduled":
        return f"SCH-{dept_code}-{doc_code}-{number}"
    else:
        return f"{hosp_code}-{dept_code}-{doc_code}-{number}"

def check_duplicate_token(mobile_number: str, hospital_id: str, doctor_id: str) -> dict:
    four_hours_ago = (datetime.utcnow() - timedelta(hours=4)).isoformat()
    patient = supabase.table("patients")\
        .select("id")\
        .eq("mobile_number", mobile_number)\
        .execute()
    if not patient.data:
        return None
    patient_ids = [p["id"] for p in patient.data]
    for pid in patient_ids:
        existing = supabase.table("tokens")\
            .select("*")\
            .eq("patient_id", pid)\
            .eq("hospital_id", hospital_id)\
            .eq("doctor_id", doctor_id)\
            .gte("created_at", four_hours_ago)\
            .in_("status", ["waiting", "called", "in_consultation"])\
            .execute()
        if existing.data:
            return existing.data[0]
    return None

def create_token(
    patient_id: str,
    doctor_id: str,
    hospital_id: str,
    department_id: str,
    token_type: str = "walkin",
    scheduled_time: datetime = None
) -> dict:
    token_code = generate_token_code(hospital_id, department_id, doctor_id, token_type)
    expires_at = (datetime.utcnow() + timedelta(hours=3)).isoformat()

    waiting_tokens = supabase.table("tokens")\
        .select("queue_position")\
        .eq("doctor_id", doctor_id)\
        .eq("status", "waiting")\
        .order("queue_position", desc=True)\
        .limit(1)\
        .execute()

    if token_type == "emergency":
        queue_position = 1
    else:
        queue_position = (waiting_tokens.data[0]["queue_position"] + 1) if waiting_tokens.data else 1

    token_data = {
        "patient_id": patient_id,
        "doctor_id": doctor_id,
        "hospital_id": hospital_id,
        "department_id": department_id,
        "token_code": token_code,
        "type": token_type,
        "status": "waiting",
        "queue_position": queue_position,
        "expires_at": expires_at,
        "physical_arrival_confirmed": False,
        "no_show_count": 0,
        "patient_state": "queued"
    }

    if scheduled_time:
        token_data["scheduled_time"] = scheduled_time.isoformat()

    result = supabase.table("tokens").insert(token_data).execute()

    supabase.table("queue_events").insert({
        "token_id": result.data[0]["id"],
        "event_type": "created",
        "triggered_by_role": "patient",
        "metadata": {
            "token_code": token_code,
            "token_type": token_type
        }
    }).execute()

    return result.data[0]

def cancel_token(token_id: str) -> dict:
    token = supabase.table("tokens")\
        .select("*")\
        .eq("id", token_id)\
        .single()\
        .execute()
    if not token.data:
        return None

    scheduled_time = token.data.get("scheduled_time")
    if scheduled_time:
        slot_time = datetime.fromisoformat(scheduled_time)
        time_until = slot_time - datetime.utcnow()
        if time_until.total_seconds() < 3600:
            supabase.table("tokens")\
                .update({"status": "late_cancel"})\
                .eq("id", token_id)\
                .execute()
            return {"status": "late_cancel"}

    supabase.table("tokens")\
        .update({"status": "cancelled"})\
        .eq("id", token_id)\
        .execute()

    supabase.table("tokens")\
        .update({"queue_position": supabase.rpc("queue_position - 1")})\
        .eq("doctor_id", token.data["doctor_id"])\
        .eq("status", "waiting")\
        .gt("queue_position", token.data["queue_position"])\
        .execute()

    supabase.table("queue_events").insert({
        "token_id": token_id,
        "event_type": "cancelled",
        "triggered_by_role": "patient",
        "metadata": {"cancelled_at": datetime.utcnow().isoformat()}
    }).execute()

    return {"status": "cancelled"}