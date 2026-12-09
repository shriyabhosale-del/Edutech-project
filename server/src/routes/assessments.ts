import { Router } from 'express';
import { getSupabaseAdmin } from '../config/supabase.js';
import { requireAuth } from '../middleware/auth.js';
import {
  getAssessmentWithQuestions,
  listAllAssessments,
  shuffleArray,
} from '../services/assessmentService.js';

export const assessmentsRouter = Router();

assessmentsRouter.get('/', requireAuth, async (_req, res, next) => {
  try {
    const admin = getSupabaseAdmin();
    const assessments = await listAllAssessments(admin);
    res.json({ assessments });
  } catch (err) {
    next(err);
  }
});

assessmentsRouter.get('/:assessmentId', requireAuth, async (req, res, next) => {
  try {
    const admin = getSupabaseAdmin();
    const assessmentId = String(req.params.assessmentId);
    const result = await getAssessmentWithQuestions(admin, assessmentId);

    if (!result) {
      res.status(404).json({ error: 'Assessment not found.' });
      return;
    }

    if (req.user!.role === 'educator') {
      // Educator has read-only access to inspect questions and answer keys
      res.json({
        assessment: result.assessment,
        readOnly: true,
        questions: result.questions,
      });
      return;
    }

    // Student receives 20 randomly selected/ordered MCQs without correct answers
    const randomized = shuffleArray(result.questions).slice(0, 20);
    res.json({
      assessment: result.assessment,
      readOnly: false,
      questions: randomized.map((q) => ({
        id: q.id,
        assessmentId: q.assessmentId,
        subject: q.subject,
        prompt: q.prompt,
        options: q.options,
        orderIndex: q.orderIndex,
      })),
    });
  } catch (err) {
    next(err);
  }
});
