from fastapi import APIRouter, HTTPException
from ..models.hospital_model import HospitalCreate, HospitalUpdate
from ..core.supabase_client import get_supabase_admin

router = APIRouter(prefix="/hospital", tags=["hospital"])
supabase = get_supabase_admin()

@router.post("/onboard")
async def onboard_hospital(data: HospitalCreate):
    result = supabase.table("hospitals").insert({
        "name": data.name,
        "area": data.area,
        "city": data.city,
        "latitude": data.latitude,
        "longitude": data.longitude,
        "total_beds": data.total_beds,
        "available_beds": data.total_beds,
        "emergency_capable": data.emergency_capable,
        "contact_number": data.contact_number,
        "status": "pending"
    }).execute()
    return {
        "hospital": result.data[0],
        "message": "Application submitted. Under review by admin."
    }

@router.get("/list")
async def list_hospitals(status: str = "active"):
    result = supabase.table("hospitals")\
        .select("*")\
        .eq("status", status)\
        .execute()
    return {"hospitals": result.data}

@router.get("/{hospital_id}")
async def get_hospital(hospital_id: str):
    result = supabase.table("hospitals")\
        .select("*, departments(*, doctors(*))")\
        .eq("id", hospital_id)\
        .single()\
        .execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Hospital not found")
    return result.data

@router.get("/{hospital_id}/departments")
async def get_departments(hospital_id: str):
    result = supabase.table("departments")\
        .select("*")\
        .eq("hospital_id", hospital_id)\
        .eq("is_active", True)\
        .execute()
    return {"departments": result.data}

@router.get("/{hospital_id}/doctors")
async def get_doctors(hospital_id: str, department_id: str = None):
    query = supabase.table("doctors")\
        .select("*")\
        .eq("hospital_id", hospital_id)
    if department_id:
        query = query.eq("department_id", department_id)
    result = query.execute()
    return {"doctors": result.data}

@router.get("/{hospital_id}/stats")
async def get_hospital_stats(hospital_id: str):
    hospital = supabase.table("hospitals")\
        .select("*")\
        .eq("id", hospital_id)\
        .single()\
        .execute()
    if not hospital.data:
        raise HTTPException(status_code=404, detail="Hospital not found")
    waiting = supabase.table("tokens")\
        .select("id")\
        .eq("hospital_id", hospital_id)\
        .eq("status", "waiting")\
        .execute()
    active_doctors = supabase.table("doctors")\
        .select("id")\
        .eq("hospital_id", hospital_id)\
        .in_("status", ["available", "in_consultation"])\
        .execute()
    return {
        "hospital": hospital.data,
        "total_waiting": len(waiting.data),
        "active_doctors": len(active_doctors.data)
    }