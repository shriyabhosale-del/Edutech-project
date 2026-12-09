import Groq from 'groq-sdk';
import { env } from '../config/env.js';
import type { RiskEvaluationResult, WeakTopicMetric } from '../types/domain.js';

export interface GeneratedQuizQuestion {
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
  concept: string;
}

export interface GeneratedQuizPayload {
  title: string;
  targetWeakAreas: string[];
  questions: GeneratedQuizQuestion[];
  aiGenerated: true;
  model: string;
}

export interface GeneratedYouTubeItem {
  title: string;
  channelOrFocus: string;
  topic: string;
  whyRecommended: string;
  searchUrl: string;
}

export interface GeneratedYouTubePayload {
  title: string;
  targetWeakAreas: string[];
  videos: GeneratedYouTubeItem[];
  aiGenerated: true;
  model: string;
}

export interface AIStudentInsightPayload {
  summary: string;
  recommendedActions: string[];
  aiGenerated: true;
  model: string;
}

function getGroqClient(): Groq {
  if (!env.groqApiKey) {
    throw new Error('GROQ_API_KEY is not configured on the backend.');
  }
  return new Groq({ apiKey: env.groqApiKey });
}

function extractJsonObject<T>(rawText: string): T {
  const trimmed = rawText.trim();
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;
  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1) {
    throw new Error('AI response did not contain valid JSON.');
  }
  return JSON.parse(candidate.slice(firstBrace, lastBrace + 1)) as T;
}

function summarizeVerifiedAnalytics(
  studentName: string,
  risk: RiskEvaluationResult
): string {
  const weakList =
    risk.weakTopics.length > 0
      ? risk.weakTopics
          .map((w: WeakTopicMetric) => `${w.subject} - ${w.topic} (${w.accuracy}% accuracy, ${w.incorrectCount}/${w.totalCount} missed)`)
          .join('; ')
      : 'No repeated concept-level misses recorded yet';

  return [
    `Student Name: ${studentName}`,
    `Verified Engagement Status: ${risk.engagementStatus} (Risk Score: ${risk.riskScore ?? 'N/A'})`,
    `Verified Attempts Completed: ${risk.attemptCount}`,
    `Verified Average Score: ${risk.averageScore !== null ? `${risk.averageScore}%` : 'N/A'}`,
    `Verified Baseline vs Recent: Baseline ${risk.baselineScore ?? 'N/A'}% | Recent ${risk.recentScore ?? 'N/A'}%`,
    `Verified Course Context: Week ${risk.courseContext.currentWeek}/${risk.courseContext.courseDurationWeeks} (${risk.courseContext.stageName})`,
    `Verified Risk Reasons: ${risk.reasons.join(' | ')}`,
    `Verified Weak Areas from Question History: ${weakList}`,
  ].join('\n');
}

export async function generateAICuratedQuiz(
  studentName: string,
  risk: RiskEvaluationResult
): Promise<GeneratedQuizPayload> {
  const groq = getGroqClient();
  const weakAreas =
    risk.weakTopics.length > 0
      ? risk.weakTopics.map((w) => `${w.subject}: ${w.topic}`)
      : ['10th-Grade Physics, Chemistry & Mathematics Fundamentals'];

  const prompt = `You are an expert 10th-grade STEM educator assistant.
Based STRICTLY on the following verified student analytics from Supabase (do not invent any past scores, attempts, or unrecorded activity):

${summarizeVerifiedAnalytics(studentName, risk)}

Generate a targeted remedial mini-quiz of 5 multiple-choice questions at 10th-grade curriculum difficulty focusing specifically on the student's weak areas (${weakAreas.join(', ')}).
Return ONLY valid JSON with this exact schema:
{
  "title": "short encouraging quiz title",
  "targetWeakAreas": ["topic 1", "topic 2"],
  "questions": [
    {
      "question": "clear 10th-grade MCQ question",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctIndex": 0,
      "explanation": "concise 1-2 sentence explanation",
      "concept": "topic name"
    }
  ]
}
Requirements:
- Exactly 5 questions.
- Each question must have exactly 4 distinct options.
- correctIndex must be an integer 0, 1, 2, or 3.`;

  const completion = await groq.chat.completions.create({
    model: env.groqModel,
    temperature: 0.3,
    messages: [
      {
        role: 'system',
        content: 'You are a precise educational assessment assistant. Output strictly valid JSON only.',
      },
      { role: 'user', content: prompt },
    ],
  });

  const content = completion.choices[0]?.message?.content || '';
  const parsed = extractJsonObject<{
    title: string;
    targetWeakAreas: string[];
    questions: GeneratedQuizQuestion[];
  }>(content);

  if (!Array.isArray(parsed.questions) || parsed.questions.length === 0) {
    throw new Error('Groq returned an invalid quiz structure.');
  }

  const sanitizedQuestions: GeneratedQuizQuestion[] = parsed.questions.slice(0, 5).map((q) => ({
    question: String(q.question),
    options: [
      String(q.options?.[0] ?? 'Option A'),
      String(q.options?.[1] ?? 'Option B'),
      String(q.options?.[2] ?? 'Option C'),
      String(q.options?.[3] ?? 'Option D'),
    ],
    correctIndex:
      typeof q.correctIndex === 'number' && q.correctIndex >= 0 && q.correctIndex <= 3
        ? Math.floor(q.correctIndex)
        : 0,
    explanation: String(q.explanation || 'Review this concept in your course notes.'),
    concept: String(q.concept || weakAreas[0]),
  }));

  return {
    title: String(parsed.title || `Personalized Review Quiz for ${studentName}`),
    targetWeakAreas: Array.isArray(parsed.targetWeakAreas) && parsed.targetWeakAreas.length > 0
      ? parsed.targetWeakAreas.map(String)
      : weakAreas.slice(0, 3),
    questions: sanitizedQuestions,
    aiGenerated: true,
    model: env.groqModel,
  };
}

