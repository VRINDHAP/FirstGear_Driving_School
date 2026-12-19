"use client";

import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AlertCircle, CheckCircle2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useInstructorTimetable } from "@/features/instructor/hooks/use-instructor-timetable";
import { useSubmitLessonProgress } from "@/features/instructor/hooks/use-instructor-progress";
import { cn } from "@/lib/utils";

const SKILL_FIELDS = [
  { key: "steering_score", label: "Steering" },
  { key: "clutch_control_score", label: "Clutch Control" },
  { key: "gear_shifting_score", label: "Gear Shifting" },
  { key: "reverse_parking_score", label: "Reverse Parking" },
  { key: "hill_start_score", label: "Hill Start" },
  { key: "traffic_rules_score", label: "Traffic Rules" },
] as const;

const PRACTICE_TAGS = [
  "Steering",
  "Clutch & Bite Point",
  "Gear Shifting",
  "Reverse Parking",
  "Hill Start",
  "Traffic Signals",
  "Lane Discipline",
];

function ProgressNotesContent() {
  const searchParams = useSearchParams();
  const initialLessonId = searchParams.get("lessonId") || "";

  const { data: lessons = [], isLoading, isError, error, refetch } = useInstructorTimetable();
  const submitProgress = useSubmitLessonProgress();

  const pendingLessons = useMemo(
    () => lessons.filter((l) => l.status === "IN_PROGRESS" || l.status === "SCHEDULED"),
    [lessons]
  );

  const [selectedLessonId, setSelectedLessonId] = useState(initialLessonId);
  const activeLessonId =
    selectedLessonId || (pendingLessons[0]?.id ?? "");

  const [scores, setScores] = useState<Record<string, number>>({
    steering_score: 3,
    clutch_control_score: 3,
    gear_shifting_score: 3,
    reverse_parking_score: 3,
    hill_start_score: 3,
    traffic_rules_score: 3,
    overall_rating: 3,
  });
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [nextFocus, setNextFocus] = useState("");

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeLessonId) return;

    submitProgress.mutate(
      {
        lessonId: activeLessonId,
        payload: {
          steering_score: scores.steering_score,
          clutch_control_score: scores.clutch_control_score,
          gear_shifting_score: scores.gear_shifting_score,
          reverse_parking_score: scores.reverse_parking_score,
          hill_start_score: scores.hill_start_score,
          traffic_rules_score: scores.traffic_rules_score,
          overall_rating: scores.overall_rating,
          skills_practised: selectedTags,
          instructor_notes: notes.trim() || null,
          next_lesson_focus: nextFocus.trim() || null,
        },
      },
      {
        onSuccess: () => {
          setNotes("");
          setNextFocus("");
          setSelectedTags([]);
          setSelectedLessonId("");
        },
      }
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Post-Lesson Skill Notes
        </h1>
        <p className="text-sm text-slate-500">
          Rate core driving skills right after the lesson. Completing logs automatically updates course quota.
        </p>
      </div>

      {isLoading && (
        <div className="h-96 max-w-xl animate-pulse rounded-lg border border-slate-200 bg-white" />
      )}

      {isError && (
        <div className="flex max-w-xl flex-col gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error instanceof Error ? error.message : "Failed to load lessons."}</span>
          </div>
          <Button variant="outline" size="sm" onClick={() => void refetch()} className="gap-1.5 bg-white">
            <RefreshCw className="h-4 w-4" />
            Retry
          </Button>
        </div>
      )}

      {!isLoading && !isError && pendingLessons.length === 0 && (
        <Card className="max-w-xl border-slate-200 bg-white shadow-sm">
          <CardContent className="p-6 text-center text-sm text-slate-600">
            No scheduled or in-progress lessons waiting for skill notes.
          </CardContent>
        </Card>
      )}

      {!isLoading && !isError && pendingLessons.length > 0 && (
        <Card className="max-w-xl border-slate-200 bg-white shadow-sm">
          <CardHeader>
            <CardTitle className="text-base font-semibold text-slate-900">
              Lesson Evaluation
            </CardTitle>
            <CardDescription className="text-sm text-slate-500">
              1 = Needs heavy practice, 5 = Confident &amp; test-ready
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="space-y-1.5">
                <label htmlFor="lesson-select" className="text-xs font-medium text-slate-700">
                  Select Lesson
                </label>
                <select
                  id="lesson-select"
                  value={activeLessonId}
                  onChange={(e) => setSelectedLessonId(e.target.value)}
                  className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
                >
                  {pendingLessons.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.learner_name} • {l.vehicle_code} ({l.status})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-3">
                {SKILL_FIELDS.map(({ key, label }) => (
                  <div key={key} className="flex items-center justify-between gap-3">
                    <span className="text-sm font-medium text-slate-700">{label}</span>
                    <div className="flex gap-1.5">
                      {[1, 2, 3, 4, 5].map((val) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => setScores((s) => ({ ...s, [key]: val }))}
                          className={cn(
                            "h-9 w-9 rounded-md border text-sm font-medium tabular-nums transition-colors",
                            scores[key] === val
                              ? "border-blue-600 bg-blue-600 text-white"
                              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                          )}
                        >
                          {val}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}

                <div className="flex items-center justify-between gap-3 border-t border-slate-200 pt-3">
                  <span className="text-sm font-semibold text-slate-900">Overall Rating</span>
                  <div className="flex gap-1.5">
                    {[1, 2, 3, 4, 5].map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setScores((s) => ({ ...s, overall_rating: val }))}
                        className={cn(
                          "h-9 w-9 rounded-md border text-sm font-semibold tabular-nums transition-colors",
                          scores.overall_rating === val
                            ? "border-blue-600 bg-blue-600 text-white"
                            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                        )}
                      >
                        {val}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="text-xs font-medium text-slate-700">Skills Practised</span>
                <div className="flex flex-wrap gap-2">
                  {PRACTICE_TAGS.map((tag) => {
                    const active = selectedTags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleTag(tag)}
                        className={cn(
                          "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                          active
                            ? "border-blue-600 bg-blue-50 text-blue-700"
                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                        )}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="instructor-notes" className="text-xs font-medium text-slate-700">
                  Instructor Remarks
                </label>
                <textarea
                  id="instructor-notes"
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g., Clutch release improved, needs more practice on steep hill starts."
                  className="w-full rounded-md border border-slate-200 bg-white p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="next-focus" className="text-xs font-medium text-slate-700">
                  Next Lesson Focus
                </label>
                <input
                  id="next-focus"
                  type="text"
                  value={nextFocus}
                  onChange={(e) => setNextFocus(e.target.value)}
                  placeholder="e.g., Parallel & reverse parking"
                  className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
                />
              </div>

              {submitProgress.isError && (
                <div className="flex items-center gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{submitProgress.error.message}</span>
                </div>
              )}

              {submitProgress.isSuccess && (
                <div className="flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>
                    Progress saved &amp; lesson completed.
                    {submitProgress.data.lessons_remaining !== null &&
                      ` (${submitProgress.data.lessons_remaining} lessons remaining)`}
                  </span>
                </div>
              )}

              <Button
                type="submit"
                disabled={submitProgress.isPending || !activeLessonId}
                className="min-h-10 w-full bg-blue-600 text-white hover:bg-blue-700"
              >
                {submitProgress.isPending ? "Saving..." : "Complete Lesson & Save Notes"}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export default function InstructorProgressNotesPage() {
  return (
    <Suspense fallback={<div className="h-96 max-w-xl animate-pulse rounded-lg border border-slate-200 bg-white" />}>
      <ProgressNotesContent />
    </Suspense>
  );
}
