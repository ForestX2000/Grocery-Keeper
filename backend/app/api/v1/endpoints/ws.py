from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Query, Depends
from typing import Dict, Set
import json
import structlog

from app.core.security import decode_access_token
from app.core.database import async_session_maker
from app.models.user import User
from sqlalchemy import select

logger = structlog.get_logger()

router = APIRouter(prefix="/ws", tags=["WebSocket"])


class ConnectionManager:
    def __init__(self):
        self.user_connections: Dict[int, Set[WebSocket]] = {}
        self.room_connections: Dict[str, Set[WebSocket]] = {}

    async def connect(self, websocket: WebSocket, user_id: int, rooms: list[str] = None):
        await websocket.accept()
        if user_id not in self.user_connections:
            self.user_connections[user_id] = set()
        self.user_connections[user_id].add(websocket)

        default_rooms = ["global:stop_list", "global:recommendations"]
        for room in default_rooms + (rooms or []):
            if room not in self.room_connections:
                self.room_connections[room] = set()
            self.room_connections[room].add(websocket)

        logger.info("websocket_connected", user_id=user_id, rooms=default_rooms + (rooms or []))

    def disconnect(self, websocket: WebSocket, user_id: int):
        if user_id in self.user_connections:
            self.user_connections[user_id].discard(websocket)
            if not self.user_connections[user_id]:
                del self.user_connections[user_id]

        for room, connections in self.room_connections.items():
            connections.discard(websocket)

        logger.info("websocket_disconnected", user_id=user_id)

    async def send_personal(self, user_id: int, message: dict):
        if user_id in self.user_connections:
            disconnected = set()
            for ws in self.user_connections[user_id]:
                try:
                    await ws.send_json(message)
                except Exception:
                    disconnected.add(ws)
            for ws in disconnected:
                self.disconnect(ws, user_id)

    async def broadcast(self, room: str, message: dict):
        if room in self.room_connections:
            disconnected = set()
            for ws in self.room_connections[room]:
                try:
                    await ws.send_json(message)
                except Exception:
                    disconnected.add(ws)
            for ws in disconnected:
                # Find user_id for this ws
                for uid, conns in self.user_connections.items():
                    if ws in conns:
                        self.disconnect(ws, uid)
                        break

    async def broadcast_stop_list_update(self):
        await self.broadcast("global:stop_list", {"type": "STOP_LIST_UPDATED"})

    async def broadcast_recommendations_update(self):
        await self.broadcast("global:recommendations", {"type": "RECOMMENDATIONS_UPDATED"})

    async def broadcast_stock_alert(self, product_id: int, message: str):
        await self.broadcast("global:stock_alerts", {
            "type": "STOCK_ALERT",
            "product_id": product_id,
            "message": message,
        })


manager = ConnectionManager()


async def get_user_from_token(token: str) -> User | None:
    try:
        payload = decode_access_token(token)
        user_id = int(payload["sub"])
        async with async_session_maker() as db:
            result = await db.execute(select(User).where(User.id == user_id, User.is_active == True))
            return result.scalar_one_or_none()
    except Exception:
        return None


@router.websocket("/notifications")
async def websocket_notifications(
    websocket: WebSocket,
    token: str = Query(...),
):
    user = await get_user_from_token(token)
    if not user:
        await websocket.close(code=4001, reason="Invalid token")
        return

    await manager.connect(websocket, user.id)

    try:
        while True:
            # Keep connection alive - wait for ping/pong or client messages
            data = await websocket.receive_text()
            try:
                msg = json.loads(data)
                if msg.get("type") == "ping":
                    await websocket.send_json({"type": "pong"})
            except json.JSONDecodeError:
                pass
    except WebSocketDisconnect:
        manager.disconnect(websocket, user.id)
    except Exception as e:
        logger.error("websocket_error", user_id=user.id, error=str(e))
        manager.disconnect(websocket, user.id)


# Export manager for use in services
__all__ = ["manager", "router"]