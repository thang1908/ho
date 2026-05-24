import logging
import threading
from pathlib import Path
from typing import Optional, Any
import numpy as np

logger = logging.getLogger("app.core.engine")

class TTSEngine:
    """Wrapper around the VieNeu TTS engine providing thread-safe operations."""
    
    def __init__(self):
        self._tts = None
        self._lock = threading.Lock()

    def load(self, model_path: Path):
        if not model_path.exists():
            logger.error(f"Model file not found at path: {model_path}")
            return False
        
        try:
            logger.info("⏳ Loading VieNeu TTS model...")
            from vieneu import Vieneu
            self._tts = Vieneu(
                mode="turbo",
                backbone_repo=str(model_path),
            )
            logger.info("✅ VieNeu TTS model loaded successfully!")
            return True
        except Exception as e:
            logger.error(f"❌ Failed to load VieNeu TTS model: {e}")
            self._tts = None
            return False

    def unload(self):
        logger.info("Unloading VieNeu TTS model...")
        self._tts = None

    @property
    def is_loaded(self) -> bool:
        return self._tts is not None

    def infer(self, text: str, voice: dict) -> np.ndarray:
        if not self.is_loaded:
            raise RuntimeError("TTS model is not loaded.")
        with self._lock:
            return self._tts.infer(text=text, voice=voice)

    def encode_reference(self, ref_audio_path: str) -> Any:
        if not self.is_loaded:
            raise RuntimeError("TTS model is not loaded.")
        with self._lock:
            return self._tts.encode_reference(ref_audio_path)

    def save(self, audio: np.ndarray, filepath: str):
        if not self.is_loaded:
            raise RuntimeError("TTS model is not loaded.")
        self._tts.save(audio, filepath)

# Singleton Instance
engine = TTSEngine()
