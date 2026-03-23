from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from apscheduler.schedulers.background import BackgroundScheduler
from .routers import (
    patient_router,
    doctor_router,
    staff_router,
    emergency_router,
    hospital_router,
    admin_router
)
from .background.token_expiry_job import run_token_expiry_job
from .background.shift_check_job import run_shift_check_job
from .background.inactivity_check_job import run_inactivity_check_job

app = FastAPI(
    title="Amravati Health System API",
    description="Multi-hospital patient flow management system",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(patient_router.router)
app.include_router(doctor_router.router)
app.include_router(staff_router.router)
app.include_router(emergency_router.router)
app.include_router(hospital_router.router)
app.include_router(admin_router.router)

scheduler = BackgroundScheduler()
scheduler.add_job(run_token_expiry_job, "interval", minutes=5)
scheduler.add_job(run_shift_check_job, "interval", minutes=1)
scheduler.add_job(run_inactivity_check_job, "interval", minutes=1)
scheduler.start()

@app.get("/")
async def root():
    return {
        "message": "Amravati Health System API",
        "version": "1.0.0",
        "status": "running"
    }

@app.get("/health")
async def health_check():
    return {"status": "healthy"}