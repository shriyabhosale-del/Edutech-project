import { useCallback, useEffect, useState } from 'react';
import {
  Atom,
  Award,
  Calculator,
  CheckCircle2,
  Clock,
  FlaskConical,
  Play,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import type {
  AssessmentMode,
  AssessmentSummary,
  AttemptRecord,
  StudentQuestion,
  Subject,
  WrongAnswerItem,
} from '../../types';

interface AssessmentRunnerProps {
  mode: AssessmentMode;
  onAttemptCompleted?: () => void;
}

const SUBJECT_STYLES: Record<
  Subject,
  { accent: string; bg: string; icon: React.ReactNode }
> = {
  Physics: {
    accent: 'from-purple-700 to-purple-500',
    bg: 'bg-purple-50 border-purple-200 text-purple-800',
    icon: <Atom className="h-5 w-5" />,
  },
  Chemistry: {
    accent: 'from-rose-600 to-rose-400',
    bg: 'bg-rose-50 border-rose-200 text-rose-800',
    icon: <FlaskConical className="h-5 w-5" />,
  },
  Mathematics: {
    accent: 'from-orange-600 to-orange-400',
    bg: 'bg-orange-50 border-orange-200 text-orange-800',
    icon: <Calculator className="h-5 w-5" />,
  },
};

export function AssessmentRunner({ mode, onAttemptCompleted }: AssessmentRunnerProps) {
  const [assessments, setAssessments] = useState<AssessmentSummary[]>([]);
  const [history, setHistory] = useState<AttemptRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeAssessment, setActiveAssessment] = useState<AssessmentSummary | null>(null);
  const [questions, setQuestions] = useState<StudentQuestion[]>([]);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{
    attempt: AttemptRecord;
    wrongAnswers: WrongAnswerItem[];
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadAssessmentsAndHistory = useCallback(async () => {
    setLoading(true);
    try {
      const [listRes, histRes] = await Promise.all([
        apiRequest<{ assessments: AssessmentSummary[] }>('/assessments'),
        apiRequest<{ attempts: AttemptRecord[] }>(`/attempts?mode=${mode}`),
      ]);
      setAssessments(listRes.assessments.filter((a) => a.mode === mode));
      setHistory(histRes.attempts);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load assessments.');
    } finally {
      setLoading(false);
    }
  }, [mode]);

  useEffect(() => {
    setActiveAssessment(null);
    setQuestions([]);
    setResult(null);
    loadAssessmentsAndHistory();
  }, [loadAssessmentsAndHistory]);

  const startAssessment = async (summary: AssessmentSummary) => {
    setError(null);
    setResult(null);
    setSelectedAnswers({});
    try {
      const data = await apiRequest<{
        assessment: AssessmentSummary;
        questions: StudentQuestion[];
      }>(`/assessments/${summary.id}`);
      setActiveAssessment(data.assessment);
      setQuestions(data.questions);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start assessment.');
    }
  };

  const handleSubmit = async () => {
    if (!activeAssessment) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await apiRequest<{
        attempt: AttemptRecord;
        wrongAnswers: WrongAnswerItem[];
      }>('/attempts/submit', {
        method: 'POST',
        body: JSON.stringify({
          assessmentId: activeAssessment.id,
          questionIds: questions.map((q) => q.id),
          selectedAnswers,
        }),
      });
      setResult(res);
      await loadAssessmentsAndHistory();
      onAttemptCompleted?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit assessment.');
    } finally {
      setSubmitting(false);
    }
  };

  const answeredCount = Object.keys(selectedAnswers).length;

  // View 3: Score & Wrong-Answer Review
  if (result && activeAssessment) {
    const passed = result.attempt.score >= 70;
    return (
      <div className="space-y-6">
        <div className="rounded-2xl border border-rose-200/80 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div
                className={`flex h-14 w-14 items-center justify-center rounded-2xl text-white shadow-sm ${
                  passed
                    ? 'bg-gradient-to-br from-purple-700 to-purple-500'
                    : 'bg-gradient-to-br from-rose-600 to-orange-500'
                }`}
              >
                <Award className="h-7 w-7" />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-purple-700">
                  {activeAssessment.subject} • {mode === 'quiz' ? 'Quiz Result' : 'Practice Result'}
                </p>
                <h2 className="text-2xl font-extrabold text-[#1F1629]">
                  Final Score: {result.attempt.score}%
                </h2>
                <p className="text-sm text-[#6B5A6E]">
                  You answered {result.attempt.correct_count} out of{' '}
                  {result.attempt.total_questions} questions correctly.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => startAssessment(activeAssessment)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-purple-200 bg-purple-50 px-4 py-2.5 text-sm font-semibold text-purple-800 hover:bg-purple-100 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Retake (New Random Order)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setResult(null);
                  setActiveAssessment(null);
                }}
                className="rounded-xl bg-gradient-to-r from-purple-700 to-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:opacity-95 cursor-pointer"
              >
                Back to Subjects
              </button>
            </div>
          </div>
        </div>

        {/* Wrong-Answer Review */}
        <div className="rounded-2xl border border-rose-200/80 bg-white p-6 shadow-sm">
          <h3 className="text-lg font-bold text-[#1F1629]">
            Wrong-Answer Review ({result.wrongAnswers.length})
          </h3>
          {result.wrongAnswers.length === 0 ? (
            <div className="mt-4 flex items-center gap-3 rounded-xl border border-purple-200 bg-purple-50 p-4 text-sm font-semibold text-purple-900">
              <CheckCircle2 className="h-5 w-5 text-purple-700" />
              <span>Perfect score! You answered every question correctly.</span>
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              {result.wrongAnswers.map((item, idx) => (
                <div
                  key={item.questionId}
                  className="rounded-xl border border-rose-200 bg-[#FEFAFC] p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-bold text-[#1F1629]">
                      {idx + 1}. {item.prompt}
                    </p>
                    <span className="shrink-0 rounded-full bg-orange-100 px-2.5 py-0.5 text-[11px] font-semibold text-orange-800">
                      {item.concept}
                    </span>
                  </div>

                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    <div className="flex items-center gap-2 rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-900">
                      <XCircle className="h-4 w-4 shrink-0 text-rose-600" />
                      <span>
                        <strong>Your answer:</strong>{' '}
                        {item.selectedIndex !== null
                          ? item.options[item.selectedIndex]
                          : 'Unanswered'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 rounded-lg border border-purple-300 bg-purple-50 px-3 py-2 text-xs text-purple-900">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-purple-700" />
                      <span>
                        <strong>Correct answer:</strong> {item.options[item.correctIndex]}
                      </span>
                    </div>
                  </div>

                  <p className="mt-2.5 rounded-lg bg-orange-50/70 px-3 py-2 text-xs text-[#47384B]">
                    <strong className="text-orange-800">Explanation:</strong> {item.explanation}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // View 2: Active MCQ Assessment Runner
  if (activeAssessment && questions.length > 0) {
    const progressPct = Math.round((answeredCount / questions.length) * 100);
    return (
      <div className="space-y-5">
        <div className="sticky top-[110px] z-20 rounded-2xl border border-rose-200/80 bg-white/95 p-4 shadow-sm backdrop-blur-md">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-purple-700">
                {activeAssessment.subject} • 10th Grade
              </p>
              <h2 className="text-lg font-extrabold text-[#1F1629]">
                {activeAssessment.title}
              </h2>
            </div>
            <div className="flex items-center gap-3">
              <span className="rounded-full bg-purple-100 px-3 py-1 text-xs font-bold text-purple-800">
                {answeredCount} / {questions.length} Answered
              </span>
              <button
                type="button"
                onClick={() => {
                  setActiveAssessment(null);
                  setQuestions([]);
                }}
                className="rounded-xl border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer"
              >
                Exit
              </button>
            </div>
          </div>

          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-rose-100">
            <div
              className="h-full rounded-full bg-gradient-to-r from-purple-700 via-rose-500 to-orange-500 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs font-semibold text-rose-800">
            {error}
          </div>
        )}

        <div className="space-y-4">
          {questions.map((q, idx) => (
            <div
              key={q.id}
              className="rounded-2xl border border-rose-200/80 bg-white p-5 shadow-xs"
            >
              <p className="text-sm font-bold text-[#1F1629]">
                <span className="mr-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-purple-100 text-xs font-bold text-purple-800">
                  {idx + 1}
                </span>
                {q.prompt}
              </p>

              <div className="mt-3.5 grid gap-2.5 sm:grid-cols-2">
                {q.options.map((opt, optIdx) => {
                  const chosen = selectedAnswers[q.id] === optIdx;
                  return (
                    <button
                      key={optIdx}
                      type="button"
                      onClick={() =>
                        setSelectedAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
                      }
                      className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm transition cursor-pointer ${
                        chosen
                          ? 'border-purple-700 bg-purple-50 font-semibold text-purple-950 ring-2 ring-purple-600/20'
                          : 'border-rose-100 bg-[#FDF9FB] text-[#1F1629] hover:border-rose-300 hover:bg-rose-50/40'
                      }`}
                    >
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${
                          chosen
                            ? 'border-purple-700 bg-purple-700 text-white'
                            : 'border-rose-200 bg-white text-[#6B5A6E]'
                        }`}
                      >
                        {String.fromCharCode(65 + optIdx)}
                      </span>
                      <span>{opt}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-rose-200/80 bg-white p-5 shadow-sm">
          <p className="text-sm text-[#6B5A6E]">
            {answeredCount < questions.length
              ? `${questions.length - answeredCount} question(s) unanswered. You can still submit anytime.`
              : 'All 20 questions answered! Ready to submit.'}
          </p>
          <button
            type="button"
            disabled={submitting}
            onClick={handleSubmit}
            className="rounded-xl bg-gradient-to-r from-purple-700 via-rose-600 to-orange-500 px-6 py-3 text-sm font-bold text-white shadow-md transition hover:opacity-95 disabled:opacity-50 cursor-pointer"
          >
            {submitting ? 'Submitting & Grading...' : 'Submit Assessment'}
          </button>
        </div>
      </div>
    );
  }

  // View 1: Subject Selection + Past Attempts
  return (
    <div className="space-y-8">
      <div className="rounded-2xl border border-rose-200/80 bg-gradient-to-r from-purple-50/90 via-white to-orange-50/70 p-6">
        <h2 className="text-xl font-extrabold text-[#1F1629]">
          {mode === 'quiz' ? 'Quiz Yourself' : 'Practice Makes Perfect'}
        </h2>
        <p className="mt-1 text-sm text-[#6B5A6E]">
          {mode === 'quiz'
            ? 'Select a 10th-grade subject below to launch a 20-question randomized mastery quiz with instant wrong-answer review.'
            : 'Build fluency with 20 randomized practice MCQs per subject. Every attempt is saved independently to track your growth.'}
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-300 bg-rose-50 p-4 text-xs font-semibold text-rose-800">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid gap-5 md:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-52 animate-pulse rounded-2xl bg-rose-100/50" />
          ))}
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-3">
          {assessments.map((a) => {
            const theme = SUBJECT_STYLES[a.subject];
            const subjectAttempts = history.filter((h) => h.subject === a.subject);
            const bestScore =
              subjectAttempts.length > 0
                ? Math.max(...subjectAttempts.map((h) => h.score))
                : null;

            return (
              <div
                key={a.id}
                className="flex flex-col justify-between rounded-2xl border border-rose-200/80 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span
                      className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-bold ${theme.bg}`}
                    >
                      {theme.icon}
                      {a.subject}
                    </span>
                    <span className="text-xs font-semibold text-[#6B5A6E]">
                      {a.questionCount} MCQs
                    </span>
                  </div>

                  <h3 className="mt-4 text-lg font-bold text-[#1F1629]">{a.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#6B5A6E]">
                    {a.description}
                  </p>
                </div>

                <div className="mt-5 pt-4 border-t border-rose-100">
                  <div className="mb-3 flex items-center justify-between text-xs text-[#6B5A6E]">
                    <span>Attempts: {subjectAttempts.length}</span>
                    <span>
                      Best Score:{' '}
                      <strong className="text-[#1F1629]">
                        {bestScore !== null ? `${bestScore}%` : '—'}
                      </strong>
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => startAssessment(a)}
                    className={`flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r ${theme.accent} px-4 py-2.5 text-sm font-bold text-white shadow-xs transition hover:opacity-95 cursor-pointer`}
                  >
                    <Play className="h-4 w-4" />
                    <span>{mode === 'quiz' ? 'Start Quiz' : 'Start Practice'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Historical Attempt Log */}
      <div className="rounded-2xl border border-rose-200/80 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-purple-700" />
          <h3 className="text-base font-bold text-[#1F1629]">
            Recent {mode === 'quiz' ? 'Quiz' : 'Practice'} Attempts
          </h3>
        </div>

        {history.length === 0 ? (
          <p className="mt-3 text-sm text-[#6B5A6E]">
            No attempts recorded yet. Complete an assessment above to see your score history.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-rose-100 text-xs uppercase tracking-wider text-[#6B5A6E]">
                  <th className="py-2.5 pr-4">Subject</th>
                  <th className="py-2.5 pr-4">Score</th>
                  <th className="py-2.5 pr-4">Correct</th>
                  <th className="py-2.5">Submitted</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rose-100/60">
                {history.slice(0, 10).map((att) => (
                  <tr key={att.id}>
                    <td className="py-3 pr-4 font-semibold text-[#1F1629]">{att.subject}</td>
                    <td className="py-3 pr-4">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          att.score >= 70
                            ? 'bg-purple-100 text-purple-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {att.score}%
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-xs text-[#6B5A6E]">
                      {att.correct_count} / {att.total_questions}
                    </td>
                    <td className="py-3 text-xs text-[#6B5A6E]">
                      {new Date(att.submitted_at).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
