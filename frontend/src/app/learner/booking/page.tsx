import { SlotCalendar } from "@/components/shared/slot-calendar";

export default function LearnerBookingPage() {
  return (
    <div className="space-y-6">
      <div className="border-b border-zinc-200 pb-5">
        <h1 className="text-2xl font-bold tracking-tight text-zinc-950">Book a Driving Lesson</h1>
        <p className="mt-0.5 text-sm text-zinc-500">
          Choose your preferred instructor — including woman instructors — pick a free time slot
          between 6 AM and 8 PM, select your vehicle, and confirm your booking.
        </p>
      </div>
      <SlotCalendar />
    </div>
  );
}
