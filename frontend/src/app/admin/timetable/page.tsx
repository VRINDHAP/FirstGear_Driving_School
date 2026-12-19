import { TimetableCalendar } from "@/components/shared/timetable-calendar";

export default function AdminTimetablePage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Master School Timetable (6 AM – 8 PM)</h1>
        <p className="text-sm text-muted-foreground">
          Member 1 — Real-time conflict-free schedule across all 10 instructors & 18 vehicles.
        </p>
      </div>
      <TimetableCalendar events={[]} />
    </div>
  );
}
