"use client";

import { useMemo, useState } from "react";
import { AlertCircle, Plus, RefreshCw, UserCheck } from "lucide-react";
import { TimetableCalendar } from "@/components/shared/timetable-calendar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LessonFormModal } from "@/features/admin/components/lesson-form-modal";
import {
  useAdminTimetable,
  useToggleInstructorLeave,
} from "@/features/admin/hooks/use-admin-timetable";
import type { AdminTimetableLesson, LessonStatus } from "@/features/admin/types";
import type { CalendarLessonEvent } from "@/types/shared";

export default function AdminTimetablePage() {
  const [instructorFilter, setInstructorFilter] = useState("");
  const [vehicleFilter, setVehicleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<LessonStatus | "all">("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedLesson, setSelectedLesson] = useState<AdminTimetableLesson | null>(null);

  const { data, isLoading, isError, error, refetch } = useAdminTimetable({
    instructorId: instructorFilter || undefined,
    vehicleId: vehicleFilter || undefined,
    status: statusFilter,
  });

  const leaveMutation = useToggleInstructorLeave();

  const calendarEvents = useMemo<CalendarLessonEvent[]>(() => {
    return (data?.lessons || []).map((l) => ({
      id: l.id,
      title: `${l.learner_name} • ${l.instructor_name} (${l.vehicle_code})`,
      start: new Date(l.start_time),
      end: new Date(l.end_time),
      status: l.status,
      instructorName: l.instructor_name,
      vehicleCode: l.vehicle_code,
      learnerName: l.learner_name,
      pickupRequired: l.pickup_required,
    }));
  }, [data?.lessons]);

  const handleSelectEvent = (event: CalendarLessonEvent) => {
    const found = (data?.lessons || []).find((l) => l.id === event.id) || null;
    if (found) {
      setSelectedLesson(found);
      setModalOpen(true);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Master School Timetable (6 AM – 8 PM)
          </h1>
          <p className="text-sm text-slate-500">
            Conflict-free schedule across all instructors &amp; vehicles. Click any slot to reassign.
          </p>
        </div>
        <Button
          onClick={() => {
            setSelectedLesson(null);
            setModalOpen(true);
          }}
          className="gap-1.5 bg-blue-600 text-white hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" />
          Schedule Lesson
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <select
          aria-label="Filter by instructor"
          value={instructorFilter}
          onChange={(e) => setInstructorFilter(e.target.value)}
          className="h-10 rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-700"
        >
          <option value="">All Instructors</option>
          {(data?.instructors || []).map((inst) => (
            <option key={inst.id} value={inst.id}>
              {inst.full_name} {inst.is_on_leave ? "(ON LEAVE)" : ""}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by vehicle"
          value={vehicleFilter}
          onChange={(e) => setVehicleFilter(e.target.value)}
          className="h-10 rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-700"
        >
          <option value="">All Vehicles</option>
          {(data?.vehicles || []).map((veh) => (
            <option key={veh.id} value={veh.id}>
              {veh.code} — {veh.model_name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by lesson status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as LessonStatus | "all")}
          className="h-10 rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-700"
        >
          <option value="all">All Statuses</option>
          <option value="SCHEDULED">SCHEDULED</option>
          <option value="IN_PROGRESS">IN_PROGRESS</option>
          <option value="COMPLETED">COMPLETED</option>
          <option value="CANCELLED">CANCELLED</option>
          <option value="LATE_CANCELLED">LATE_CANCELLED</option>
          <option value="NO_SHOW">NO_SHOW</option>
        </select>
      </div>

      {isLoading && (
        <div className="h-[640px] animate-pulse rounded-lg border border-slate-200 bg-white" />
      )}

      {isError && (
        <div className="flex flex-col gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error instanceof Error ? error.message : "Failed to load timetable."}</span>
          </div>
          <Button variant="outline" size="sm" onClick={() => void refetch()} className="gap-1.5 bg-white">
            <RefreshCw className="h-4 w-4" />
            Retry
          </Button>
        </div>
      )}

      {!isLoading && !isError && (
        <>
          <TimetableCalendar events={calendarEvents} onSelectEvent={handleSelectEvent} />

          <Card className="border-slate-200 bg-white shadow-sm">
            <CardHeader className="p-5 pb-3">
              <CardTitle className="flex items-center gap-2 text-base font-semibold text-slate-900">
                <UserCheck className="h-4 w-4 text-blue-600" />
                Instructor Availability
              </CardTitle>
              <CardDescription className="text-xs text-slate-500">
                Instructors marked ON LEAVE are automatically excluded from new bookings.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-5 pt-2">
              {(data?.instructors || []).length === 0 ? (
                <p className="text-sm text-slate-500">No instructors found.</p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {(data?.instructors || []).map((inst) => (
                    <div
                      key={inst.id}
                      className="flex items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm"
                    >
                      <div>
                        <p className="font-medium text-slate-900">{inst.full_name}</p>
                        <p className="text-xs text-slate-500">
                          {inst.shift} •{" "}
                          {[
                            inst.can_teach_car ? "Car" : null,
                            inst.can_teach_scooter ? "Scooter" : null,
                          ]
                            .filter(Boolean)
                            .join(" / ")}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge
                          variant="outline"
                          className={
                            inst.is_on_leave
                              ? "border-amber-200 bg-amber-50 text-amber-700"
                              : "border-emerald-200 bg-emerald-50 text-emerald-700"
                          }
                        >
                          {inst.is_on_leave ? "LEAVE" : "ACTIVE"}
                        </Badge>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={leaveMutation.isPending}
                          onClick={() =>
                            leaveMutation.mutate({
                              instructorId: inst.id,
                              isOnLeave: !inst.is_on_leave,
                            })
                          }
                        >
                          {inst.is_on_leave ? "Mark Active" : "Set Leave"}
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}

      <LessonFormModal
        open={modalOpen}
        lesson={selectedLesson}
        instructors={data?.instructors || []}
        vehicles={data?.vehicles || []}
        learners={data?.learners || []}
        onClose={() => {
          setModalOpen(false);
          setSelectedLesson(null);
        }}
      />
    </div>
  );
}
