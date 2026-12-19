import { TimetableCalendar } from "@/components/shared/timetable-calendar";

export default function StaffTimetablePage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Instructor Timetable</h1>
        <p className="text-sm text-muted-foreground">
          Member 2 — Live schedule showing learner pick-up addresses, vehicles, and instant check-in/completion.
        </p>
      </div>
      <TimetableCalendar events={[]} defaultView="day" />
    </div>
  );
}
