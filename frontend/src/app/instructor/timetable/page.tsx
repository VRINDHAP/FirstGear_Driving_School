import { TimetableCalendar } from "@/components/shared/timetable-calendar";

export default function InstructorTimetablePage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">My Timetable</h1>
        <p className="text-sm text-slate-500">
          Surya — Live daily & weekly schedule with learner pick-up addresses, assigned car/scooter, and lesson check-in.
        </p>
      </div>
      <TimetableCalendar events={[]} defaultView="day" />
    </div>
  );
}
