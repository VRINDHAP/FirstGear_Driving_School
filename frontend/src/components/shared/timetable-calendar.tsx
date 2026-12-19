"use client";

import { Calendar, dateFnsLocalizer, type View } from "react-big-calendar";
import { format, parse, startOfWeek, getDay } from "date-fns";
import { enIN } from "date-fns/locale";
import "react-big-calendar/lib/css/react-big-calendar.css";

import type { CalendarLessonEvent } from "@/types/shared";

const locales = { "en-IN": enIN };

const localizer = dateFnsLocalizer({
  format,
  parse,
  startOfWeek: () => startOfWeek(new Date(), { weekStartsOn: 1 }),
  getDay,
  locales,
});

interface TimetableCalendarProps {
  events: CalendarLessonEvent[];
  defaultView?: View;
  onSelectEvent?: (event: CalendarLessonEvent) => void;
  onSelectSlot?: (slotInfo: { start: Date; end: Date }) => void;
  selectable?: boolean;
}

export function TimetableCalendar({
  events,
  defaultView = "week",
  onSelectEvent,
  onSelectSlot,
  selectable = false,
}: TimetableCalendarProps) {
  return (
    <div className="h-[640px] rounded-lg border bg-white p-4">
      <Calendar<CalendarLessonEvent>
        localizer={localizer}
        events={events}
        defaultView={defaultView}
        views={["day", "week", "month", "agenda"]}
        step={15}
        timeslots={2}
        min={new Date(1970, 0, 1, 6, 0, 0)}
        max={new Date(1970, 0, 1, 20, 0, 0)}
        selectable={selectable}
        onSelectEvent={onSelectEvent}
        onSelectSlot={onSelectSlot}
      />
    </div>
  );
}
