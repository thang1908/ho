import os
import shutil
import time
import uuid
import logging
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse

from app.config import (
    MAX_TEXT_LENGTH,
    ALLOWED_TEXT_EXTENSIONS,
    ALLOWED_AUDIO_EXTENSIONS,
    MAX_AUDIO_SIZE_MB,
    OUTPUT_DIR,
    UPLOAD_DIR,
)
from app.core.engine import engine
from app.core.voices import voice_manager

logger = logging.getLogger("app.api.tts")
router = APIRouter()

def _require_tts():
    """Raise 503 if TTS engine is not loaded."""
    if not engine.is_loaded:
        raise HTTPException(503, detail="TTS model is not loaded. Check server logs.")

def _validate_text(text: str) -> str:
    """Validate and clean input text."""
    text = text.strip()
    if not text:
        raise HTTPException(400, detail="Text cannot be empty.")
    if len(text) > MAX_TEXT_LENGTH:
        raise HTTPException(
            400,
            detail=f"Text exceeds {MAX_TEXT_LENGTH} chars (got {len(text)}).",
        )
    return text

def _resolve_voice(voice_id: Optional[str]) -> dict:
    """Resolve voice_id to voice data, falling back to default."""
    if not voice_manager.voices:
        raise HTTPException(500, detail="No preset voices available.")

    if voice_id:
        data = voice_manager.get_voice_data(voice_id)
        if not data:
            available = [v["id"] for v in voice_manager.list_voices()]
            raise HTTPException(
                400,
                detail=f"Voice '{voice_id}' not found. Available: {available}",
            )
        return data

    data = voice_manager.get_default_voice_data()
    if not data:
        raise HTTPException(500, detail="No default voice configured.")
    return data

def _generate_audio(text: str, voice_data: dict) -> tuple[Path, float]:
    """Run TTS inference and return (filepath, elapsed_seconds)."""
    start = time.time()
    audio = engine.infer(text=text, voice=voice_data)
    filename = f"tts_{uuid.uuid4().hex[:12]}.wav"
    filepath = OUTPUT_DIR / filename
    engine.save(audio, str(filepath))
    elapsed = time.time() - start
    return filepath, elapsed

def _audio_response(filepath: Path, elapsed: float, download_name: str) -> FileResponse:
    """Build a FileResponse with timing header."""
    return FileResponse(
        path=filepath,
        media_type="audio/wav",
        filename=download_name,
        headers={"X-Processing-Time": f"{elapsed:.2f}s"},
    )

@router.post("/synthesize")
async def synthesize(
    text: str = Form(...),
    voice_id: Optional[str] = Form(None),
):
    """
    Synthesize speech from text with an optional voice selection.
    """
    _require_tts()
    text = _validate_text(text)
    voice_data = _resolve_voice(voice_id)

    try:
        filepath, elapsed = _generate_audio(text, voice_data)
        logger.info(f"Synthesized {len(text)} chars in {elapsed:.2f}s")
        return _audio_response(filepath, elapsed, "output.wav")
    except Exception as e:
        logger.error(f"Synthesis failed: {e}")
        raise HTTPException(500, detail=f"Synthesis failed: {e}")

@router.post("/synthesize-file")
async def synthesize_file(
    file: UploadFile = File(...),
    voice_id: Optional[str] = Form(None),
):
    """
    Synthesize speech from an uploaded text file.
    """
    _require_tts()

    ext = Path(file.filename or "").suffix.lower()
    if ext not in ALLOWED_TEXT_EXTENSIONS:
        raise HTTPException(
            400,
            detail=f"Invalid file type '{ext}'. Allowed: {sorted(ALLOWED_TEXT_EXTENSIONS)}",
        )

    try:
        raw = await file.read()
        content = raw.decode("utf-8")
    except UnicodeDecodeError:
        raise HTTPException(400, detail="File must be UTF-8 encoded.")

    content = _validate_text(content)
    voice_data = _resolve_voice(voice_id)

    try:
        filepath, elapsed = _generate_audio(content, voice_data)
        stem = Path(file.filename or "file").stem
        logger.info(f"Synthesized file '{file.filename}' ({len(content)} chars) in {elapsed:.2f}s")
        return _audio_response(filepath, elapsed, f"{stem}_audio.wav")
    except Exception as e:
        logger.error(f"File synthesis failed: {e}")
        raise HTTPException(500, detail=f"Synthesis failed: {e}")

@router.post("/clone-voice")
async def clone_voice(
    text: str = Form(...),
    reference: UploadFile = File(...),
):
    """
    Zero-shot voice cloning: synthesize text using a reference voice sample.
    """
    _require_tts()
    text = _validate_text(text)

    ref_ext = Path(reference.filename or "").suffix.lower()
    if ref_ext not in ALLOWED_AUDIO_EXTENSIONS:
        raise HTTPException(
            400,
            detail=f"Invalid audio format '{ref_ext}'. Allowed: {sorted(ALLOWED_AUDIO_EXTENSIONS)}",
        )

    # Save reference audio temporarily
    ref_path = UPLOAD_DIR / f"ref_{uuid.uuid4().hex[:8]}{ref_ext}"
    try:
        with open(ref_path, "wb") as f:
            shutil.copyfileobj(reference.file, f)

        # Check file size
        if ref_path.stat().st_size > MAX_AUDIO_SIZE_MB * 1024 * 1024:
            raise HTTPException(400, detail=f"Audio file too large (max {MAX_AUDIO_SIZE_MB}MB).")

        start = time.time()
        voice_data = engine.encode_reference(str(ref_path))
        audio = engine.infer(text=text, voice=voice_data)

        filename = f"clone_{uuid.uuid4().hex[:12]}.wav"
        filepath = OUTPUT_DIR / filename
        engine.save(audio, str(filepath))

        elapsed = time.time() - start
        logger.info(f"Voice cloning: {len(text)} chars in {elapsed:.2f}s")
        return _audio_response(filepath, elapsed, "cloned_voice.wav")
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Voice cloning failed: {e}")
        raise HTTPException(500, detail=f"Voice cloning failed: {e}")
    finally:
        ref_path.unlink(missing_ok=True)
