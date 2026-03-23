from ..core.supabase_client import get_supabase_admin
from datetime import datetime

supabase = get_supabase_admin()

def run_shift_check_job():
    now = datetime.utcnow()
    current_time = now.strftime("%H:%M")

    active_doctors = supabase.table("doctors")\
        .select("*")\
        .not_.in_("status", ["off_shift"])\
        .execute()

    for doctor in active_doctors.data:
        shift_end = doctor.get("shift_end", "16:00")
        if current_time >= shift_end:
            supabase.table("doctors")\
                .update({"status": "off_shift"})\
                .eq("id", doctor["id"])\
                .execute()
            print(f"[Shift Check Job] Doctor {doctor['full_name']} set to off_shift")

    print(f"[Shift Check Job] Completed at {current_time}")