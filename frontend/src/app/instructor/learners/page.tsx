"use client";

import { useState } from "react";
import { AlertCircle, AlertTriangle, RefreshCw, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  useInstructorLearnerHistory,
  useInstructorLearners,
} from "@/features/instructor/hooks/use-instructor-learners";
import { cn } from "@/lib/utils";

const SKILL_LABELS: Record<string, string> = {
  steering_score: "Steering",
  clutch_control_score: "Clutch Control",
  gear_shifting_score: "Gear Shifting",
  reverse_parking_score: "Reverse Parking",
  hill_start_score: "Hill Start",
  traffic_rules_score: "Traffic Rules",
};

export default function InstructorLearnersPage() {
  const [search, setSearch] = useState("");
  const [selectedLearnerId, setSelectedLearnerId] = useState<string | null>(null);

  const { data: learners = [], isLoading, isError, error, refetch } = useInstructorLearners(search);
  const {
    data: history,
    isLoading: historyLoading,
    isError: historyError,
  } = useInstructorLearnerHistory(selectedLearnerId);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Learners &amp; Progress History
        </h1>
        <p className="text-sm text-slate-500">
          Look up any learner&apos;s skill averages, weak spots, and previous instructor remarks before a lesson.
        </p>
      </div>

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search learner by name or phone..."
          className="h-10 w-full rounded-md border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
        />
      </div>

      {isLoading && (
        <div className="h-64 animate-pulse rounded-lg border border-slate-200 bg-white" />
      )}

      {isError && (
        <div className="flex flex-col gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error instanceof Error ? error.message : "Failed to load learners."}</span>
          </div>
          <Button variant="outline" size="sm" onClick={() => void refetch()} className="gap-1.5 bg-white">
            <RefreshCw className="h-4 w-4" />
            Retry
          </Button>
        </div>
      )}

      {!isLoading && !isError && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="border-slate-200 bg-white shadow-sm">
            <CardHeader>
              <CardTitle className="text-base font-semibold text-slate-900">Learners</CardTitle>
              <CardDescription className="text-sm text-slate-500">
                Select a learner to inspect their full training history.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {learners.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">No matching learners found.</p>
              ) : (
                <div className="divide-y divide-slate-200">
                  {learners.map((learner) => (
                    <button
                      key={learner.learner_id}
                      type="button"
                      onClick={() => setSelectedLearnerId(learner.learner_id)}
                      className={cn(
                        "flex w-full items-center justify-between py-3 text-left transition-colors hover:bg-slate-50",
                        selectedLearnerId === learner.learner_id && "bg-slate-50"
                      )}
                    >
                      <div className="space-y-0.5">
                        <p className="text-sm font-medium text-slate-900">{learner.full_name}</p>
                        <p className="text-xs text-slate-500">
                          {learner.course_name} • {learner.lessons_completed} done /{" "}
                          {learner.lessons_remaining} left
                        </p>
                      </div>
                      {learner.latest_rating !== null && (
                        <Badge variant="outline" className="border-slate-200 bg-slate-100 text-slate-700 tabular-nums">
                          {learner.latest_rating}/5
                        </Badge>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="border-slate-200 bg-white shadow-sm">
            <CardHeader>
              <CardTitle className="text-base font-semibold text-slate-900">
                {history ? history.full_name : "Progress History"}
              </CardTitle>
              <CardDescription className="text-sm text-slate-500">
                {history
                  ? `${history.course_name} • ${history.phone}`
                  : "Click any learner on the left to view skill averages and notes."}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {historyLoading && (
                <div className="h-48 animate-pulse rounded-md bg-slate-100" />
              )}

              {historyError && (
                <p className="text-sm text-red-700">Failed to load learner history.</p>
              )}

              {history && !historyLoading && (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      variant="outline"
                      className={cn(
                        history.quiz_ready
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : "border-slate-200 bg-slate-100 text-slate-700"
                      )}
                    >
                      {history.quiz_ready
                        ? `Quiz Ready (${history.best_quiz_score}%)`
                        : history.best_quiz_score !== null
                          ? `Best Quiz: ${history.best_quiz_score}%`
                          : "No quiz attempts yet"}
                    </Badge>
                    {history.weak_skills.map((skill) => (
                      <Badge
                        key={skill}
                        variant="outline"
                        className="gap-1 border-amber-200 bg-amber-50 text-amber-700"
                      >
                        <AlertTriangle className="h-3.5 w-3.5" />
                        Needs work: {skill}
                      </Badge>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {Object.entries(SKILL_LABELS).map(([key, label]) => {
                      const avg = history.skill_averages[key];
                      return (
                        <div
                          key={key}
                          className="rounded-md border border-slate-200 bg-slate-50 p-2.5"
                        >
                          <p className="text-xs text-slate-500">{label}</p>
                          <p className="text-sm font-semibold tabular-nums text-slate-900">
                            {avg !== null && avg !== undefined ? `${avg} / 5` : "—"}
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  <div className="space-y-2 border-t border-slate-200 pt-3">
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Recent Lesson Remarks
                    </h4>
                    {history.logs.length === 0 ? (
                      <p className="text-sm text-slate-500">No lesson logs recorded yet.</p>
                    ) : (
                      <div className="space-y-2">
                        {history.logs.slice(0, 5).map((log) => (
                          <div
                            key={log.id}
                            className="rounded-md border border-slate-200 bg-white p-3 text-xs"
                          >
                            <div className="flex items-center justify-between text-slate-500">
                              <span>By {log.instructor_name}</span>
                              <span className="font-semibold text-slate-900 tabular-nums">
                                Overall {log.overall_rating}/5
                              </span>
                            </div>
                            {log.instructor_notes && (
                              <p className="mt-1 text-slate-700">{log.instructor_notes}</p>
                            )}
                            {log.next_lesson_focus && (
                              <p className="mt-1 text-slate-500">
                                Next focus: {log.next_lesson_focus}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
