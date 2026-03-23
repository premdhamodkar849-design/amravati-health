from ..core.supabase_client import get_supabase_admin
import math

supabase = get_supabase_admin()

def haversine_distance(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    R = 6371
    d_lat = math.radians(lat2 - lat1)
    d_lon = math.radians(lon2 - lon1)
    a = math.sin(d_lat/2)**2 + \
        math.cos(math.radians(lat1)) * \
        math.cos(math.radians(lat2)) * \
        math.sin(d_lon/2)**2
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1-a))
    return R * c

def normalize(value: float, min_val: float, max_val: float) -> float:
    if max_val == min_val:
        return 1.0
    return (value - min_val) / (max_val - min_val)

def score_hospitals(
    hospitals: list,
    user_lat: float,
    user_lon: float,
    department_name: str = None
) -> list:
    if not hospitals:
        return []

    for h in hospitals:
        h["distance_km"] = haversine_distance(
            user_lat, user_lon,
            float(h["latitude"]), float(h["longitude"])
        )
        total = h.get("total_beds", 1)
        available = h.get("available_beds", 0)
        h["bed_ratio"] = available / total if total > 0 else 0

        if department_name:
            dept = supabase.table("departments")\
                .select("id")\
                .eq("hospital_id", h["id"])\
                .eq("name", department_name)\
                .eq("is_active", True)\
                .execute()
            dept_id = dept.data[0]["id"] if dept.data else None

            if dept_id:
                queue = supabase.table("tokens")\
                    .select("id")\
                    .eq("hospital_id", h["id"])\
                    .eq("department_id", dept_id)\
                    .eq("status", "waiting")\
                    .execute()
                h["queue_load"] = len(queue.data)
            else:
                h["queue_load"] = 999
        else:
            h["queue_load"] = 0

    distances = [h["distance_km"] for h in hospitals]
    bed_ratios = [h["bed_ratio"] for h in hospitals]
    queue_loads = [h["queue_load"] for h in hospitals]
    ratings = [float(h.get("rating", 4.0)) for h in hospitals]

    min_dist, max_dist = min(distances), max(distances)
    min_bed, max_bed = min(bed_ratios), max(bed_ratios)
    min_queue, max_queue = min(queue_loads), max(queue_loads)
    min_rating, max_rating = min(ratings), max(ratings)

    for h in hospitals:
        proximity_score = 1 - normalize(h["distance_km"], min_dist, max_dist)
        bed_score = normalize(h["bed_ratio"], min_bed, max_bed)
        queue_score = 1 - normalize(h["queue_load"], min_queue, max_queue)
        rating_score = normalize(float(h.get("rating", 4.0)), min_rating, max_rating)

        h["recommendation_score"] = (
            0.4 * proximity_score +
            0.3 * bed_score +
            0.2 * queue_score +
            0.1 * rating_score
        )

    hospitals.sort(key=lambda x: x["recommendation_score"], reverse=True)

    if hospitals:
        hospitals[0]["recommended"] = True

    return hospitals

def get_nearby_hospitals(
    user_lat: float,
    user_lon: float,
    department_name: str = None,
    radius_km: float = 10.0
) -> list:
    result = supabase.table("hospitals")\
        .select("*")\
        .eq("status", "active")\
        .execute()

    all_hospitals = result.data
    nearby = []

    for h in all_hospitals:
        dist = haversine_distance(
            user_lat, user_lon,
            float(h["latitude"]), float(h["longitude"])
        )
        if dist <= radius_km:
            nearby.append(h)

    if not nearby and radius_km < 25:
        return get_nearby_hospitals(user_lat, user_lon, department_name, 25.0)

    return score_hospitals(nearby, user_lat, user_lon, department_name)