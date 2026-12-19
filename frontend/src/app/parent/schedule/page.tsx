import { TimetableCalendar } from "@/components/shared/timetable-calendar";

export default function ParentSchedulePage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Learner Lesson Schedule</h1>
        <p className="text-sm text-muted-foreground">
          Member 4 — Read-only live calendar showing assigned instructor, vehicle number, pickup details, and breakdown reassignment alerts.
        </p>
      </div>
      <TimetableCalendar events={[]} />
    </div>
  );
}
