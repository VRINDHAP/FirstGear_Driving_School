"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, RefreshCw } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { parentApi } from "@/features/parent/api";
import { useParentChildren } from "@/features/parent/hooks/use-parent-children";
import type { ParentProgressResponse } from "@/features/parent/types";

function formatDate(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function SkillRow({ label, score }: { label: string; score: number | null }) {
  const percent = score ? Math.min(100, Math.max(0, (score / 5) * 100)) : 0;
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs text-slate-600">
        <span>{label}</span>
        <span className="tabular-nums font-medium text-slate-800">
          {score ? `${score}/5` : "—"}
        </span>
      </div>
      <div className="h-2 w-full rounded-full bg-slate-100">
        <div
          className="h-2 rounded-full bg-blue-600"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}

export default function ParentProgressPage() {
  const { data: childrenList } = useParentChildren();
  const [selectedChildId, setSelectedChildId] = useState("");
  const [data, setData] = useState<ParentProgressResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  const loadProgress = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      const response = await parentApi.getProgress(selectedChildId);
      setData(response.data);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Could not load progress."
      );
    } finally {
      setIsLoading(false);
    }
  }, [selectedChildId]);

  useEffect(() => {
    void loadProgress();
  }, [loadProgress]);

  const summary = data?.summary;
  const feedback = data?.feedback || [];
  const quizAttempts = data?.quiz_attempts || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Progress &amp; Quiz
          </h1>
          <p className="text-sm text-slate-500">
            Completed lessons, instructor feedback notes, skill ratings, and road-sign quiz attempts.
          </p>
        </div>

        {(childrenList?.length || 0) > 1 && (
          <select
            value={selectedChildId}
            onChange={(e) => setSelectedChildId(e.target.value)}
            aria-label="Select child"
            className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-700 focus:border-blue-600 focus:outline-none"
          >
            <option value="">All Linked Children</option>
            {childrenList?.map((child) => (
              <option key={child.learner_id} value={child.learner_id}>
                {child.full_name}
              </option>
            ))}
          </select>
        )}
      </div>

      {errorMessage !== "" && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void loadProgress()}
            className="gap-1.5 bg-white"
          >
            <RefreshCw className="h-4 w-4" />
            Retry
          </Button>
        </div>
      )}

      {/* Progress Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-slate-200 bg-white shadow-sm">
          <CardHeader>
            <CardDescription className="text-slate-500">Lessons Completed</CardDescription>
            <CardTitle className="text-2xl tabular-nums text-slate-900">
              {isLoading
                ? "..."
                : `${summary?.lessons_completed ?? 0}/${summary?.total_lessons ?? 0}`}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card className="border-slate-200 bg-white shadow-sm">
          <CardHeader>
            <CardDescription className="text-slate-500">Lessons Remaining</CardDescription>
            <CardTitle className="text-2xl tabular-nums text-slate-900">
              {isLoading ? "..." : summary?.lessons_remaining ?? 0}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card className="border-slate-200 bg-white shadow-sm">
          <CardHeader>
            <CardDescription className="text-slate-500">Average Rating</CardDescription>
            <CardTitle className="text-2xl tabular-nums text-blue-700">
              {isLoading
                ? "..."
                : summary && summary.total_feedback_entries > 0
                  ? `${summary.average_rating}/5`
                  : "—"}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card className="border-slate-200 bg-white shadow-sm">
          <CardHeader>
            <CardDescription className="text-slate-500">Best Quiz Score</CardDescription>
            <CardTitle className="text-2xl tabular-nums text-emerald-700">
              {isLoading
                ? "..."
                : summary?.quiz_best_score !== null && summary?.quiz_best_score !== undefined
                  ? `${summary.quiz_best_score}%`
                  : "—"}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Instructor Feedback List */}
      <Card className="border-slate-200 bg-white shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg text-slate-900">Instructor Feedback</CardTitle>
          <CardDescription className="text-slate-500">
            Skill scores and remarks submitted after each lesson.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {isLoading ? (
            <p className="py-4 text-sm text-slate-500">Loading feedback...</p>
          ) : feedback.length === 0 ? (
            <p className="py-4 text-sm text-slate-500">
              No instructor feedback has been recorded yet.
            </p>
          ) : (
            feedback.map((entry) => (
              <div
                key={entry.id}
                className="space-y-4 rounded-md border border-slate-200 bg-slate-50 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-medium text-slate-900">
                      {entry.learner_name} — {formatDate(entry.lesson_date)}
                    </p>
                    <p className="text-xs text-slate-500">
                      Instructor: {entry.instructor_name} • {entry.lesson_kind}
                    </p>
                  </div>
                  <Badge className="border-blue-200 bg-blue-50 text-blue-700">
                    Overall {entry.overall_rating}/5
                  </Badge>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <SkillRow label="Steering" score={entry.steering_score} />
                  <SkillRow label="Clutch Control" score={entry.clutch_control_score} />
                  <SkillRow label="Gear Shifting" score={entry.gear_shifting_score} />
                  <SkillRow label="Reverse Parking" score={entry.reverse_parking_score} />
                  <SkillRow label="Hill Start" score={entry.hill_start_score} />
                  <SkillRow label="Traffic Rules" score={entry.traffic_rules_score} />
                </div>

                {entry.instructor_notes && (
                  <p className="text-sm text-slate-700">
                    <span className="font-medium text-slate-900">Notes: </span>
                    {entry.instructor_notes}
                  </p>
                )}

                {entry.next_lesson_focus && (
                  <p className="text-sm text-slate-700">
                    <span className="font-medium text-slate-900">Next Focus: </span>
                    {entry.next_lesson_focus}
                  </p>
                )}
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* Road-Sign Quiz Attempts */}
      <Card className="border-slate-200 bg-white shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg text-slate-900">Road-Sign Quiz Attempts</CardTitle>
          <CardDescription className="text-slate-500">
            Mock RTO theory test attempts completed by your child.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="py-4 text-sm text-slate-500">Loading quiz attempts...</p>
          ) : quizAttempts.length === 0 ? (
            <p className="py-4 text-sm text-slate-500">No quiz attempts recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-4 font-medium">Date</th>
                    <th className="py-2 pr-4 text-right font-medium">Correct</th>
                    <th className="py-2 pr-4 text-right font-medium">Score</th>
                    <th className="py-2 font-medium">Result</th>
                  </tr>
                </thead>
                <tbody>
                  {quizAttempts.map((attempt) => (
                    <tr key={attempt.id} className="border-b border-slate-100">
                      <td className="py-3 pr-4 tabular-nums text-slate-700">
                        {formatDate(attempt.attempted_at)}
                      </td>
                      <td className="py-3 pr-4 text-right tabular-nums text-slate-700">
                        {attempt.correct_answers}/{attempt.total_questions}
                      </td>
                      <td className="py-3 pr-4 text-right tabular-nums font-medium text-slate-900">
                        {attempt.score_percent}%
                      </td>
                      <td className="py-3">
                        <Badge
                          className={
                            attempt.passed
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : "border-amber-200 bg-amber-50 text-amber-700"
                          }
                        >
                          {attempt.passed ? "PASSED" : "PRACTICE"}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
