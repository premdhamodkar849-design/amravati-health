from ..core.supabase_client import get_supabase_admin
from ..services.queue_service import mark_no_show
from datetime import datetime, timedelta

supabase = get_supabase_admin()

def run_inactivity_check_job():
    fifteen_min_ago = (datetime.utcnow() - timedelta(minutes=15)).isoformat()

    idle_doctors = supabase.table("doctors")\
        .select("*")\
        .eq("status", "available")\
        .lt("last_action_at", fifteen_min_ago)\
        .execute()

    for doctor in idle_doctors.data:
        queue = supabase.table("tokens")\
            .select("*")\
            .eq("doctor_id", doctor["id"])\
            .eq("status", "waiting")\
            .order("queue_position")\
            .limit(1)\
            .execute()

        if not queue.data:
            continue

        current_token = doctor.get("current_patient_token_id")
        if current_token:
            mark_no_show(current_token, doctor["id"])
            print(f"[Inactivity Job] Auto no-show for doctor {doctor['full_name']}")

        supabase.table("notifications").insert({
            "patient_mobile": "",
            "token_id": queue.data[0]["id"],
            "type": "queue_update",
            "message": "Doctor was inactive. Queue has been updated."
        }).execute()

    print(f"[Inactivity Job] Completed at {datetime.utcnow().isoformat()}")