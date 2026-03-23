from fastapi import HTTPException, Header
from .supabase_client import get_supabase_admin
from typing import Optional

async def verify_token(authorization: Optional[str] = Header(None)):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing or invalid token")
    token = authorization.replace("Bearer ", "")
    try:
        supabase = get_supabase_admin()
        user = supabase.auth.get_user(token)
        if not user or not user.user:
            raise HTTPException(status_code=401, detail="Invalid token")
        return user.user
    except Exception:
        raise HTTPException(status_code=401, detail="Token verification failed")

async def get_staff_role(authorization: Optional[str] = Header(None)):
    user = await verify_token(authorization)
    supabase = get_supabase_admin()
    result = supabase.table("hospital_staff")\
        .select("*")\
        .eq("supabase_auth_user_id", user.id)\
        .single()\
        .execute()
    if not result.data:
        raise HTTPException(status_code=403, detail="Not a staff member")
    return result.data