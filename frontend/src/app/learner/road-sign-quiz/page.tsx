"use client";

import { useState } from "react";
import {
  useQuizAttempts,
  useQuizQuestions,
  useSubmitQuiz,
} from "@/features/learner/hooks/use-learner-quiz";
import type { QuizSubmitResponse } from "@/features/learner/types";

export default function LearnerRoadSignQuizPage() {
  const {
    data: questions,
    isLoading,
    isError,
    refetch,
  } = useQuizQuestions();
  const { data: attemptsData } = useQuizAttempts();
  const submitQuiz = useSubmitQuiz();

  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<QuizSubmitResponse | null>(null);
  const [startedAt] = useState(() => Date.now());

  const handleSelect = (questionId: string, option: string) => {
    setAnswers((prev) => ({ ...prev, [questionId]: option }));
  };

  const handleSubmit = async () => {
    if (!questions || questions.length === 0) return;
    const payload = questions.map((q) => ({
      question_id: q.id,
      selected_option: answers[q.id] || "",
    }));
    const durationSeconds = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
    const res = await submitQuiz.mutateAsync({
      answers: payload,
      duration_seconds: durationSeconds,
    });
    setResult(res);
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-56 animate-pulse rounded bg-slate-200" />
        <div className="h-44 animate-pulse rounded-lg border border-slate-200 bg-white" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        <p className="font-medium">Could not load quiz questions.</p>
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
    <div className="max-w-2xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Road Signs Practice Quiz
          </h1>
          <p className="text-sm text-slate-500">
            Score 80% or higher to earn the RTO Test Ready badge.
          </p>
        </div>
        {attemptsData?.is_test_ready && (
          <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
            TEST_READY
          </span>
        )}
      </div>

      {result && (
        <div
          className={`rounded-lg border p-4 text-sm ${
            result.attempt.passed
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-amber-200 bg-amber-50 text-amber-800"
          }`}
        >
          <p className="font-semibold tabular-nums">
            Score: {result.attempt.correct_answers} /{" "}
            {result.attempt.total_questions} ({result.attempt.score_percent}%)
          </p>
          <p className="mt-1 text-xs">
            {result.attempt.passed
              ? "Great job! You passed this practice quiz."
              : "Keep practicing — aim for 80% or above."}
          </p>
        </div>
      )}

      {!questions || questions.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white p-8 text-center shadow-sm">
          <p className="text-sm text-slate-500">No active quiz questions yet.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {questions.map((q, idx) => {
            const feedbackItem = result?.feedback.find(
              (f) => f.question_id === q.id
            );
            const options = [
              { key: "A", text: q.option_a },
              { key: "B", text: q.option_b },
              { key: "C", text: q.option_c },
              { key: "D", text: q.option_d },
            ];
            return (
              <div
                key={q.id}
                className="space-y-3 rounded-lg border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-semibold text-slate-900">
                    {idx + 1}. {q.question_text}
                  </p>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                    {q.category}
                  </span>
                </div>

                <div className="grid gap-2">
                  {options.map((opt) => {
                    const selected = answers[q.id] === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => handleSelect(q.id, opt.key)}
                        className={`min-h-11 rounded-md border px-3 py-2 text-left text-sm transition ${
                          selected
                            ? "border-blue-600 bg-blue-50 text-blue-900"
                            : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                        }`}
                      >
                        <span className="mr-2 font-semibold">{opt.key}.</span>
                        {opt.text}
                      </button>
                    );
                  })}
                </div>

                {feedbackItem && (
                  <p
                    className={`rounded-md px-3 py-2 text-xs ${
                      feedbackItem.is_correct
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-red-50 text-red-700"
                    }`}
                  >
                    {feedbackItem.is_correct
                      ? "Correct!"
                      : `Correct answer: ${feedbackItem.correct_option}.`}
                    {feedbackItem.explanation ? ` ${feedbackItem.explanation}` : ""}
                  </p>
                )}
              </div>
            );
          })}

          <button
            type="button"
            disabled={submitQuiz.isPending}
            onClick={handleSubmit}
            className="inline-flex min-h-11 items-center justify-center rounded-md bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {submitQuiz.isPending ? "Submitting..." : "Submit Quiz"}
          </button>
        </div>
      )}
    </div>
  );
}
