"use client";

// Post-lesson notes — designed to take under 20 seconds on a phone.
//
// How it works:
//   1. Pick the lesson (cards). Only lessons that are running, or whose start window has
//      opened, are listed — you cannot rate a lesson that has not happened yet.
//   2. Tap a 1–5 score for each skill that was PRACTISED. Skills left untouched are saved as
//      "not practised" and ignored in every average (so they never drag a score down).
//   3. The overall rating is calculated for you (rounded average of the rated skills).
//   4. Saving completes the lesson, counts it against the learner's course and notifies the
//      learner/parent — all done by the server in one step.
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { LessonStatusBadge } from "@/features/instructor/components/status-badge";
import { PageHeader } from "@/features/instructor/components/page-header";
import { EmptyCard, ErrorCard, InlineError, LoadingCards } from "@/features/instructor/components/state-views";
import { useSubmitLessonProgress } from "@/features/instructor/hooks/use-instructor-progress";
import { useNotesPendingLessons } from "@/features/instructor/hooks/use-instructor-timetable";
import type { LessonProgressResponse, SkillKey } from "@/features/instructor/types";
import { formatIstTime } from "@/features/instructor/utils";
import { cn } from "@/lib/utils";

const SKILLS: { key: SkillKey; label: string }[] = [
  { key: "steering_score", label: "Steering" },
  { key: "clutch_control_score", label: "Clutch Control" },
  { key: "gear_shifting_score", label: "Gear Shifting" },
  { key: "reverse_parking_score", label: "Reverse Parking" },
  { key: "hill_start_score", label: "Hill Start" },
  { key: "traffic_rules_score", label: "Traffic Rules" },
];

const SCORE_MEANING: Record<number, string> = {
  1: "Needs a lot of practice",
  2: "Struggling",
  3: "Getting there",
  4: "Good",
  5: "Confident",
};

type Scores = Partial<Record<SkillKey, number>>;

