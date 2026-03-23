from ..core.supabase_client import get_supabase_admin
from datetime import datetime

supabase = get_supabase_admin()

def get_doctor_queue(doctor_id: str):
    result = supabase.table("tokens")\
        .select("*, patients(*)")\
        .eq("doctor_id", doctor_id)\
        .eq("status", "waiting")\
        .order("queue_position")\
        .execute()
    return result.data

def call_next_patient(doctor_id: str):
    queue = get_doctor_queue(doctor_id)
    if not queue:
        return None
    next_token = queue[0]
    supabase.table("tokens")\
        .update({
            "status": "called",
            "called_at": datetime.utcnow().isoformat()
        })\
        .eq("id", next_token["id"])\
        .execute()
    supabase.table("doctors")\
        .update({
            "status": "in_consultation",
            "current_patient_token_id": next_token["id"],
            "last_action_at": datetime.utcnow().isoformat()
        })\
        .eq("id", doctor_id)\
        .execute()
    supabase.table("queue_events").insert({
        "token_id": next_token["id"],
        "event_type": "called",
        "triggered_by_role": "doctor",
        "metadata": {"doctor_id": doctor_id}
    }).execute()
    return next_token

def complete_consultation(token_id: str, doctor_id: str):
    supabase.table("tokens")\
        .update({
            "status": "consulted",
            "completed_at": datetime.utcnow().isoformat()
        })\
        .eq("id", token_id)\
        .execute()
    supabase.table("doctors")\
        .update({
            "status": "available",
            "current_patient_token_id": None,
            "last_action_at": datetime.utcnow().isoformat()
        })\
        .eq("id", doctor_id)\
        .execute()
    supabase.table("queue_events").insert({
        "token_id": token_id,
        "event_type": "called",
        "triggered_by_role": "doctor",
        "metadata": {"completed": True}
    }).execute()

def mark_no_show(token_id: str, doctor_id: str):
    token = supabase.table("tokens")\
        .select("*")\
        .eq("id", token_id)\
        .single()\
        .execute()
    if not token.data:
        return None
    no_show_count = token.data["no_show_count"] + 1
    if no_show_count >= 2:
        supabase.table("tokens")\
            .update({"status": "cancelled", "no_show_count": no_show_count})\
            .eq("id", token_id)\
            .execute()
        supabase.table("notifications").insert({
            "patient_mobile": token.data.get("patients", {}).get("mobile_number", ""),
            "token_id": token_id,
            "type": "queue_update",
            "message": "Your token was cancelled after 2 no-shows."
        }).execute()
    else:
        max_pos = supabase.table("tokens")\
            .select("queue_position")\
            .eq("doctor_id", doctor_id)\
            .eq("status", "waiting")\
            .order("queue_position", desc=True)\
            .limit(1)\
            .execute()
        new_pos = (max_pos.data[0]["queue_position"] + 1) if max_pos.data else 1
        supabase.table("tokens")\
            .update({
                "no_show_count": no_show_count,
                "queue_position": new_pos
            })\
            .eq("id", token_id)\
            .execute()
    supabase.table("doctors")\
        .update({
            "status": "available",
            "current_patient_token_id": None,
            "last_action_at": datetime.utcnow().isoformat()
        })\
        .eq("id", doctor_id)\
        .execute()
    supabase.table("queue_events").insert({
        "token_id": token_id,
        "event_type": "no_show",
        "triggered_by_role": "doctor",
        "metadata": {"no_show_count": no_show_count}
    }).execute()
    return {"no_show_count": no_show_count}

def get_priority_queue(doctor_id: str):
    result = supabase.table("tokens")\
        .select("*, patients(*)")\
        .eq("doctor_id", doctor_id)\
        .in_("status", ["waiting", "called"])\
        .order("queue_position")\
        .execute()
    emergency = [t for t in result.data if t["type"] == "emergency"]
    scheduled = [t for t in result.data if t["type"] == "scheduled"]
    walkin = [t for t in result.data if t["type"] == "walkin"]
    return emergency + scheduled + walkin