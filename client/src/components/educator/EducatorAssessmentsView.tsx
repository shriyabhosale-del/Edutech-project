import { useEffect, useState } from 'react';
import { Atom, Calculator, CheckCircle2, Eye, FlaskConical, Lock } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import type { AssessmentSummary, StudentQuestion, Subject } from '../../types';

const SUBJECTS: Subject[] = ['Physics', 'Chemistry', 'Mathematics'];

const SUBJECT_BADGE: Record<Subject, { style: string; icon: React.ReactNode }> = {
  Physics: {
    style: 'bg-purple-100 text-purple-800 border-purple-200',
    icon: <Atom className="h-4 w-4" />,
  },
  Chemistry: {
    style: 'bg-rose-100 text-rose-800 border-rose-200',
    icon: <FlaskConical className="h-4 w-4" />,
  },
  Mathematics: {
    style: 'bg-orange-100 text-orange-800 border-orange-200',
    icon: <Calculator className="h-4 w-4" />,
  },
};

export function EducatorAssessmentsView() {
  const [assessments, setAssessments] = useState<AssessmentSummary[]>([]);
  const [selectedSubject, setSelectedSubject] = useState<Subject>('Physics');
  const [selectedAssessment, setSelectedAssessment] = useState<AssessmentSummary | null>(null);
  const [questions, setQuestions] = useState<StudentQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await apiRequest<{ assessments: AssessmentSummary[] }>('/assessments');
        setAssessments(res.assessments);
        const firstPhysics = res.assessments.find((a) => a.subject === 'Physics');
        if (firstPhysics) {
          loadQuestions(firstPhysics);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load assessments.');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const loadQuestions = async (assessment: AssessmentSummary) => {
    setSelectedAssessment(assessment);
    setLoadingQuestions(true);
    try {
      const res = await apiRequest<{ questions: StudentQuestion[] }>(
        `/assessments/${assessment.id}`
      );
      setQuestions(res.questions);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load questions.');
    } finally {
      setLoadingQuestions(false);
    }
  };

  const subjectAssessments = assessments.filter((a) => a.subject === selectedSubject);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-rose-200/80 bg-gradient-to-r from-purple-50/90 via-white to-rose-50/70 p-6">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-purple-100 px-2.5 py-0.5 text-[11px] font-bold text-purple-800">
            <Lock className="h-3 w-3" />
            <span>Read-Only Curriculum Preview</span>
          </div>
          <h2 className="mt-2 text-xl font-extrabold text-[#1F1629]">
            Pre-Built 10th-Grade Assessments
          </h2>
          <p className="mt-1 text-xs text-[#6B5A6E]">
            Inspect quizzes and practice questions available to students by subject.
          </p>
        </div>

        {/* Subject Switcher */}
        <div className="flex flex-wrap gap-2">
          {SUBJECTS.map((sub) => {
            const active = sub === selectedSubject;
            const meta = SUBJECT_BADGE[sub];
            return (
              <button
                key={sub}
                type="button"
                onClick={() => {
                  setSelectedSubject(sub);
                  const first = assessments.find((a) => a.subject === sub);
                  if (first) loadQuestions(first);
                }}
                className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold transition cursor-pointer ${
                  active
                    ? 'border-purple-700 bg-gradient-to-r from-purple-700 to-rose-600 text-white shadow-xs'
                    : `${meta.style} hover:opacity-90`
                }`}
              >
                {meta.icon}
                <span>{sub}</span>
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-300 bg-rose-50 p-4 text-xs font-semibold text-rose-800">
          {error}
        </div>
      )}

      {loading ? (
        <div className="h-48 animate-pulse rounded-2xl bg-rose-100/50" />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Subject Assessments (Quiz & Practice) */}
          <div className="space-y-3 lg:col-span-4">
            {subjectAssessments.map((a) => {
              const active = selectedAssessment?.id === a.id;
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => loadQuestions(a)}
                  className={`w-full rounded-2xl border p-5 text-left transition cursor-pointer ${
                    active
                      ? 'border-purple-600 bg-purple-50/70 shadow-sm'
                      : 'border-rose-200/80 bg-white hover:border-rose-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                        a.mode === 'quiz'
                          ? 'bg-purple-100 text-purple-800'
                          : 'bg-orange-100 text-orange-800'
                      }`}
                    >
                      {a.mode === 'quiz' ? 'Quiz Yourself' : 'Practice Makes Perfect'}
                    </span>
                    <span className="text-xs font-semibold text-[#6B5A6E]">
                      {a.questionCount} MCQs
                    </span>
                  </div>
                  <h3 className="mt-2.5 text-base font-bold text-[#1F1629]">{a.title}</h3>
                  <p className="mt-1 text-xs text-[#6B5A6E]">{a.description}</p>
                </button>
              );
            })}
          </div>

          {/* Right: Read-only Questions & Answer Key */}
          <div className="rounded-2xl border border-rose-200/80 bg-white p-6 shadow-sm lg:col-span-8">
            <div className="flex items-center justify-between border-b border-rose-100 pb-4">
              <div>
                <h3 className="text-base font-bold text-[#1F1629]">
                  {selectedAssessment?.title || 'Select an assessment'}
                </h3>
                <p className="text-xs text-[#6B5A6E]">
                  Viewing {questions.length} questions (Educators cannot submit assessments)
                </p>
              </div>
              <Eye className="h-4 w-4 text-purple-700" />
            </div>

            {loadingQuestions ? (
              <p className="py-10 text-center text-sm text-[#6B5A6E]">Loading questions...</p>
            ) : (
              <div className="mt-4 max-h-[600px] space-y-4 overflow-y-auto pr-1">
                {questions.map((q, idx) => (
                  <div
                    key={q.id}
                    className="rounded-xl border border-rose-100 bg-[#FEFAFC] p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-bold text-[#1F1629]">
                        {idx + 1}. {q.prompt}
                      </p>
                      {q.concept && (
                        <span className="shrink-0 rounded-full bg-orange-100 px-2.5 py-0.5 text-[10px] font-bold text-orange-800">
                          {q.concept}
                        </span>
                      )}
                    </div>
                    <div className="mt-3 grid gap-2 sm:grid-cols-2">
                      {q.options.map((opt, optIdx) => {
                        const isCorrect = q.correctOptionIndex === optIdx;
                        return (
                          <div
                            key={optIdx}
                            className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs ${
                              isCorrect
                                ? 'border-purple-400 bg-purple-50 font-semibold text-purple-900'
                                : 'border-rose-100 bg-white text-[#47384B]'
                            }`}
                          >
                            <span>
                              {String.fromCharCode(65 + optIdx)}. {opt}
                            </span>
                            {isCorrect && <CheckCircle2 className="h-3.5 w-3.5 text-purple-700" />}
                          </div>
                        );
                      })}
                    </div>
                    {q.explanation && (
                      <p className="mt-2.5 text-xs text-[#5E4E63]">
                        <strong className="text-purple-800">Key Explanation:</strong>{' '}
                        {q.explanation}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
