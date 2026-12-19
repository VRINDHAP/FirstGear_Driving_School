import { TimetableCalendar } from "@/components/shared/timetable-calendar";

export default function LearnerBookingPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Book a Driving Lesson</h1>
        <p className="text-sm text-muted-foreground">
          Member 3 — View live free slots (6 AM – 8 PM), filter for a woman instructor or home pick-up, and book extra lessons (₹450) when quota reaches 0.
        </p>
      </div>
      <TimetableCalendar events={[]} selectable />
    </div>
  );
}
