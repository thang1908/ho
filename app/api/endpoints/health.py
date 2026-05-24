from fastapi import APIRouter
from app.config import MODEL_FILE, MAX_TEXT_LENGTH
from app.core.engine import engine
from app.core.voices import voice_manager

router = APIRouter()

@router.get("/health")
async def health():
    """Health check & server status info."""
    return {
        "status": "ok" if engine.is_loaded else "model_not_loaded",
        "model": MODEL_FILE,
        "max_text_length": MAX_TEXT_LENGTH,
        "voices_loaded": len(voice_manager.voices),
        "default_voice": voice_manager.get_default_voice_id(),
        "features": ["tts", "file_upload", "voice_cloning"],
    }
