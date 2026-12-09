import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BrainCircuit,
  Calendar,
  CheckCircle2,
  MessageSquarePlus,
  Send,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Youtube,
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiRequest } from '../../lib/api';
import type {
  AIQuizPayload,
  AIYouTubePayload,
  StudentDrillDownResponse,
} from '../../types';
import { StatusBadge } from '../ui/StatusBadge';

interface StudentDrillDownProps {
  studentId: string;
  onBack: () => void;
  onOpenMessagesForStudent: (studentId: string) => void;
}

export function StudentDrillDown({
  studentId,
  onBack,
  onOpenMessagesForStudent,
}: StudentDrillDownProps) {
  const [data, setData] = useState<StudentDrillDownResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // AI Insights state (separate from verified DB analytics)
  const [aiInsights, setAiInsights] = useState<{
    summary: string;
    recommendedActions: string[];
    model: string;
  } | null>(null);
  const [loadingInsights, setLoadingInsights] = useState(false);

  // Intervention button states
  const [sendingQuiz, setSendingQuiz] = useState(false);
  const [sendingYouTube, setSendingYouTube] = useState(false);
  const [showCustomModal, setShowCustomModal] = useState(false);
  const [customDraft, setCustomDraft] = useState('');
  const [sendingCustom, setSendingCustom] = useState(false);
  const [interventionBanner, setInterventionBanner] = useState<{
    title: string;
    detail: string;
    quiz?: AIQuizPayload;
    youtube?: AIYouTubePayload;
  } | null>(null);

  const loadDrillDown = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<StudentDrillDownResponse>(
        `/educator/students/${studentId}`
      );
      setData(res);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load student analysis.');
    } finally {
      setLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    loadDrillDown();
  }, [loadDrillDown]);

  const handleGenerateInsights = async () => {
    setLoadingInsights(true);
    setError(null);
    try {
      const res = await apiRequest<{
        insights: { summary: string; recommendedActions: string[]; model: string };
      }>(`/educator/students/${studentId}/ai-insights`, { method: 'POST' });
      setAiInsights(res.insights);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate AI insights.');
    } finally {
      setLoadingInsights(false);
    }
  };

  // Button 1: Send AI-Curated Quiz
  const handleSendAIQuiz = async () => {
    setSendingQuiz(true);
    setError(null);
    try {
      const res = await apiRequest<{ quiz: AIQuizPayload }>(
        `/educator/students/${studentId}/interventions/ai-quiz`,
        { method: 'POST' }
      );
      setInterventionBanner({
        title: 'AI-Curated Quiz Sent to Student Inbox!',
        detail: `Generated "${res.quiz.title}" (${res.quiz.questions.length} targeted MCQs) via Groq (${res.quiz.model}) and delivered to Messages.`,
        quiz: res.quiz,
      });
      await loadDrillDown();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send AI-curated quiz.');
    } finally {
      setSendingQuiz(false);
    }
  };

  // Button 2: Send AI-Recommended YouTube Videos
  const handleSendAIYouTube = async () => {
    setSendingYouTube(true);
    setError(null);
    try {
      const res = await apiRequest<{ recommendations: AIYouTubePayload }>(
        `/educator/students/${studentId}/interventions/ai-youtube`,
        { method: 'POST' }
      );
      setInterventionBanner({
        title: 'AI-Recommended YouTube Plan Sent to Student Inbox!',
        detail: `Delivered ${res.recommendations.videos.length} targeted study video recommendations via Groq (${res.recommendations.model}).`,
        youtube: res.recommendations,
      });
      await loadDrillDown();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send YouTube recommendations.');
    } finally {
      setSendingYouTube(false);
    }
  };

  // Button 3: Send Custom Message
  const handleSendCustomMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customDraft.trim()) return;
    setSendingCustom(true);
    setError(null);
    try {
      await apiRequest(`/educator/students/${studentId}/interventions/custom-message`, {
        method: 'POST',
        body: JSON.stringify({ content: customDraft.trim() }),
      });
      setCustomDraft('');
      setShowCustomModal(false);
      setInterventionBanner({
        title: 'Custom Message Delivered!',
        detail: 'Your personalized message has been sent to the student’s Messages inbox.',
      });
      await loadDrillDown();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send custom message.');
    } finally {
      setSendingCustom(false);
    }
  };

  if (loading) {
    return <div className="h-64 animate-pulse rounded-2xl bg-rose-100/50" />;
  }

  if (!data) {
    return (
      <div className="rounded-2xl border border-rose-300 bg-rose-50 p-6 text-sm text-rose-800">
        {error || 'Student analysis unavailable.'}
      </div>
    );
  }

  const { student, verifiedAnalytics: va, attemptHistory, interventions } = data;
  const chartData = attemptHistory.map((a, idx) => ({
    label: `#${idx + 1} ${a.subject.slice(0, 4)}`,
    score: a.score,
    date: new Date(a.submitted_at).toLocaleDateString(),
  }));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3.5 py-2 text-xs font-bold text-[#1F1629] hover:border-purple-400 cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Students</span>
          </button>
          <div>
            <h2 className="text-xl font-extrabold text-[#1F1629]">{student.full_name}</h2>
            <p className="text-xs text-[#6B5A6E]">{student.email}</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <StatusBadge status={va.engagementStatus} size="md" />
          <button
            type="button"
            onClick={() => onOpenMessagesForStudent(student.id)}
            className="rounded-xl border border-purple-200 bg-purple-50 px-3.5 py-2 text-xs font-bold text-purple-800 hover:bg-purple-100 cursor-pointer"
          >
            Open Chat Thread
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">
          {error}
        </div>
      )}

      {interventionBanner && (
        <div className="rounded-2xl border border-purple-300 bg-gradient-to-r from-purple-50 via-white to-orange-50 p-5 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 text-purple-700" />
              <div>
                <h4 className="text-sm font-bold text-purple-900">
                  {interventionBanner.title}
                </h4>
                <p className="mt-0.5 text-xs text-[#47384B]">
                  {interventionBanner.detail}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onOpenMessagesForStudent(student.id)}
              className="rounded-lg bg-purple-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-purple-800 cursor-pointer"
            >
              View in Messages
            </button>
          </div>
        </div>
      )}

      {/* Five Core Verified Metric Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-rose-200/80 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold text-[#6B5A6E]">1. Average Score</p>
          <p className="mt-2 text-3xl font-extrabold text-purple-800">
            {va.averageScore !== null ? `${va.averageScore}%` : 'N/A'}
          </p>
          <p className="mt-1 text-xs text-[#6B5A6E]">
            Baseline: {va.baselineScore ?? '—'}% • Recent: {va.recentScore ?? '—'}%
          </p>
        </div>

        <div className="rounded-2xl border border-rose-200/80 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold text-[#6B5A6E]">2. Last Active</p>
          <p className="mt-2 text-lg font-extrabold text-[#1F1629]">
            {va.lastActiveAt ? new Date(va.lastActiveAt).toLocaleDateString() : 'No attempts'}
          </p>
          <p className="mt-1 text-xs text-[#6B5A6E]">
            {va.courseContext.effectiveDaysSinceLastAttempt !== null
              ? `${va.courseContext.effectiveDaysSinceLastAttempt} effective days ago (threshold: ${va.courseContext.dynamicInactivityThresholdDays}d)`
              : 'Awaiting first attempt'}
          </p>
        </div>

        <div className="rounded-2xl border border-rose-200/80 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold text-[#6B5A6E]">3. Engagement Status</p>
          <div className="mt-2.5">
            <StatusBadge status={va.engagementStatus} size="md" />
          </div>
          <p className="mt-2 text-xs text-[#6B5A6E]">
            Deterministic Risk Score:{' '}
            <strong className="text-[#1F1629]">
              {va.riskScore !== null ? `${va.riskScore} pts` : 'Insufficient Data'}
            </strong>
          </p>
        </div>

        <div className="rounded-2xl border border-rose-200/80 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold text-[#6B5A6E]">4. Course Stage Context</p>
          <p className="mt-2 text-lg font-extrabold text-orange-700">
            {va.courseContext.stageName}
          </p>
          <p className="mt-1 text-xs text-[#6B5A6E]">
            Week {va.courseContext.currentWeek}/{va.courseContext.courseDurationWeeks} •{' '}
            {va.thresholds.trendStatus}
          </p>
        </div>
      </div>

      {/* Verified Analytics Section: Score Trend + Weak Topics + Risk Reasons */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Score Progression Chart */}
        <div className="rounded-2xl border border-rose-200/80 bg-white p-6 shadow-sm lg:col-span-7">
          <div className="flex items-center justify-between">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-purple-700">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Verified Supabase Data</span>
              </div>
              <h3 className="mt-1 text-base font-bold text-[#1F1629]">
                Assessment Score Trajectory ({attemptHistory.length} attempts)
              </h3>
            </div>
            <TrendingUp className="h-4 w-4 text-rose-600" />
          </div>

          {chartData.length === 0 ? (
            <div className="mt-8 rounded-xl bg-[#FAF4F8] p-8 text-center text-sm text-[#6B5A6E]">
              No assessment attempts recorded yet.
            </div>
          ) : (
            <div className="mt-4 h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F3E6EE" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#47384B' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#47384B' }} />
                  <Tooltip />
                  <ReferenceLine
                    y={70}
                    stroke="#F97316"
                    strokeDasharray="4 4"
                    label={{ value: '70% Pass Threshold', fontSize: 10, fill: '#EA580C' }}
                  />
                  <Line
                    type="monotone"
                    dataKey="score"
                    stroke="#7C3AED"
                    strokeWidth={3}
                    dot={{ r: 5, fill: '#E11D48' }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Right: Weak Topics & Explainable Risk Reasons */}
        <div className="space-y-5 lg:col-span-5">
          <div className="rounded-2xl border border-rose-200/80 bg-white p-5 shadow-sm">
            <h3 className="text-sm font-bold text-[#1F1629]">
              5. Explainable Risk Reasons
            </h3>
            <ul className="mt-3 space-y-2">
              {va.reasons.map((reason, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2 rounded-xl border border-rose-100 bg-[#FEFAFC] px-3 py-2 text-xs text-[#47384B]"
                >
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-orange-600" />
                  <span>{reason}</span>
                </li>
              ))}
            </ul>

            {va.indicators.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {va.indicators
                  .filter((i) => i.triggered)
                  .map((ind) => (
                    <span
                      key={ind.code}
                      className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-bold text-rose-800"
                    >
                      {ind.label} ({ind.points >= 0 ? `+${ind.points}` : ind.points})
                    </span>
                  ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-rose-200/80 bg-white p-5 shadow-sm">
            <h3 className="text-sm font-bold text-[#1F1629]">
              Weak Topics (Question-Level Evidence)
            </h3>
            {va.weakTopics.length === 0 ? (
              <p className="mt-2 text-xs text-[#6B5A6E]">
                No repeated topic weaknesses detected from question-level attempt records.
              </p>
            ) : (
              <div className="mt-3 space-y-2">
                {va.weakTopics.map((w) => (
                  <div
                    key={`${w.subject}-${w.topic}`}
                    className="flex items-center justify-between rounded-xl border border-orange-200/70 bg-orange-50/50 px-3 py-2 text-xs"
                  >
                    <div>
                      <p className="font-bold text-[#1F1629]">{w.topic}</p>
                      <p className="text-[11px] text-[#6B5A6E]">{w.subject}</p>
                    </div>
                    <span className="rounded-full bg-rose-100 px-2.5 py-0.5 font-bold text-rose-800">
                      {w.accuracy}% ({w.incorrectCount}/{w.totalCount} missed)
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Separated AI Insights Panel (clearly marked AI-generated, never modifies risk score) */}
      <div className="rounded-2xl border border-purple-200 bg-gradient-to-br from-purple-50/80 via-white to-rose-50/70 p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-purple-100 px-2.5 py-0.5 text-[11px] font-bold text-purple-800">
              <Sparkles className="h-3 w-3" />
              AI-Generated Interpretation (Advisory Only — Does Not Alter Verified Risk Score)
            </span>
            <h3 className="mt-1.5 text-base font-bold text-[#1F1629]">
              Groq Educator Assistant Synthesis
            </h3>
          </div>
          <button
            type="button"
            onClick={handleGenerateInsights}
            disabled={loadingInsights}
            className="rounded-xl border border-purple-300 bg-white px-4 py-2 text-xs font-bold text-purple-800 shadow-xs hover:bg-purple-50 disabled:opacity-50 cursor-pointer"
          >
            {loadingInsights ? 'Analyzing Verified Records...' : 'Generate AI Insights'}
          </button>
        </div>

        {aiInsights && (
          <div className="mt-4 space-y-3 rounded-xl border border-purple-200/70 bg-white p-4">
            <p className="text-sm leading-relaxed text-[#1F1629]">{aiInsights.summary}</p>
            <div className="space-y-1.5">
              <p className="text-xs font-bold uppercase tracking-wider text-purple-700">
                Suggested Next Steps
              </p>
              {aiInsights.recommendedActions.map((act, idx) => (
                <p key={idx} className="text-xs text-[#47384B]">
                  • {act}
                </p>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Recent Intervention Log */}
      {interventions.length > 0 && (
        <div className="rounded-2xl border border-rose-200/80 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-purple-700" />
            <h3 className="text-sm font-bold text-[#1F1629]">
              Sent Interventions Log ({interventions.length})
            </h3>
          </div>
          <div className="mt-3 space-y-2">
            {interventions.slice(0, 5).map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-100 bg-[#FEFAFC] px-3.5 py-2.5 text-xs"
              >
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-purple-100 px-2.5 py-0.5 font-bold text-purple-800">
                    {item.intervention_type}
                  </span>
                  <span className="text-[#1F1629]">{item.summary}</span>
                </div>
                <span className="text-[#8E7A93]">
                  {new Date(item.created_at).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Bottom: Exactly Three Primary Intervention Buttons */}
      <div className="rounded-2xl border border-rose-200 bg-white p-6 shadow-sm">
        <h3 className="text-base font-bold text-[#1F1629]">
          Targeted Educator Interventions
        </h3>
        <p className="mt-1 text-xs text-[#6B5A6E]">
          Deliver personalized interventions directly to {student.full_name}’s Messages inbox.
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <button
            type="button"
            disabled={sendingQuiz}
            onClick={handleSendAIQuiz}
            className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-purple-700 to-purple-600 px-4 py-3.5 text-sm font-bold text-white shadow-sm transition hover:opacity-95 disabled:opacity-50 cursor-pointer"
          >
            <BrainCircuit className="h-4 w-4" />
            <span>{sendingQuiz ? 'Generating Quiz...' : 'Send AI-Curated Quiz'}</span>
          </button>

          <button
            type="button"
            disabled={sendingYouTube}
            onClick={handleSendAIYouTube}
            className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-rose-600 to-orange-500 px-4 py-3.5 text-sm font-bold text-white shadow-sm transition hover:opacity-95 disabled:opacity-50 cursor-pointer"
          >
            <Youtube className="h-4 w-4" />
            <span>
              {sendingYouTube ? 'Curating Videos...' : 'Send AI-Recommended YouTube Videos'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowCustomModal((v) => !v)}
            className="flex items-center justify-center gap-2 rounded-xl border-2 border-purple-700 bg-purple-50/70 px-4 py-3.5 text-sm font-bold text-purple-900 transition hover:bg-purple-100 cursor-pointer"
          >
            <MessageSquarePlus className="h-4 w-4" />
            <span>Send Custom Message</span>
          </button>
        </div>

        {showCustomModal && (
          <form
            onSubmit={handleSendCustomMessage}
            className="mt-4 rounded-xl border border-purple-200 bg-[#FEFAFC] p-4"
          >
            <label className="block text-xs font-bold text-[#1F1629]">
              Personalized Message for {student.full_name}
            </label>
            <textarea
              rows={3}
              required
              value={customDraft}
              onChange={(e) => setCustomDraft(e.target.value)}
              placeholder="Write supportive guidance, study tips, or check-in questions..."
              className="mt-2 w-full rounded-xl border border-rose-200 bg-white p-3 text-sm text-[#1F1629] focus:border-purple-600 focus:outline-none"
            />
            <div className="mt-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCustomModal(false)}
                className="rounded-lg border border-rose-200 px-3.5 py-2 text-xs font-semibold text-[#6B5A6E] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={sendingCustom || !customDraft.trim()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-purple-700 to-rose-600 px-4 py-2 text-xs font-bold text-white disabled:opacity-50 cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" />
                <span>{sendingCustom ? 'Sending...' : 'Deliver to Inbox'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
