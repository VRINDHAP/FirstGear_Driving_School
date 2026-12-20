import type { QueryClient } from "@tanstack/react-query";
import { getAccessToken } from "@/lib/auth";

const WS_URL = process.env.NEXT_PUBLIC_WS_URL ?? "ws://localhost:8000/ws";

const EVENT_QUERY_MAP: Record<string, string[][]> = {
  "lesson.booked": [["timetable"], ["lessons"], ["slots"], ["scheduling", "slots"]],
  "enrollment.created": [
    ["learner", "dashboard"],
    ["learner", "payments"],
    ["scheduling", "slots"],
    ["invoices"],
    ["admin", "dashboard"],
    ["staff", "dashboard"],
  ],
  "lesson.rescheduled": [["timetable"], ["lessons"], ["slots"]],
  "lesson.cancelled": [["timetable"], ["lessons"], ["learner", "dashboard"]],
  "lesson.completed": [["timetable"], ["lessons"], ["progress"], ["attendance"]],
  "vehicle.breakdown": [["vehicles"], ["timetable"], ["admin", "dashboard"]],
  "vehicle.reassigned": [["timetable"], ["lessons"], ["vehicles"]],
  "vehicle.created": [["vehicles"], ["admin", "vehicles"], ["timetable"], ["scheduling", "slots"]],
  "vehicle.updated": [["vehicles"], ["admin", "vehicles"], ["timetable"], ["scheduling", "slots"]],
  "vehicle.removed": [["vehicles"], ["admin", "vehicles"], ["timetable"], ["scheduling", "slots"]],
  "licence.updated": [["licences"], ["admin", "dashboard"]],
  "payment.recorded": [
    ["invoices"],
    ["payments"],
    ["admin", "dashboard"],
    ["admin", "invoices"],
    ["admin", "dues"],
    ["admin", "reports"],
    ["admin", "learners"],
    ["staff", "dashboard"],
    ["staff", "payments"],
    ["learner", "dashboard"],
    ["learner", "payments"],
  ],
  "payroll.paid": [
    ["payroll"],
    ["admin", "payroll"],
    ["admin", "dashboard"],
    ["admin", "reports"],
    ["instructor", "payroll"],
  ],
};

export function connectRealtimeSocket(queryClient: QueryClient): (() => void) {
  const token = getAccessToken();
  if (!token || typeof window === "undefined") {
    return () => undefined;
  }

  const ws = new WebSocket(`${WS_URL}?token=${encodeURIComponent(token)}`);

  ws.onmessage = (event) => {
    try {
      const parsed = JSON.parse(event.data) as { event?: string };
      const keys = parsed.event ? EVENT_QUERY_MAP[parsed.event] : undefined;
      if (keys) {
        keys.forEach((queryKey) => {
          void queryClient.invalidateQueries({ queryKey });
        });
      }
    } catch {
      // Ignore pong/non-JSON heartbeats
    }
  };

  return () => {
    if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
      ws.close();
    }
  };
}
