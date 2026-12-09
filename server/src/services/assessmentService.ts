import type { SupabaseClient } from '@supabase/supabase-js';
import type { AttemptQuestionResult, AttemptRecord, QuestionItem } from '../types/domain.js';
import { SEED_ASSESSMENTS } from '../data/assessments.seed.js';

export function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Pure deterministic scoring + wrong-answer review builder.
 */
export function gradeAssessmentSubmission(
  questions: QuestionItem[],
  selectedAnswers: Record<string, number>,
  presentedQuestionIds?: string[]
): {
  questionIds: string[];
  questionResults: AttemptQuestionResult[];
  correctCount: number;
  totalQuestions: number;
  score: number;
} {
  const questionMap = new Map(questions.map((q) => [q.id, q]));
  const orderedQuestions =
    presentedQuestionIds && presentedQuestionIds.length > 0
      ? presentedQuestionIds
          .map((id) => questionMap.get(id))
          .filter((q): q is QuestionItem => Boolean(q))
      : questions;

  const questionResults: AttemptQuestionResult[] = orderedQuestions.map((q) => {
    const rawSelection = selectedAnswers[q.id];
    const selectedIndex =
      typeof rawSelection === 'number' && Number.isInteger(rawSelection) && rawSelection >= 0 && rawSelection <= 3
        ? rawSelection
        : null;
    const isCorrect = selectedIndex === q.correctOptionIndex;

    return {
      questionId: q.id,
      concept: q.concept,
      prompt: q.prompt,
      options: q.options,
      selectedIndex,
      correctIndex: q.correctOptionIndex,
      isCorrect,
      explanation: q.explanation,
    };
  });

  const totalQuestions = questionResults.length;
  const correctCount = questionResults.filter((r) => r.isCorrect).length;
  const score = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 10000) / 100 : 0;

  return {
    questionIds: questionResults.map((r) => r.questionId),
    questionResults,
    correctCount,
    totalQuestions,
    score,
  };
}

/**
 * Fetches assessment questions from Supabase, falling back to hardcoded JSON seed data
 * if the database questions table has not yet been seeded.
 */
export async function getAssessmentWithQuestions(
  admin: SupabaseClient,
  assessmentId: string
): Promise<{
  assessment: {
    id: string;
    title: string;
    subject: 'Physics' | 'Chemistry' | 'Mathematics';
    mode: 'quiz' | 'practice';
    gradeLevel: string;
    description: string;
    questionCount: number;
  };
  questions: QuestionItem[];
} | null> {
  const { data: dbAssessment } = await admin
    .from('assessments')
    .select('*')
    .eq('id', assessmentId)
    .maybeSingle();

  const { data: dbQuestions } = await admin
    .from('questions')
    .select('*')
    .eq('assessment_id', assessmentId)
    .order('order_index', { ascending: true });

  if (dbAssessment && dbQuestions && dbQuestions.length > 0) {
    return {
      assessment: {
        id: dbAssessment.id,
        title: dbAssessment.title,
        subject: dbAssessment.subject,
        mode: dbAssessment.mode,
        gradeLevel: dbAssessment.grade_level,
        description: dbAssessment.description,
        questionCount: dbAssessment.question_count,
      },
      questions: dbQuestions.map((q) => ({
        id: q.id,
        assessmentId: q.assessment_id,
        subject: q.subject,
        concept: q.concept,
        prompt: q.prompt,
        options: q.options as [string, string, string, string],
        correctOptionIndex: q.correct_option_index,
        explanation: q.explanation,
        orderIndex: q.order_index,
      })),
    };
  }

  const seed = SEED_ASSESSMENTS.find((a) => a.id === assessmentId);
  if (!seed) return null;

  return {
    assessment: {
      id: seed.id,
      title: seed.title,
      subject: seed.subject,
      mode: seed.mode,
      gradeLevel: seed.gradeLevel,
      description: seed.description,
      questionCount: seed.questionCount,
    },
    questions: seed.questions,
  };
}

export async function listAllAssessments(admin: SupabaseClient) {
  const { data: dbAssessments } = await admin
    .from('assessments')
    .select('*')
    .order('subject', { ascending: true });

  if (dbAssessments && dbAssessments.length > 0) {
    return dbAssessments.map((a) => ({
      id: a.id,
      title: a.title,
      subject: a.subject,
      mode: a.mode,
      gradeLevel: a.grade_level,
      description: a.description,
      questionCount: a.question_count,
    }));
  }

  return SEED_ASSESSMENTS.map((a) => ({
    id: a.id,
    title: a.title,
    subject: a.subject,
    mode: a.mode,
    gradeLevel: a.gradeLevel,
    description: a.description,
    questionCount: a.questionCount,
  }));
}

export async function persistAttempt(
  admin: SupabaseClient,
  payload: Omit<AttemptRecord, 'id' | 'submitted_at'>
): Promise<AttemptRecord> {
  const { data, error } = await admin
    .from('attempts')
    .insert(payload)
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(`Failed to save attempt: ${error?.message || 'Unknown error'}`);
  }

  return {
    ...data,
    score: Number(data.score),
  } as AttemptRecord;
}
