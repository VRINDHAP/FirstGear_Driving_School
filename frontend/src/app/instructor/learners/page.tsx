"use client";

// Learner lookup. Any instructor can open any learner's history — essential when you cover
// for a colleague and need to know what was practised, what is weak and who is quiz-ready.
import { useEffect, useState } from "react";
import { AlertTriangle, Phone, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/features/instructor/components/page-header";
import { EmptyCard, ErrorCard, LoadingCards } from "@/features/instructor/components/state-views";
import {
  useInstructorLearnerHistory,
  useInstructorLearners,
} from "@/features/instructor/hooks/use-instructor-learners";
import type { SkillKey } from "@/features/instructor/types";
import { formatIstDate } from "@/features/instructor/utils";
import { cn } from "@/lib/utils";

const SKILLS: { key: SkillKey; label: string }[] = [
  { key: "steering_score", label: "Steering" },
  { key: "clutch_control_score", label: "Clutch Control" },
  { key: "gear_shifting_score", label: "Gear Shifting" },
  { key: "reverse_parking_score", label: "Reverse Parking" },
  { key: "hill_start_score", label: "Hill Start" },
  { key: "traffic_rules_score", label: "Traffic Rules" },
];

/** Delays a fast-changing value so we search once typing pauses, not on every keystroke. */
function useDebounced<T>(value: T, delayMs = 350): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}

/** Bar colour follows the plan palette: amber = weak (<3), emerald = strong (>=4), blue = in between. */
function barColour(avg: number): string {
  if (avg < 3) return "bg-amber-500";
  if (avg >= 4) return "bg-emerald-500";
  return "bg-blue-600";
}

