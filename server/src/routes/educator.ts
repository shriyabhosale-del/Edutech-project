import { Router } from 'express';
import { getSupabaseAdmin } from '../config/supabase.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import {
  getCohortOverviewAnalytics,
  getCourseConfig,
  getStudentDrillDown,
  listPaginatedStudents,
  recalculateAllStudents,
} from '../services/analyticsService.js';
import {
  generateAICuratedQuiz,
  generateAIStudentInsights,
  generateAIYouTubeRecommendations,
} from '../services/groqService.js';

export const educatorRouter = Router();

educatorRouter.use(requireAuth, requireRole('educator'));

educatorRouter.get('/overview', async (_req, res, next) => {
  try {
    const admin = getSupabaseAdmin();
    const overview = await getCohortOverviewAnalytics(admin);
    res.json(overview);
  } catch (err) {
    next(err);
  }
});

educatorRouter.get('/students', async (req, res, next) => {
  try {
    const admin = getSupabaseAdmin();
    const page = Number(req.query.page || 1);
    const pageSize = Number(req.query.pageSize || 20);
    const search = typeof req.query.search === 'string' ? req.query.search : '';
    const status = typeof req.query.status === 'string' ? req.query.status : 'All';

    const result = await listPaginatedStudents(admin, {
      page,
      pageSize,
      search,
      status,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

educatorRouter.get('/students/:studentId', async (req, res, next) => {
  try {
    const admin = getSupabaseAdmin();
    const studentId = String(req.params.studentId);
    const detail = await getStudentDrillDown(admin, studentId);
    if (!detail) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }
    res.json(detail);
  } catch (err) {
    next(err);
  }
});

educatorRouter.post('/students/:studentId/ai-insights', async (req, res, next) => {
  try {
    const admin = getSupabaseAdmin();
    const studentId = String(req.params.studentId);
    const detail = await getStudentDrillDown(admin, studentId);
    if (!detail) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }

    const insights = await generateAIStudentInsights(
      detail.student.full_name,
      detail.verifiedAnalytics
    );
    res.json({ insights });
  } catch (err) {
    next(err);
  }
});

// Intervention Button 1: Send AI-Curated Quiz
educatorRouter.post('/students/:studentId/interventions/ai-quiz', async (req, res, next) => {
  try {
    const admin = getSupabaseAdmin();
    const studentId = String(req.params.studentId);
    const detail = await getStudentDrillDown(admin, studentId);
    if (!detail) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }

    const quizPayload = await generateAICuratedQuiz(
      detail.student.full_name,
      detail.verifiedAnalytics
    );

    const summaryText = `AI-Curated Quiz: "${quizPayload.title}" targeting ${quizPayload.targetWeakAreas.join(', ')}`;

    const { data: msg, error: msgError } = await admin
      .from('messages')
      .insert({
        conversation_student_id: studentId,
        sender_id: req.user!.id,
        receiver_id: studentId,
        message_type: 'ai_quiz',
        content: summaryText,
        metadata: {
          senderRole: 'educator',
          senderName: req.user!.fullName,
          quiz: quizPayload,
        },
      })
      .select('*')
      .single();

    if (msgError || !msg) throw new Error(msgError?.message || 'Failed to deliver quiz message.');

    const { data: intervention } = await admin
      .from('interventions')
      .insert({
        student_id: studentId,
        educator_id: req.user!.id,
        intervention_type: 'ai_quiz',
        message_id: msg.id,
        weak_topics: quizPayload.targetWeakAreas,
        summary: summaryText,
      })
      .select('*')
      .single();

    res.status(201).json({
      message: msg,
      intervention,
      quiz: quizPayload,
    });
  } catch (err) {
    next(err);
  }
});

// Intervention Button 2: Send AI-Recommended YouTube Videos
educatorRouter.post('/students/:studentId/interventions/ai-youtube', async (req, res, next) => {
  try {
    const admin = getSupabaseAdmin();
    const studentId = String(req.params.studentId);
    const detail = await getStudentDrillDown(admin, studentId);
    if (!detail) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }

    const youtubePayload = await generateAIYouTubeRecommendations(
      detail.student.full_name,
      detail.verifiedAnalytics
    );

    const summaryText = `AI-Recommended Study Videos: "${youtubePayload.title}" for ${youtubePayload.targetWeakAreas.join(', ')}`;

    const { data: msg, error: msgError } = await admin
      .from('messages')
      .insert({
        conversation_student_id: studentId,
        sender_id: req.user!.id,
        receiver_id: studentId,
        message_type: 'ai_youtube',
        content: summaryText,
        metadata: {
          senderRole: 'educator',
          senderName: req.user!.fullName,
          recommendations: youtubePayload,
        },
      })
      .select('*')
      .single();

    if (msgError || !msg) throw new Error(msgError?.message || 'Failed to deliver YouTube recommendations.');

    const { data: intervention } = await admin
      .from('interventions')
      .insert({
        student_id: studentId,
        educator_id: req.user!.id,
        intervention_type: 'ai_youtube',
        message_id: msg.id,
        weak_topics: youtubePayload.targetWeakAreas,
        summary: summaryText,
      })
      .select('*')
      .single();

    res.status(201).json({
      message: msg,
      intervention,
      recommendations: youtubePayload,
    });
  } catch (err) {
    next(err);
  }
});

// Intervention Button 3: Send Custom Message
educatorRouter.post('/students/:studentId/interventions/custom-message', async (req, res, next) => {
  try {
    const admin = getSupabaseAdmin();
    const studentId = String(req.params.studentId);
    const { content } = req.body as { content?: string };
    const trimmed = (content || '').trim();

    if (!trimmed) {
      res.status(400).json({ error: 'Custom message content is required.' });
      return;
    }

    const detail = await getStudentDrillDown(admin, studentId);
    if (!detail) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }

    const { data: msg, error: msgError } = await admin
      .from('messages')
      .insert({
        conversation_student_id: studentId,
        sender_id: req.user!.id,
        receiver_id: studentId,
        message_type: 'custom_message',
        content: trimmed,
        metadata: {
          senderRole: 'educator',
          senderName: req.user!.fullName,
        },
      })
      .select('*')
      .single();

    if (msgError || !msg) throw new Error(msgError?.message || 'Failed to send custom message.');

    const { data: intervention } = await admin
      .from('interventions')
      .insert({
        student_id: studentId,
        educator_id: req.user!.id,
        intervention_type: 'custom_message',
        message_id: msg.id,
        weak_topics: detail.verifiedAnalytics.weakTopics.map((w) => `${w.subject}: ${w.topic}`),
        summary: trimmed.slice(0, 140),
      })
      .select('*')
      .single();

    res.status(201).json({
      message: msg,
      intervention,
    });
  } catch (err) {
    next(err);
  }
});

educatorRouter.get('/course-config', async (_req, res, next) => {
  try {
    const admin = getSupabaseAdmin();
    const config = await getCourseConfig(admin);
    res.json({ config });
  } catch (err) {
    next(err);
  }
});

educatorRouter.put('/course-config', async (req, res, next) => {
  try {
    const admin = getSupabaseAdmin();
    const existing = await getCourseConfig(admin);
    const body = req.body as Partial<typeof existing>;

    const updated = {
      ...existing,
      course_name: body.course_name ?? existing.course_name,
      course_start_date: body.course_start_date ?? existing.course_start_date,
      course_duration_weeks: body.course_duration_weeks ?? existing.course_duration_weeks,
      stages: body.stages ?? existing.stages,
      assessment_schedule: body.assessment_schedule ?? existing.assessment_schedule,
      risk_weights: body.risk_weights ?? existing.risk_weights,
      updated_at: new Date().toISOString(),
    };

    const { error } = await admin.from('course_config').upsert(updated, { onConflict: 'id' });
    if (error) throw new Error(error.message);

    const recalculatedCount = await recalculateAllStudents(admin);
    res.json({ config: updated, recalculatedStudents: recalculatedCount });
  } catch (err) {
    next(err);
  }
});
