/**
 * Manages live WebSocket clients by userId and role for timetable & alert broadcasts.
 */
class ConnectionManager {
  constructor() {
    this.byUser = new Map();
    this.byRole = new Map();
    this.all = new Set();
  }

  connect(ws, userId, role) {
    this.all.add(ws);

    if (!this.byUser.has(userId)) this.byUser.set(userId, new Set());
    this.byUser.get(userId).add(ws);

    if (!this.byRole.has(role)) this.byRole.set(role, new Set());
    this.byRole.get(role).add(ws);
  }

  disconnect(ws, userId, role) {
    this.all.delete(ws);
    this.byUser.get(userId)?.delete(ws);
    this.byRole.get(role)?.delete(ws);
  }

  broadcastEvent(event, payload = {}, options = {}) {
    const { targetRoles = null, targetUserIds = null } = options;
    const message = JSON.stringify({
      event,
      payload,
      timestamp: new Date().toISOString(),
    });

    const recipients = new Set();
    if (!targetRoles && !targetUserIds) {
      for (const ws of this.all) recipients.add(ws);
    } else {
      for (const role of targetRoles || []) {
        for (const ws of this.byRole.get(role) || []) recipients.add(ws);
      }
      for (const uid of targetUserIds || []) {
        for (const ws of this.byUser.get(uid) || []) recipients.add(ws);
      }
    }

    for (const ws of recipients) {
      if (ws.readyState === 1) {
        ws.send(message);
      }
    }
  }
}

export const wsManager = new ConnectionManager();
