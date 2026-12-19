"use client";

import { useState } from "react";
import { Calendar, dateFnsLocalizer, type View } from "react-big-calendar";
import { format, parse, startOfWeek, getDay } from "date-fns";
import { enIN } from "date-fns/locale";
import "react-big-calendar/lib/css/react-big-calendar.css";

import type { CalendarLessonEvent } from "@/types/shared";

const locales = { "en-IN": enIN };

const localizer = dateFnsLocalizer({
  format,
  parse,
  startOfWeek: (date: Date) => startOfWeek(date, { weekStartsOn: 1 }),
  getDay,
  locales,
});

interface TimetableCalendarProps {
  events: CalendarLessonEvent[];
  defaultView?: View;
  defaultDate?: Date;
  onSelectEvent?: (event: CalendarLessonEvent) => void;
  onSelectSlot?: (slotInfo: { start: Date; end: Date }) => void;
  onRangeChange?: (range: Date[] | { start: Date; end: Date }, view?: View) => void;
  selectable?: boolean;
}

function eventPropGetter(event: CalendarLessonEvent) {
  if (event.status === "COMPLETED") {
    return {
      style: {
        backgroundColor: "#059669",
        borderColor: "#047857",
        color: "#FFFFFF",
      },
    };
  }
  if (event.status === "IN_PROGRESS") {
    return {
      style: {
        backgroundColor: "#D97706",
        borderColor: "#B45309",
        color: "#FFFFFF",
      },
    };
  }
  return {
    style: {
      backgroundColor: "#09090B",
      borderColor: "#09090B",
      color: "#FFFFFF",
    },
  };
}

/**
 * Fully controlled React Big Calendar wrapper.
 * Explicit `view`/`onView` and `date`/`onNavigate` state ensures Today, Back, Next,
 * Day, Week, Month, and Agenda buttons respond reliably in React 19 / Next.js 15.
 */
export function TimetableCalendar({
  events,
  defaultView = "week",
  defaultDate,
  onSelectEvent,
  onSelectSlot,
  onRangeChange,
  selectable = false,
}: TimetableCalendarProps) {
  const [view, setView] = useState<View>(defaultView);
  const [date, setDate] = useState<Date>(() => defaultDate ?? new Date());

  return (
    <div className="h-[660px] rounded-xl border border-zinc-300 bg-white p-4 shadow-sm">
      <Calendar<CalendarLessonEvent>
        localizer={localizer}
        events={events}
        date={date}
        view={view}
        onNavigate={(nextDate) => setDate(nextDate)}
        onView={(nextView) => setView(nextView)}
        onRangeChange={onRangeChange}
        views={["day", "week", "month", "agenda"]}
        step={15}
        timeslots={2}
        min={new Date(1970, 0, 1, 6, 0, 0)}
        max={new Date(1970, 0, 1, 20, 0, 0)}
        popup
        selectable={selectable}
        onSelectEvent={onSelectEvent}
        onSelectSlot={onSelectSlot}
        eventPropGetter={eventPropGetter}
      />
    </div>
  );
}
