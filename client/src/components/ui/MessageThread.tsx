import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BrainCircuit,
  CheckCircle2,
  ExternalLink,
  MessageSquare,
  Send,
  Youtube,
  RefreshCw,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import type {
  AIQuizPayload,
  AIYouTubePayload,
  ConversationSummary,
  MessageRecord,
  UserRole,
} from '../../types';
import { StatusBadge } from './StatusBadge';

interface MessageThreadProps {
  currentUserId: string;
  role: UserRole;
  initialStudentId?: string | null;
}

function InlineAIQuizCard({ quiz }: { quiz: AIQuizPayload }) {
  const [expanded, setExpanded] = useState(false);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [checked, setChecked] = useState(false);

  const scoreCount = quiz.questions.reduce(
    (sum, q, idx) => (answers[idx] === q.correctIndex ? sum + 1 : sum),
    0
  );

  return (
    <div className="mt-2 rounded-xl border border-purple-200 bg-gradient-to-br from-purple-50/90 via-white to-rose-50/70 p-4 text-left shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-purple-700 text-white">
            <BrainCircuit className="h-4 w-4" />
          </span>
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-purple-700">
              AI-Curated Practice Quiz
            </p>
            <h4 className="text-sm font-bold text-[#1F1629]">{quiz.title}</h4>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="rounded-lg bg-purple-700 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-purple-800 cursor-pointer"
        >
          {expanded ? 'Hide Questions' : `Practice (${quiz.questions.length} MCQs)`}
        </button>
      </div>

      {quiz.targetWeakAreas?.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {quiz.targetWeakAreas.map((area) => (
            <span
              key={area}
              className="rounded-full bg-orange-100 px-2.5 py-0.5 text-[11px] font-semibold text-orange-800"
            >
              Focus: {area}
            </span>
          ))}
        </div>
      )}

      {expanded && (
        <div className="mt-4 space-y-4 border-t border-purple-200/70 pt-3">
          {quiz.questions.map((q, qIdx) => (
            <div key={qIdx} className="rounded-lg border border-rose-100 bg-white p-3">
              <p className="text-xs font-semibold text-purple-700">{q.concept}</p>
              <p className="mt-1 text-sm font-semibold text-[#1F1629]">
                {qIdx + 1}. {q.question}
              </p>
              <div className="mt-2 grid gap-1.5">
                {q.options.map((opt, optIdx) => {
                  const selected = answers[qIdx] === optIdx;
                  const isCorrect = q.correctIndex === optIdx;
                  let optStyle = 'border-gray-200 bg-gray-50/70 text-[#1F1629] hover:border-purple-300';
                  if (checked) {
                    if (isCorrect) {
                      optStyle = 'border-purple-500 bg-purple-50 text-purple-900 font-semibold';
                    } else if (selected && !isCorrect) {
                      optStyle = 'border-rose-400 bg-rose-50 text-rose-900';
                    }
                  } else if (selected) {
                    optStyle = 'border-purple-600 bg-purple-50 text-purple-900 font-semibold';
                  }

                  return (
                    <button
                      key={optIdx}
                      type="button"
                      disabled={checked}
                      onClick={() => setAnswers((prev) => ({ ...prev, [qIdx]: optIdx }))}
                      className={`flex items-center justify-between rounded-lg border px-3 py-2 text-left text-xs transition cursor-pointer ${optStyle}`}
                    >
                      <span>{opt}</span>
                      {checked && isCorrect && (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-purple-700" />
                      )}
                    </button>
                  );
                })}
              </div>
              {checked && (
                <p className="mt-2 rounded-md bg-orange-50/80 px-2.5 py-1.5 text-xs text-orange-950">
                  <strong>Explanation:</strong> {q.explanation}
                </p>
              )}
            </div>
          ))}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            {!checked ? (
              <button
                type="button"
                onClick={() => setChecked(true)}
                className="rounded-lg bg-gradient-to-r from-purple-700 to-rose-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:opacity-95 cursor-pointer"
              >
                Check Answers
              </button>
            ) : (
              <div className="flex items-center gap-3">
                <span className="rounded-lg bg-purple-100 px-3 py-1.5 text-xs font-bold text-purple-900">
                  Score: {scoreCount} / {quiz.questions.length}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setChecked(false);
                    setAnswers({});
                  }}
                  className="text-xs font-semibold text-rose-700 underline cursor-pointer"
                >
                  Retry
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function InlineYouTubeCard({ recommendations }: { recommendations: AIYouTubePayload }) {
  return (
    <div className="mt-2 rounded-xl border border-orange-200 bg-gradient-to-br from-orange-50/80 via-white to-rose-50/70 p-4 text-left shadow-sm">
      <div className="flex items-center gap-2">
        <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-rose-600 text-white">
          <Youtube className="h-4 w-4" />
        </span>
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-orange-700">
            AI-Recommended YouTube Study Plan
          </p>
          <h4 className="text-sm font-bold text-[#1F1629]">{recommendations.title}</h4>
        </div>
      </div>

      <div className="mt-3 space-y-2.5">
        {recommendations.videos.map((vid, idx) => (
          <a
            key={idx}
            href={vid.searchUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="block rounded-lg border border-orange-200/80 bg-white p-3 transition hover:border-rose-400 hover:shadow-sm"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-purple-700">
                  {vid.topic} • {vid.channelOrFocus}
                </p>
                <p className="mt-0.5 text-sm font-semibold text-[#1F1629]">{vid.title}</p>
                <p className="mt-1 text-xs text-[#5E4E63]">{vid.whyRecommended}</p>
              </div>
              <ExternalLink className="h-4 w-4 shrink-0 text-rose-600" />
            </div>
          </a>
        ))}
      </div>
    </div>
  );
}

export function MessageThread({
  currentUserId,
  role,
  initialStudentId,
}: MessageThreadProps) {
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(
    initialStudentId || null
  );
  const [messages, setMessages] = useState<MessageRecord[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [loadingThread, setLoadingThread] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const loadConversations = useCallback(async () => {
    try {
      const data = await apiRequest<{ conversations: ConversationSummary[] }>(
        '/messages/conversations'
      );
      setConversations(data.conversations);
      setSelectedStudentId((prev) => {
        if (prev) return prev;
        return data.conversations[0]?.studentId || (role === 'student' ? currentUserId : null);
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load conversations.');
    }
  }, [currentUserId, role]);

  const loadThread = useCallback(
    async (studentId: string, showSpinner = false) => {
      if (showSpinner) setLoadingThread(true);
      try {
        const data = await apiRequest<{ messages: MessageRecord[] }>(
          `/messages/thread/${studentId}`
        );
        setMessages(data.messages);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load messages.');
      } finally {
        if (showSpinner) setLoadingThread(false);
      }
    },
    []
  );

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    if (initialStudentId) {
      setSelectedStudentId(initialStudentId);
    }
  }, [initialStudentId]);

  useEffect(() => {
    if (!selectedStudentId) return;
    loadThread(selectedStudentId, true);
  }, [selectedStudentId, loadThread]);

  // 3-second polling interval (strict MVP requirement — no WebSockets)
  useEffect(() => {
    const interval = window.setInterval(() => {
      loadConversations();
      if (selectedStudentId) {
        loadThread(selectedStudentId, false);
      }
    }, 3000);
    return () => window.clearInterval(interval);
  }, [selectedStudentId, loadConversations, loadThread]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || !selectedStudentId) return;
    setSending(true);
    try {
      await apiRequest('/messages/send', {
        method: 'POST',
        body: JSON.stringify({
          studentId: selectedStudentId,
          content: draft.trim(),
        }),
      });
      setDraft('');
      await Promise.all([loadThread(selectedStudentId, false), loadConversations()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send message.');
    } finally {
      setSending(false);
    }
  };

  const activeConversation = conversations.find((c) => c.studentId === selectedStudentId);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Left: Conversations list (latest first) */}
      <div className="rounded-2xl border border-rose-200/80 bg-white shadow-sm lg:col-span-4">
        <div className="flex items-center justify-between border-b border-rose-100 px-4 py-3.5">
          <div>
            <h3 className="text-sm font-bold text-[#1F1629]">Conversations</h3>
            <p className="text-[11px] text-[#6B5A6E] flex items-center gap-1">
              <RefreshCw className="h-3 w-3 text-purple-600" />
              Auto-syncing every 3s
            </p>
          </div>
          <span className="rounded-full bg-purple-100 px-2.5 py-0.5 text-xs font-bold text-purple-800">
            {conversations.length}
          </span>
        </div>

        <div className="max-h-[540px] divide-y divide-rose-100/70 overflow-y-auto">
          {conversations.length === 0 ? (
            <div className="p-6 text-center text-sm text-[#6B5A6E]">
              {role === 'educator'
                ? 'No student conversations yet. Send an intervention or custom message from the Students tab.'
                : 'Your educator inbox is ready.'}
            </div>
          ) : (
            conversations.map((conv) => {
              const selected = conv.studentId === selectedStudentId;
              return (
                <button
                  key={conv.studentId}
                  type="button"
                  onClick={() => setSelectedStudentId(conv.studentId)}
                  className={`w-full px-4 py-3.5 text-left transition cursor-pointer ${
                    selected
                      ? 'bg-gradient-to-r from-purple-50 to-rose-50/70 border-l-4 border-l-purple-700'
                      : 'hover:bg-[#FDF7FA]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-bold text-[#1F1629]">
                      {conv.counterpartName}
                    </p>
                    {conv.unreadCount > 0 && (
                      <span className="rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white">
                        {conv.unreadCount}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <p className="truncate text-xs text-[#6B5A6E]">{conv.lastMessage}</p>
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    {conv.engagementStatus ? (
                      <StatusBadge status={conv.engagementStatus} />
                    ) : (
                      <span className="text-[11px] font-medium text-purple-700">Educator</span>
                    )}
                    {conv.lastMessageAt && (
                      <span className="text-[11px] text-[#8E7A93]">
                        {new Date(conv.lastMessageAt).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Right: Active chat thread */}
      <div className="flex h-[610px] flex-col rounded-2xl border border-rose-200/80 bg-white shadow-sm lg:col-span-8">
        <div className="flex items-center justify-between border-b border-rose-100 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-purple-700 to-rose-600 text-white">
              <MessageSquare className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#1F1629]">
                {activeConversation?.counterpartName ||
                  (role === 'student' ? 'Course Educator' : 'Select a conversation')}
              </h3>
              <p className="text-xs text-[#6B5A6E]">
                {activeConversation?.counterpartEmail ||
                  'AI quizzes, video recommendations & direct messages'}
              </p>
            </div>
          </div>
          {activeConversation?.engagementStatus && (
            <StatusBadge status={activeConversation.engagementStatus} size="md" />
          )}
        </div>

        {error && (
          <div className="mx-4 mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
            {error}
          </div>
        )}

        <div className="flex-1 space-y-4 overflow-y-auto p-5 bg-[#FEFAFC]">
          {loadingThread ? (
            <p className="text-center text-sm text-[#6B5A6E]">Loading messages...</p>
          ) : messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center text-sm text-[#6B5A6E]">
              <p className="font-semibold text-[#1F1629]">No messages in this thread yet</p>
              <p className="mt-1 max-w-sm text-xs">
                Messages, AI-curated quizzes, and YouTube study recommendations will appear here.
              </p>
            </div>
          ) : (
            messages.map((msg) => {
              const isMine = msg.sender_id === currentUserId;
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm shadow-xs ${
                      isMine
                        ? 'bg-gradient-to-br from-purple-700 to-rose-600 text-white rounded-br-sm'
                        : 'border border-rose-200/80 bg-white text-[#1F1629] rounded-bl-sm'
                    }`}
                  >
                    <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                    {msg.message_type === 'ai_quiz' && msg.metadata?.quiz && (
                      <InlineAIQuizCard quiz={msg.metadata.quiz} />
                    )}
                    {msg.message_type === 'ai_youtube' && msg.metadata?.recommendations && (
                      <InlineYouTubeCard recommendations={msg.metadata.recommendations} />
                    )}
                  </div>
                  <span className="mt-1 px-1 text-[11px] text-[#8E7A93]">
                    {isMine ? 'You' : msg.metadata?.senderName || 'Sender'} •{' '}
                    {new Date(msg.created_at).toLocaleString()}
                  </span>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        <form
          onSubmit={handleSend}
          className="flex items-center gap-2 border-t border-rose-100 bg-white p-3.5"
        >
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            disabled={!selectedStudentId || sending}
            placeholder={
              selectedStudentId
                ? 'Type a message...'
                : 'Select a student conversation to reply...'
            }
            className="flex-1 rounded-xl border border-rose-200 bg-[#FDF9FB] px-4 py-2.5 text-sm text-[#1F1629] placeholder-[#9B87A0] focus:border-purple-600 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
          />
          <button
            type="submit"
            disabled={!selectedStudentId || !draft.trim() || sending}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-purple-700 via-rose-600 to-orange-500 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-95 disabled:opacity-50 cursor-pointer"
          >
            <Send className="h-4 w-4" />
            <span>{sending ? 'Sending...' : 'Send'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
