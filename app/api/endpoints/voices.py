from fastapi import APIRouter
from app.core.voices import voice_manager

router = APIRouter()

@router.get("/voices")
async def list_voices():
    """List all available preset voices."""
    return {"voices": voice_manager.list_voices()}
