from fastapi import FastAPI, Query, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

from config import settings
from core.security import decode_token
from core.websocket import ws_manager
from modules.admin.router import router as admin_router
from modules.auth.router import router as auth_router
from modules.instructor.router import router as instructor_router
from modules.learner.router import router as learner_router
from modules.parent.router import router as parent_router
from modules.staff.router import router as staff_router

app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register Modular API Routers
app.include_router(auth_router, prefix=f"{settings.api_v1_prefix}/auth", tags=["Auth"])
app.include_router(admin_router, prefix=f"{settings.api_v1_prefix}/admin", tags=["Owner / Admin (Nandhana)"])
app.include_router(learner_router, prefix=f"{settings.api_v1_prefix}/learner", tags=["Learner (Sooraj)"])
app.include_router(instructor_router, prefix=f"{settings.api_v1_prefix}/instructor", tags=["Instructor (Surya)"])
app.include_router(staff_router, prefix=f"{settings.api_v1_prefix}/staff", tags=["Staff / Tutor Desk (Vrindha)"])
app.include_router(parent_router, prefix=f"{settings.api_v1_prefix}/parent", tags=["Parent Portal (Vrindha)"])


@app.get("/health", tags=["Health"])
def health_check() -> dict[str, str]:
    return {"status": "ok", "service": settings.app_name}


@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket, token: str = Query(...)) -> None:
    """Real-time channel for live calendar bookings, breakdowns, and progress updates."""
    payload = decode_token(token)
    if not payload or "sub" not in payload or "role" not in payload:
        await websocket.close(code=1008)
        return

    user_id = str(payload["sub"])
    role = str(payload["role"])
    await ws_manager.connect(websocket, user_id=user_id, role=role)
    try:
        while True:
            # Keep-alive listener (clients can send "ping")
            data = await websocket.receive_text()
            if data == "ping":
                await websocket.send_text("pong")
    except WebSocketDisconnect:
        ws_manager.disconnect(websocket, user_id=user_id, role=role)
