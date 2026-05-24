from fastapi import APIRouter
from app.api.endpoints.health import router as health_router
from app.api.endpoints.voices import router as voices_router
from app.api.endpoints.tts import router as tts_router

api_router = APIRouter()

# Include all sub-routers
api_router.include_router(health_router)
api_router.include_router(voices_router)
api_router.include_router(tts_router)
