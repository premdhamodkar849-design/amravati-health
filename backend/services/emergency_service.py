from ..core.supabase_client import get_supabase_admin
from .token_service import create_token
from datetime import datetime
from fastapi import HTTPException

supabase = get_supabase_admin()

def find_emergency_hospitals(latitude: float = None, longitude: float = None):
    result = supabase.table("hospitals")\
        .select("*")\
        .eq("emergency_capable", True)\
        .eq("status", "active")\
        .gt("available_beds", 0)\
        .execute()
    return result.data

def map_symptom_to_department(complaint: str) -> dict:
    symptoms = supabase.table("symptom_department_map")\
        .select("*")\
        .execute()

    complaint_lower = complaint.lower()
    for symptom in symptoms.data:
        if symptom["symptom_keyword"].lower() in complaint_lower:
            return symptom

    return {
        "department_name": "Emergency",
        "is_emergency_flag": True
    }

def find_best_emergency_doctor(hospital_id: str, department_name: str) -> dict:
    dept = supabase.table("departments")\
        .select("*")\
        .eq("hospital_id", hospital_id)\
        .eq("name", department_name)\
        .eq("is_active", True)\
        .execute()

    if not dept.data:
        dept = supabase.table("departments")\
            .select("*")\
            .eq("hospital_id", hospital_id)\
            .eq("name", "Emergency")\
            .eq("is_active", True)\
            .execute()

    if not dept.data:
        raise HTTPException(
            status_code=404,
            detail="No suitable department found at this hospital"
        )

    department = dept.data[0]

    doctors = supabase.table("doctors")\
        .select("*")\
        .eq("department_id", department["id"])\
        .in_("status", ["available", "in_consultation"])\
        .execute()

    if not doctors.data:
        raise HTTPException(
            status_code=404,
            detail="No doctors available in this department"
        )

    best_doctor = None
    min_queue = float("inf")

    for doctor in doctors.data:
        queue_count = supabase.table("tokens")\
            .select("id")\
            .eq("doctor_id", doctor["id"])\
            .eq("status", "waiting")\
            .execute()
        count = len(queue_count.data)
        if count < min_queue:
            min_queue = count
            best_doctor = doctor

    return {
        "doctor": best_doctor,
        "department": department
    }

def create_emergency_token(
    full_name: str,
    mobile_number: str,
    chief_complaint: str,
    hospital_id: str
) -> dict:
    hospital = supabase.table("hospitals")\
        .select("*")\
        .eq("id", hospital_id)\
        .single()\
        .execute()

    if not hospital.data:
        raise HTTPException(status_code=404, detail="Hospital not found")

    if not hospital.data.get("emergency_capable"):
        raise HTTPException(
            status_code=400,
            detail="This hospital is not emergency capable"
        )

    if hospital.data.get("available_beds", 0) <= 0:
        nearby = find_emergency_hospitals()
        alt = [h for h in nearby if h["id"] != hospital_id]
        raise HTTPException(
            status_code=400,
            detail={
                "message": "No beds available at this hospital",
                "alternatives": alt[:3]
            }
        )

    symptom_map = map_symptom_to_department(chief_complaint)
    department_name = symptom_map.get("department_name", "Emergency")

    routing = find_best_emergency_doctor(hospital_id, department_name)
    doctor = routing["doctor"]
    department = routing["department"]

    patient_result = supabase.table("patients").insert({
        "full_name": full_name,
        "mobile_number": mobile_number,
        "chief_complaint": chief_complaint,
        "symptom_category": department_name,
        "visit_type": "emergency"
    }).execute()

    patient = patient_result.data[0]

    token = create_token(
        patient_id=patient["id"],
        doctor_id=doctor["id"],
        hospital_id=hospital_id,
        department_id=department["id"],
        token_type="emergency"
    )

    supabase.table("queue_events").insert({
        "token_id": token["id"],
        "event_type": "emergency_insert",
        "triggered_by_role": "patient",
        "metadata": {
            "complaint": chief_complaint,
            "department": department_name,
            "doctor_id": doctor["id"],
            "hospital_id": hospital_id,
            "timestamp": datetime.utcnow().isoformat()
        }
    }).execute()

    return {
        "token_id": token["id"],
        "token_code": token["token_code"],
        "hospital_id": hospital_id,
        "hospital_name": hospital.data["name"],
        "department_id": department["id"],
        "department_name": department_name,
        "doctor_id": doctor["id"],
        "doctor_name": doctor["full_name"],
        "queue_position": 1,
        "message": f"Emergency confirmed at {hospital.data['name']}. Dr. {doctor['full_name']} has been notified."
    }