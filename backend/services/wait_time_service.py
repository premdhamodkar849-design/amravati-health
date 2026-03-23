from ..core.supabase_client import get_supabase_admin
from datetime import datetime
import math

supabase = get_supabase_admin()

def calculate_ewt(doctor_id: str) -> int:
    try:
        doctor = supabase.table("doctors")\
            .select("*, departments(avg_consultation_minutes)")\
            .eq("id", doctor_id)\
            .single()\
            .execute()

        if not doctor.data:
            return 0

        dept = doctor.data.get("departments")
        avg_minutes = 15
        if dept:
            avg_minutes = dept.get("avg_consultation_minutes", 15)

        waiting = supabase.table("tokens")\
            .select("id")\
            .eq("doctor_id", doctor_id)\
            .eq("status", "waiting")\
            .execute()

        patients_ahead = len(waiting.data) if waiting.data else 0

        current_token_id = doctor.data.get("current_patient_token_id")
        current_correction = 0

        if current_token_id:
            current_token = supabase.table("tokens")\
                .select("called_at")\
                .eq("id", current_token_id)\
                .single()\
                .execute()

            if current_token.data and current_token.data.get("called_at"):
                called_at_str = current_token.data["called_at"].replace("Z", "+00:00")
                called_at = datetime.fromisoformat(called_at_str)
                minutes_in = (datetime.utcnow() - called_at.replace(tzinfo=None)).seconds / 60
                current_correction = max(0, avg_minutes - minutes_in)

        ewt = (patients_ahead * avg_minutes) + \
              (patients_ahead * 2) + \
              current_correction

        return math.ceil(ewt / 5) * 5
    except Exception:
        return 0

def calculate_scheduled_overrun(doctor_id: str) -> int:
    try:
        doctor = supabase.table("doctors")\
            .select("departments(avg_consultation_minutes)")\
            .eq("id", doctor_id)\
            .single()\
            .execute()

        avg_minutes = 15
        if doctor.data:
            dept = doctor.data.get("departments")
            if dept:
                avg_minutes = dept.get("avg_consultation_minutes", 15)

        completed = supabase.table("consultations")\
            .select("started_at, ended_at")\
            .eq("doctor_id", doctor_id)\
            .execute()

        total_overrun = 0
        for c in completed.data:
            if c.get("started_at") and c.get("ended_at"):
                start = datetime.fromisoformat(c["started_at"].replace("Z", "+00:00"))
                end = datetime.fromisoformat(c["ended_at"].replace("Z", "+00:00"))
                actual = (end - start).seconds / 60
                overrun = actual - avg_minutes
                if overrun > 0:
                    total_overrun += overrun

        return math.ceil(total_overrun)
    except Exception:
        return 0

def get_queue_position_message(
    queue_position: int,
    hospital_name: str,
    department_name: str,
    ewt_minutes: int
) -> str:
    if queue_position > 5:
        return f"You're in the queue. Estimated wait: ~{ewt_minutes} min."
    elif queue_position in [3, 4, 5]:
        return f"Getting closer! Head to {hospital_name} now."
    elif queue_position in [1, 2]:
        return f"Go to {department_name} reception now."
    else:
        return "It's your turn! Enter the consultation room."