export default function InstructorLearnersPage() {
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const debouncedSearch = useDebounced(search);

  const { data: learners = [], isLoading, isError, error, refetch } = useInstructorLearners(debouncedSearch);
  const history = useInstructorLearnerHistory(selectedId);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Learners"
        subtitle="Search a learner to see their skills, weak spots and past remarks."
      />

      <div className="relative max-w-xl">
        <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name or phone number"
          aria-label="Search learners"
          className="h-12 w-full rounded-md border border-slate-300 bg-white pl-10 pr-3 text-base text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
        />
      </div>

      {isLoading && <LoadingCards count={3} height="h-20" />}

      {isError && (
        <ErrorCard
          message={error instanceof Error ? error.message : "Could not load learners."}
          onRetry={() => void refetch()}
        />
      )}

      {!isLoading && !isError && (
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Left: learner list */}
          <section className="space-y-3" aria-label="Learner list">
            {learners.length === 0 ? (
              <EmptyCard message="No learners found." hint="Try a different name or phone number." />
            ) : (
              learners.map((learner) => (
                <button
                  key={learner.learner_id}
                  type="button"
                  onClick={() => setSelectedId(learner.learner_id)}
                  aria-pressed={selectedId === learner.learner_id}
                  className={cn(
                    "flex w-full items-center justify-between gap-3 rounded-lg border bg-white p-4 text-left shadow-sm transition-colors",
                    selectedId === learner.learner_id
                      ? "border-blue-600 ring-2 ring-blue-600"
                      : "border-slate-200 hover:bg-slate-50"
                  )}
                >
                  <span>
                    <span className="block text-base font-semibold text-slate-900">{learner.full_name}</span>
                    <span className="block text-xs text-slate-500">{learner.course_name}</span>
                    <span className="block text-xs tabular-nums text-slate-500">
                      {learner.lessons_completed} done · {learner.lessons_remaining} left
                    </span>
                  </span>
                  {learner.latest_rating !== null && (
                    <Badge variant="outline" className="border-slate-200 bg-slate-100 px-3 py-1 tabular-nums text-slate-700">
                      Last {learner.latest_rating}/5
                    </Badge>
                  )}
                </button>
              ))
            )}
          </section>

          {/* Right: selected learner detail */}
          <section aria-label="Learner detail">
            {!selectedId && (
              <EmptyCard message="Select a learner" hint="Their progress appears here." />
            )}

            {selectedId && history.isLoading && <LoadingCards count={2} height="h-40" />}

            {selectedId && history.isError && (
              <ErrorCard
                message={history.error instanceof Error ? history.error.message : "Could not load history."}
                onRetry={() => void history.refetch()}
              />
            )}

            {history.data && selectedId && (
              <div className="space-y-4">
                <Card className="border-slate-200 bg-white shadow-sm">
                  <CardContent className="space-y-3 p-5">
                    <div>
                      <h2 className="text-xl font-semibold text-slate-900">{history.data.full_name}</h2>
                      <p className="text-sm text-slate-600">{history.data.course_name}</p>
                      <a
                        href={`tel:${history.data.phone}`}
                        className="mt-1 inline-flex items-center gap-1.5 text-sm tabular-nums text-blue-600 hover:underline"
                      >
                        <Phone className="h-4 w-4" />
                        {history.data.phone}
                      </a>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Badge
                        variant="outline"
                        className={cn(
                          "px-3 py-1 text-xs font-semibold",
                          history.data.quiz_ready
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : "border-slate-200 bg-slate-100 text-slate-700"
                        )}
                      >
                        {history.data.quiz_ready
                          ? "Ready for learner's test"
                          : history.data.best_quiz_score !== null
                            ? `Quiz best ${history.data.best_quiz_score}% — not ready yet`
                            : "No quiz attempts yet"}
                      </Badge>
                      <Badge variant="outline" className="border-slate-200 bg-slate-100 px-3 py-1 text-xs font-semibold tabular-nums text-slate-700">
                        {history.data.lessons_completed} done · {history.data.lessons_remaining} left
                      </Badge>
                    </div>

                    {history.data.weak_skills.length > 0 && (
                      <div className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>
                          <strong>Focus on:</strong> {history.data.weak_skills.join(", ")}
                        </span>
                      </div>
                    )}
                  </CardContent>
                </Card>

                <Card className="border-slate-200 bg-white shadow-sm">
                  <CardContent className="space-y-3 p-5">
                    <h3 className="text-sm font-semibold text-slate-700">Skill averages</h3>
                    {SKILLS.map(({ key, label }) => {
                      const avg = history.data.skill_averages[key];
                      return (
                        <div key={key} className="space-y-1">
                          <div className="flex items-center justify-between text-sm">
                            <span className="font-medium text-slate-900">{label}</span>
                            <span className="tabular-nums text-slate-600">
                              {avg !== null ? `${avg.toFixed(1)} / 5` : "Not rated yet"}
                            </span>
                          </div>
                          <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                            {avg !== null && (
                              <div
                                className={cn("h-full rounded-full", barColour(avg))}
                                style={{ width: `${(avg / 5) * 100}%` }}
                              />
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </CardContent>
                </Card>

                <Card className="border-slate-200 bg-white shadow-sm">
                  <CardContent className="space-y-3 p-5">
                    <h3 className="text-sm font-semibold text-slate-700">Recent lessons</h3>
                    {history.data.logs.length === 0 ? (
                      <p className="text-sm text-slate-500">No lessons have been logged yet.</p>
                    ) : (
                      history.data.logs.slice(0, 5).map((log) => (
                        <div key={log.id} className="rounded-md border border-slate-200 p-3 text-sm">
                          <div className="flex items-center justify-between text-xs text-slate-500">
                            <span>
                              {formatIstDate(log.created_at)} · {log.instructor_name}
                            </span>
                            <span className="text-base font-bold tabular-nums text-slate-900">
                              {log.overall_rating}/5
                            </span>
                          </div>
                          {log.instructor_notes && <p className="mt-1 text-slate-800">{log.instructor_notes}</p>}
                          {log.next_lesson_focus && (
                            <p className="mt-1 text-xs text-slate-500">Next focus: {log.next_lesson_focus}</p>
                          )}
                        </div>
                      ))
                    )}
                  </CardContent>
                </Card>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
