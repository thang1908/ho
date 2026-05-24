# VieNeu TTS & Voice Cloning Web Server

A production-grade, highly structured Vietnamese Text-to-Speech (TTS) and Zero-Shot Voice Cloning web application built using **FastAPI** and **VieNeu TTS (Turbo GGUF)**.

## Project Structure

```text
host_model/
├── app/                        # Application source code
│   ├── config.py               # Settings & directories setup
│   ├── main.py                 # FastAPI application bootstrapper
│   ├── api/                    # Routers & API Endpoints
│   │   ├── router.py           # Master router
│   │   └── endpoints/
│   │       ├── health.py       # Health check API
│   │       ├── voices.py       # Preset voice list API
│   │       └── tts.py          # Audio synthesis & cloning APIs
│   └── core/                   # Core modules
│       ├── engine.py           # Singleton thread-safe TTS engine wrapper
│       └── voices.py           # Preset voices configuration manager
├── models/                     # GGUF models & preset configurations
│   ├── vieneu-tts-v2-turbo.gguf
│   └── voices.json
├── static/                     # Frontend static assets (HTML/CSS/JS)
│   ├── index.html
│   ├── script.js
│   └── style.css
├── storage/                    # Dynamic storage for file processing
│   ├── uploads/                # Reference audio uploads
│   └── outputs/                # Generated audio outputs
├── requirements.txt            # Project dependencies
├── run.py                      # Uvicorn entrypoint
└── README.md                   # Documentation
```

## Setup & Running

1. **Activate the Virtual Environment**:
   ```bash
   source .venv/bin/activate
   ```

2. **Start the Application**:
   ```bash
   python run.py
   ```

3. **Access the Gool UI**:
   Open [http://localhost:5000](http://localhost:5000) in your web browser.

## API Endpoints

- `GET /api/health` - Check model loading state.
- `GET /api/voices` - List preset Vietnamese voices.
- `POST /api/synthesize` - Synthesize speech from text.
- `POST /api/synthesize-file` - Synthesize speech from an uploaded UTF-8 text file.
- `POST /api/clone-voice` - Perform Zero-shot Voice Cloning from a reference audio clip (3-5 seconds).
# host_model
