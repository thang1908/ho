import os
from pathlib import Path

# Base Paths
BASE_DIR = Path(__file__).resolve().parent.parent
MODEL_DIR = BASE_DIR / "models"
MODEL_FILE = "vieneu-tts-v2-turbo.gguf"
MODEL_PATH = MODEL_DIR / MODEL_FILE
VOICES_FILE = MODEL_DIR / "voices.json"

STORAGE_DIR = BASE_DIR / "storage"
OUTPUT_DIR = STORAGE_DIR / "outputs"
UPLOAD_DIR = STORAGE_DIR / "uploads"
STATIC_DIR = BASE_DIR / "static"

# Ensure runtime directories exist
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

# Application Parameters
MAX_TEXT_LENGTH = int(os.environ.get("MAX_TEXT_LENGTH", 5000))
HOST = os.environ.get("HOST", "0.0.0.0")
PORT = int(os.environ.get("PORT", 5000))

# File Upload Policies
ALLOWED_TEXT_EXTENSIONS = {".txt", ".text", ".md"}
ALLOWED_AUDIO_EXTENSIONS = {".wav", ".mp3", ".flac", ".ogg", ".m4a"}
MAX_AUDIO_SIZE_MB = 10
