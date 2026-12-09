import { Router } from 'express';
import { getSupabaseAdmin } from '../config/supabase.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import {
  getAssessmentWithQuestions,
  gradeAssessmentSubmission,
  persistAttempt,
} from '../services/assessmentService.js';
import { recalculateStudentProfile } from '../services/analyticsService.js';

export const attemptsRouter = Router();

attemptsRouter.get('/', requireAuth, requireRole('student'), async (req, res, next) => {
  try {
    const admin = getSupabaseAdmin();
    const { mode, subject } = req.query;

    let query = admin
      .from('attempts')
      .select('id, assessment_id, subject, mode, score, correct_count, total_questions, submitted_at, question_results')
      .eq('student_id', req.user!.id)
      .order('submitted_at', { ascending: false })
      .limit(50);

    if (typeof mode === 'string' && (mode === 'quiz' || mode === 'practice')) {
      query = query.eq('mode', mode);
    }
    if (typeof subject === 'string' && ['Physics', 'Chemistry', 'Mathematics'].includes(subject)) {
      query = query.eq('subject', subject);
    }

    const { data, error } = await query;
    if (error) {
      throw new Error(`Failed to fetch attempts: ${error.message}`);
    }

    res.json({
      attempts: (data || []).map((a) => ({
        ...a,
        score: Number(a.score),
      })),
    });
  } catch (err) {
    next(err);
  }
});

attemptsRouter.post('/submit', requireAuth, requireRole('student'), async (req, res, next) => {
  try {
    const { assessmentId, questionIds, selectedAnswers } = req.body as {
      assessmentId?: string;
      questionIds?: string[];
      selectedAnswers?: Record<string, number>;
    };

    if (!assessmentId || typeof assessmentId !== 'string') {
      res.status(400).json({ error: 'assessmentId is required.' });
      return;
    }
    if (!selectedAnswers || typeof selectedAnswers !== 'object') {
      res.status(400).json({ error: 'selectedAnswers object is required.' });
      return;
    }

    const admin = getSupabaseAdmin();
    const loaded = await getAssessmentWithQuestions(admin, assessmentId);
    if (!loaded) {
      res.status(404).json({ error: 'Assessment not found.' });
      return;
    }

    const graded = gradeAssessmentSubmission(
      loaded.questions,
      selectedAnswers,
      Array.isArray(questionIds) ? questionIds : undefined
    );

    if (graded.totalQuestions === 0) {
      res.status(400).json({ error: 'No valid questions matched submission.' });
      return;
    }

    const savedAttempt = await persistAttempt(admin, {
      student_id: req.user!.id,
      assessment_id: loaded.assessment.id,
      subject: loaded.assessment.subject,
      mode: loaded.assessment.mode,
      question_ids: graded.questionIds,
      selected_answers: selectedAnswers,
      question_results: graded.questionResults,
      score: graded.score,
      correct_count: graded.correctCount,
      total_questions: graded.totalQuestions,
    });

    // Deterministically recalculate student's risk profile on the backend
    const riskEvaluation = await recalculateStudentProfile(admin, req.user!.id);

    res.status(201).json({
      attempt: savedAttempt,
      wrongAnswers: graded.questionResults.filter((r) => !r.isCorrect),
      engagementSummary: {
        status: riskEvaluation.engagementStatus,
        averageScore: riskEvaluation.averageScore,
        attemptCount: riskEvaluation.attemptCount,
      },
    });
  } catch (err) {
    next(err);
  }
});