function ProgressNotesContent() {
  const paramLessonId = useSearchParams().get("lessonId");
  const { data: lessons = [], isLoading, isError, error, refetch } = useNotesPendingLessons();
  const submit = useSubmitLessonProgress();

  const [pickedId, setPickedId] = useState<string | null>(null);
  const [scores, setScores] = useState<Scores>({});
  const [remarks, setRemarks] = useState("");
  const [nextFocus, setNextFocus] = useState("");
  const [result, setResult] = useState<LessonProgressResponse | null>(null);

  // Active lesson: the one tapped, else the one linked from another page, else the first waiting.
  const active =
    lessons.find((l) => l.id === pickedId) ?? lessons.find((l) => l.id === paramLessonId) ?? lessons[0];

  // Overall rating shown live — the server recomputes it with the same formula.
  const ratedValues = Object.values(scores);
  const overall = ratedValues.length
    ? Math.round(ratedValues.reduce((sum, v) => sum + v, 0) / ratedValues.length)
    : null;

  /** Tap a score to set it; tap the same score again to clear it ("not practised"). */
  const toggleScore = (key: SkillKey, value: number) =>
    setScores((prev) => {
      const next = { ...prev };
      if (prev[key] === value) delete next[key];
      else next[key] = value;
      return next;
    });

  const pickLesson = (id: string) => {
    setPickedId(id);
    setResult(null);
    submit.reset();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!active || ratedValues.length === 0) return;

    submit.mutate(
      {
        lessonId: active.id,
        payload: {
          ...scores,
          instructor_notes: remarks.trim() || null,
          next_lesson_focus: nextFocus.trim() || null,
        },
      },
      {
        onSuccess: (data) => {
          setResult(data);
          setScores({});
          setRemarks("");
          setNextFocus("");
          setPickedId(null);
        },
      }
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Lesson Notes"
        subtitle="Rate the skills you practised. Saving completes the lesson."
      />

      {result && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-emerald-800"
        >
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
          <div className="text-sm">
            <p className="font-semibold">Lesson completed — overall {result.overall_rating}/5</p>
            {result.lessons_remaining !== null && (
              <p>
                {result.course_completed
                  ? "This was the learner's final lesson — course complete."
                  : `${result.lessons_remaining} lesson(s) left in the learner's course.`}
              </p>
            )}
          </div>
        </div>
      )}

      {isLoading && <LoadingCards count={2} height="h-40" />}

      {isError && (
        <ErrorCard
          message={error instanceof Error ? error.message : "Could not load your lessons."}
          onRetry={() => void refetch()}
        />
      )}

      {!isLoading && !isError && lessons.length === 0 && (
        <EmptyCard message="No lessons are waiting for notes." hint="Lessons appear here once they start." />
      )}

      {active && (
        <form onSubmit={handleSubmit} className="max-w-2xl space-y-5">
          {/* Step 1 — choose the lesson */}
          <section className="space-y-2" aria-label="Choose lesson">
            <h2 className="text-sm font-semibold text-slate-700">1. Lesson</h2>
            <div className="grid gap-2">
              {lessons.map((lesson) => (
                <button
                  key={lesson.id}
                  type="button"
                  onClick={() => pickLesson(lesson.id)}
                  aria-pressed={lesson.id === active.id}
                  className={cn(
                    "flex min-h-14 items-center justify-between gap-3 rounded-lg border bg-white p-3 text-left transition-colors",
                    lesson.id === active.id
                      ? "border-blue-600 ring-2 ring-blue-600"
                      : "border-slate-200 hover:bg-slate-50"
                  )}
                >
                  <span>
                    <span className="block text-base font-semibold text-slate-900">{lesson.learner_name}</span>
                    <span className="block text-xs tabular-nums text-slate-500">
                      {formatIstTime(lesson.start_time)} · {lesson.vehicle_code}
                    </span>
                  </span>
                  <LessonStatusBadge status={lesson.status} />
                </button>
              ))}
            </div>
          </section>

          {/* Step 2 — rate skills */}
          <Card className="border-slate-200 bg-white shadow-sm">
            <CardContent className="space-y-4 p-5">
              <div>
                <h2 className="text-sm font-semibold text-slate-700">2. Rate skills practised</h2>
                <p className="text-xs text-slate-500">
                  1 = needs practice · 5 = confident. Leave a skill untouched if it was not practised.
                </p>
              </div>

              {SKILLS.map(({ key, label }) => {
                const value = scores[key];
                return (
                  <div key={key} className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-base font-medium text-slate-900">{label}</span>
                      <span className="text-xs text-slate-500">
                        {value ? SCORE_MEANING[value] : "Not practised"}
                      </span>
                    </div>
                    <div className="grid grid-cols-5 gap-2" role="group" aria-label={`${label} score`}>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => toggleScore(key, n)}
                          aria-pressed={value === n}
                          className={cn(
                            "min-h-12 rounded-md border text-base font-semibold tabular-nums transition-colors",
                            value === n
                              ? "border-blue-600 bg-blue-600 text-white"
                              : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                          )}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}

              <div className="flex items-center justify-between rounded-md bg-slate-50 px-4 py-3">
                <span className="text-sm font-semibold text-slate-700">Overall (automatic)</span>
                <span className="text-2xl font-bold tabular-nums text-slate-900">
                  {overall ? `${overall}/5` : "—"}
                </span>
              </div>
            </CardContent>
          </Card>

          {/* Step 3 — remarks */}
          <Card className="border-slate-200 bg-white shadow-sm">
            <CardContent className="space-y-4 p-5">
              <h2 className="text-sm font-semibold text-slate-700">3. Remarks (optional)</h2>
              <div className="space-y-1.5">
                <label htmlFor="remarks" className="text-xs font-medium text-slate-700">
                  What happened in this lesson?
                </label>
                <textarea
                  id="remarks"
                  rows={3}
                  maxLength={1000}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="e.g. Clutch release is smoother. Still stalls on steep hill starts."
                  className="w-full rounded-md border border-slate-300 bg-white p-3 text-base text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="next-focus" className="text-xs font-medium text-slate-700">
                  Focus for the next lesson
                </label>
                <input
                  id="next-focus"
                  type="text"
                  maxLength={300}
                  value={nextFocus}
                  onChange={(e) => setNextFocus(e.target.value)}
                  placeholder="e.g. Reverse parking"
                  className="h-12 w-full rounded-md border border-slate-300 bg-white px-3 text-base text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
                />
              </div>
            </CardContent>
          </Card>

          {submit.isError && <InlineError message={submit.error.message} />}

          <Button
            type="submit"
            disabled={submit.isPending || ratedValues.length === 0}
            className="min-h-12 w-full bg-blue-600 text-base text-white hover:bg-blue-700"
          >
            {submit.isPending ? "Saving..." : "Complete Lesson & Save"}
          </Button>
          {ratedValues.length === 0 && (
            <p className="text-center text-xs text-slate-500">Rate at least one skill to save.</p>
          )}
        </form>
      )}
    </div>
  );
}

// useSearchParams() must sit inside a Suspense boundary in the Next.js App Router.
export default function InstructorProgressNotesPage() {
  return (
    <Suspense fallback={<LoadingCards count={2} height="h-40" />}>
      <ProgressNotesContent />
    </Suspense>
  );
}
