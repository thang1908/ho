import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.config import MODEL_PATH, STATIC_DIR
from app.core.engine import engine
from app.api.router import api_router

# Configure logger
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    handlers=[
        logging.StreamHandler()
    ]
)
logger = logging.getLogger("app.main")

@asynccontextmanager
async def lifespan(app: FastAPI):
    # --- Startup ---
    logger.info("Starting up VieNeu TTS Web Server...")
    success = engine.load(MODEL_PATH)
    if success:
        logger.info("✅ VieNeu TTS application initialized and ready!")
    else:
        logger.error("❌ Failed to load VieNeu TTS model on startup.")
    
    yield
    
    # --- Shutdown ---
    logger.info("Shutting down VieNeu TTS Web Server...")
    engine.unload()
    logger.info("Shutdown complete.")

app = FastAPI(
    title="VieNeu TTS",
    description="Vietnamese Text-to-Speech & Voice Cloning API",
    version="1.0.0",
    lifespan=lifespan,
)

# Cors configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register API router
app.include_router(api_router, prefix="/api")

# Register Static files mount (must be last to allow API routes priority)
app.mount("/", StaticFiles(directory=str(STATIC_DIR), html=True), name="static")
