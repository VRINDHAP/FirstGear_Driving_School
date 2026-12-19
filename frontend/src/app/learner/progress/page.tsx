"use client";

import { useLearnerProgress } from "@/features/learner/hooks/use-learner-progress";

function ScorePill({ label, score }: { label: string; score: number | null }) {
  return (
    <div className="rounded-md bg-slate-50 px-3 py-2">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="mt-0.5 text-sm font-semibold tabular-nums text-slate-900">
        {score !== null ? `${score} / 5` : "—"}
      </p>
    </div>
  );
}

export default function LearnerProgressPage() {
  const { data: logs, isLoading, isError, refetch } = useLearnerProgress();

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-56 animate-pulse rounded bg-slate-200" />
        <div className="h-40 animate-pulse rounded-lg border border-slate-200 bg-white" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        <p className="font-medium">Could not load your skill progress.</p>
        <button
          type="button"
          onClick={() => refetch()}
          className="mt-2 rounded-md border border-red-300 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Skill Progress &amp; Remarks
        </h1>
        <p className="text-sm text-slate-500">
          Lesson-by-lesson ratings and feedback from your instructor.
        </p>
      </div>

      {!logs || logs.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white p-8 text-center shadow-sm">
          <p className="text-sm text-slate-500">
            No instructor feedback logs yet. Complete a lesson to see your ratings.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {logs.map((log) => (
            <div
              key={log.id}
              className="space-y-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    {new Date(log.created_at).toLocaleDateString("en-IN", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })}
                    {log.instructors?.users?.full_name
                      ? ` · ${log.instructors.users.full_name}`
                      : ""}
                  </h2>
                  {log.lessons?.lesson_kind && (
                    <p className="text-xs text-slate-500">
                      {log.lessons.lesson_kind} Lesson
                    </p>
                  )}
                </div>
                <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 tabular-nums">
                  Overall: {log.overall_rating} / 5
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
                <ScorePill label="Steering" score={log.steering_score} />
                <ScorePill label="Clutch" score={log.clutch_control_score} />
                <ScorePill label="Gears" score={log.gear_shifting_score} />
                <ScorePill label="Reverse Park" score={log.reverse_parking_score} />
                <ScorePill label="Hill Start" score={log.hill_start_score} />
                <ScorePill label="Traffic Rules" score={log.traffic_rules_score} />
              </div>

              {log.instructor_notes && (
                <p className="text-sm text-slate-700">
                  <span className="font-medium text-slate-900">Remarks:</span>{" "}
                  {log.instructor_notes}
                </p>
              )}

              {log.next_lesson_focus && (
                <p className="rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800">
                  <span className="font-medium">Next Focus:</span>{" "}
                  {log.next_lesson_focus}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
