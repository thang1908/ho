import uvicorn
from app.config import HOST, PORT

if __name__ == "__main__":
    # In production reload should be False to prevent multiple instance loading issues
    uvicorn.run(
        "app.main:app",
        host=HOST,
        port=PORT,
        reload=False,
        access_log=True,
    )
