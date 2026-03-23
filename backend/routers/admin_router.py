from fastapi import APIRouter, HTTPException
from ..core.supabase_client import get_supabase_admin

router = APIRouter(prefix="/admin", tags=["admin"])
supabase = get_supabase_admin()

@router.get("/hospitals/pending")
async def get_pending_hospitals():
    result = supabase.table("hospitals")\
        .select("*")\
        .eq("status", "pending")\
        .order("created_at")\
        .execute()
    return {"hospitals": result.data}

@router.post("/hospitals/{hospital_id}/approve")
async def approve_hospital(hospital_id: str):
    result = supabase.table("hospitals")\
        .update({"status": "active"})\
        .eq("id", hospital_id)\
        .execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Hospital not found")
    return {"success": True, "message": "Hospital approved and now visible to patients"}

@router.post("/hospitals/{hospital_id}/reject")
async def reject_hospital(hospital_id: str):
    result = supabase.table("hospitals")\
        .update({"status": "rejected"})\
        .eq("id", hospital_id)\
        .execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Hospital not found")
    return {"success": True, "message": "Hospital rejected"}

@router.post("/hospitals/{hospital_id}/suspend")
async def suspend_hospital(hospital_id: str):
    result = supabase.table("hospitals")\
        .update({"status": "suspended"})\
        .eq("id", hospital_id)\
        .execute()
    return {"success": True}

@router.post("/staff/create")
async def create_staff(
    hospital_id: str,
    full_name: str,
    email: str,
    password: str,
    role: str = "staff"
):
    auth_result = supabase.auth.admin.create_user({
        "email": email,
        "password": password,
        "email_confirm": True
    })
    if not auth_result.user:
        raise HTTPException(status_code=400, detail="Failed to create auth user")
    staff_result = supabase.table("hospital_staff").insert({
        "hospital_id": hospital_id,
        "full_name": full_name,
        "role": role,
        "supabase_auth_user_id": auth_result.user.id
    }).execute()
    return {"staff": staff_result.data[0]}

@router.get("/stats")
async def get_platform_stats():
    hospitals = supabase.table("hospitals")\
        .select("status")\
        .execute()
    active = len([h for h in hospitals.data if h["status"] == "active"])
    pending = len([h for h in hospitals.data if h["status"] == "pending"])
    total_tokens = supabase.table("tokens")\
        .select("id")\
        .execute()
    active_tokens = supabase.table("tokens")\
        .select("id")\
        .in_("status", ["waiting", "called", "in_consultation"])\
        .execute()
    return {
        "total_hospitals": len(hospitals.data),
        "active_hospitals": active,
        "pending_hospitals": pending,
        "total_tokens_today": len(total_tokens.data),
        "active_tokens": len(active_tokens.data)
    }

@router.get("/audit-log")
async def get_audit_log(limit: int = 50):
    result = supabase.table("queue_events")\
        .select("*, tokens(token_code, hospitals(name))")\
        .order("timestamp", desc=True)\
        .limit(limit)\
        .execute()
    return {"events": result.data}