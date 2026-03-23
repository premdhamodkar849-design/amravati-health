from ..core.supabase_client import get_supabase_admin
from datetime import datetime

supabase = get_supabase_admin()

def run_token_expiry_job():
    now = datetime.utcnow().isoformat()
    expired = supabase.table("tokens")\
        .select("*")\
        .eq("status", "waiting")\
        .lt("expires_at", now)\
        .execute()

    if not expired.data:
        return

    for token in expired.data:
        supabase.table("tokens")\
            .update({"status": "expired"})\
            .eq("id", token["id"])\
            .execute()

        supabase.table("tokens")\
            .update({"queue_position": supabase.rpc(
                "queue_position - 1"
            )})\
            .eq("doctor_id", token["doctor_id"])\
            .eq("status", "waiting")\
            .gt("queue_position", token["queue_position"])\
            .execute()

        patient = supabase.table("patients")\
            .select("mobile_number")\
            .eq("id", token["patient_id"])\
            .single()\
            .execute()

        if patient.data:
            supabase.table("notifications").insert({
                "patient_mobile": patient.data["mobile_number"],
                "token_id": token["id"],
                "type": "token_expired",
                "message": f"Your token {token['token_code']} has expired. Please re-register."
            }).execute()

    print(f"[Token Expiry Job] Expired {len(expired.data)} tokens at {now}")