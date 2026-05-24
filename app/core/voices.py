import json
import logging
from pathlib import Path
from typing import Optional, List, Dict

logger = logging.getLogger("app.core.voices")

class VoiceManager:
    """Manages preset voices loaded from voices.json config."""

    def __init__(self, voices_path: Path):
        self.voices: Dict[str, dict] = {}
        self.default_voice: Optional[str] = None
        self._load(voices_path)

    def _load(self, path: Path):
        if not path.exists():
            logger.warning(f"voices.json config not found at path: {path}")
            return
        try:
            with open(path, "r", encoding="utf-8") as f:
                data = json.load(f)
            self.default_voice = data.get("default_voice")
            self.voices = data.get("presets", {})
            logger.info(f"Successfully loaded {len(self.voices)} preset voices. Default voice: {self.default_voice}")
        except Exception as e:
            logger.error(f"Failed to load voices.json: {e}")

    def list_voices(self) -> List[dict]:
        return [
            {
                "id": name,
                "name": name,
                "is_default": name == self.default_voice,
            }
            for name in self.voices
        ]

    def get_voice_data(self, voice_id: str) -> Optional[dict]:
        return self.voices.get(voice_id)

    def get_default_voice_data(self) -> Optional[dict]:
        if self.default_voice:
            return self.voices.get(self.default_voice)
        if self.voices:
            return next(iter(self.voices.values()))
        return None

    def get_default_voice_id(self) -> Optional[str]:
        if self.default_voice and self.default_voice in self.voices:
            return self.default_voice
        if self.voices:
            return next(iter(self.voices))
        return None

from app.config import VOICES_FILE
voice_manager = VoiceManager(VOICES_FILE)