export async function generateAIYouTubeRecommendations(
  studentName: string,
  risk: RiskEvaluationResult
): Promise<GeneratedYouTubePayload> {
  const groq = getGroqClient();
  const weakAreas =
    risk.weakTopics.length > 0
      ? risk.weakTopics.map((w) => `${w.subject}: ${w.topic}`)
      : ['10th-Grade STEM Core Concepts'];

  const prompt = `You are an expert 10th-grade STEM tutor.
Based STRICTLY on the following verified student analytics from Supabase (do not fabricate scores or invent attempts):

${summarizeVerifiedAnalytics(studentName, risk)}

Recommend 4 high-value YouTube study video topics/queries tailored to the student's weak concepts (${weakAreas.join(', ')}).
Instead of guessing unverified video IDs that might 404, provide clear video titles, reputable educational channel suggestions (e.g., Khan Academy, CrashCourse, Organic Chemistry Tutor, Physics Wallah Foundation, 3Blue1Brown), a concise reason tied to their weak area, and a clean YouTube search query string.
Return ONLY valid JSON with this exact schema:
{
  "title": "Curated Video Study Plan",
  "targetWeakAreas": ["topic 1", "topic 2"],
  "videos": [
    {
      "title": "Specific 10th-grade video topic title",
      "channelOrFocus": "Suggested channel or instructional style",
      "topic": "Matching weak topic",
      "whyRecommended": "1-2 sentence explanation linking this to the student's verified performance",
      "searchQuery": "concise youtube search query"
    }
  ]
}`;

  const completion = await groq.chat.completions.create({
    model: env.groqModel,
    temperature: 0.3,
    messages: [
      {
        role: 'system',
        content: 'You are a helpful academic mentor. Output strictly valid JSON only.',
      },
      { role: 'user', content: prompt },
    ],
  });

  const content = completion.choices[0]?.message?.content || '';
  const parsed = extractJsonObject<{
    title: string;
    targetWeakAreas: string[];
    videos: Array<{
      title: string;
      channelOrFocus: string;
      topic: string;
      whyRecommended: string;
      searchQuery?: string;
      searchUrl?: string;
    }>;
  }>(content);

  if (!Array.isArray(parsed.videos) || parsed.videos.length === 0) {
    throw new Error('Groq returned an invalid YouTube recommendations structure.');
  }

  const videos: GeneratedYouTubeItem[] = parsed.videos.slice(0, 4).map((v) => {
    const query = (v.searchQuery || `${v.title} 10th grade`).trim();
    return {
      title: String(v.title),
      channelOrFocus: String(v.channelOrFocus || 'Educational STEM Channel'),
      topic: String(v.topic || weakAreas[0]),
      whyRecommended: String(v.whyRecommended),
      searchUrl: `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`,
    };
  });

  return {
    title: String(parsed.title || `Curated YouTube Study Plan for ${studentName}`),
    targetWeakAreas: Array.isArray(parsed.targetWeakAreas) && parsed.targetWeakAreas.length > 0
      ? parsed.targetWeakAreas.map(String)
      : weakAreas.slice(0, 3),
    videos,
    aiGenerated: true,
    model: env.groqModel,
  };
}

export async function generateAIStudentInsights(
  studentName: string,
  risk: RiskEvaluationResult
): Promise<AIStudentInsightPayload> {
  const groq = getGroqClient();

  const prompt = `You are an AI Educator Assistant interpreting verified analytics for a 10th-grade student.
Rules:
- NEVER fabricate scores, attempts, or unrecorded activity.
- NEVER change or contradict the verified engagement classification (${risk.engagementStatus}).
- Clearly interpret the verified data and suggest 3 practical educator next steps.

Verified Supabase Analytics:
${summarizeVerifiedAnalytics(studentName, risk)}

Return ONLY valid JSON:
{
  "summary": "2-3 sentence objective synthesis of the verified data",
  "recommendedActions": ["action 1", "action 2", "action 3"]
}`;

  const completion = await groq.chat.completions.create({
    model: env.groqModel,
    temperature: 0.2,
    messages: [
      {
        role: 'system',
        content: 'You are an objective academic analytics interpreter. Output strictly valid JSON only.',
      },
      { role: 'user', content: prompt },
    ],
  });

  const content = completion.choices[0]?.message?.content || '';
  const parsed = extractJsonObject<{ summary: string; recommendedActions: string[] }>(content);

  return {
    summary: String(parsed.summary || 'Analysis generated from verified student records.'),
    recommendedActions: Array.isArray(parsed.recommendedActions)
      ? parsed.recommendedActions.slice(0, 4).map(String)
      : ['Send a personalized check-in message to review recent concepts.'],
    aiGenerated: true,
    model: env.groqModel,
  };
}
