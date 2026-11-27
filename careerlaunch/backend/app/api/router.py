from fastapi import APIRouter

from app.api.routes.admin import router as admin_router
from app.api.routes.experiments import router as experiments_router
from app.api.routes.health import router as health_router
from app.api.routes.internships import router as internships_router
from app.api.routes.registrations import router as registrations_router

api_router = APIRouter()
api_router.include_router(health_router)
api_router.include_router(internships_router)
api_router.include_router(registrations_router)
api_router.include_router(admin_router)
api_router.include_router(experiments_router)
