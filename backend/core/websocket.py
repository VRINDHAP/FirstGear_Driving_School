from collections import defaultdict
from datetime import datetime, timezone
from typing import Any

from fastapi import WebSocket


class ConnectionManager:
    """Manages live WebSocket clients by user_id and role for timetable & alert broadcasts."""

    def __init__(self) -> None:
        self._by_user: dict[str, set[WebSocket]] = defaultdict(set)
        self._by_role: dict[str, set[WebSocket]] = defaultdict(set)
        self._all: set[WebSocket] = set()

    async def connect(self, websocket: WebSocket, user_id: str, role: str) -> None:
        await websocket.accept()
        self._all.add(websocket)
        self._by_user[user_id].add(websocket)
        self._by_role[role].add(websocket)

    def disconnect(self, websocket: WebSocket, user_id: str, role: str) -> None:
        self._all.discard(websocket)
        self._by_user[user_id].discard(websocket)
        self._by_role[role].discard(websocket)

    async def broadcast_event(
        self,
        event: str,
        payload: dict[str, Any],
        target_roles: list[str] | None = None,
        target_user_ids: list[str] | None = None,
    ) -> None:
        message = {
            "event": event,
            "payload": payload,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }

        recipients: set[WebSocket] = set()
        if target_roles is None and target_user_ids is None:
            recipients = set(self._all)
        else:
            for role in target_roles or []:
                recipients.update(self._by_role.get(role, set()))
            for uid in target_user_ids or []:
                recipients.update(self._by_user.get(uid, set()))

        stale: list[WebSocket] = []
        for ws in recipients:
            try:
                await ws.send_json(message)
            except Exception:
                stale.append(ws)

        for ws in stale:
            self._all.discard(ws)


ws_manager = ConnectionManager()
