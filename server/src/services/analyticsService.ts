import type { SupabaseClient } from '@supabase/supabase-js';
import { buildDefaultCourseConfig } from '../data/assessments.seed.js';
import type { AttemptRecord, CourseConfig, EngagementStatus } from '../types/domain.js';
import { evaluateStudentRisk, resolveCourseStage } from './riskEngine.js';

export async function getCourseConfig(admin: SupabaseClient): Promise<CourseConfig> {
  const { data } = await admin
    .from('course_config')
    .select('*')
    .eq('id', 'default')
    .maybeSingle();

  if (data) {
    return data as CourseConfig;
  }

  const fallback = buildDefaultCourseConfig();
  await admin.from('course_config').upsert(fallback, { onConflict: 'id' });
  return fallback;
}

export async function recalculateStudentProfile(
  admin: SupabaseClient,
  studentId: string,
  now: Date = new Date()
) {
  const [courseConfig, attemptsRes] = await Promise.all([
    getCourseConfig(admin),
    admin
      .from('attempts')
      .select('*')
      .eq('student_id', studentId)
      .order('submitted_at', { ascending: true }),
  ]);

  if (attemptsRes.error) {
    throw new Error(`Failed to load student attempts: ${attemptsRes.error.message}`);
  }

  const attempts = (attemptsRes.data || []).map((a) => ({
    ...a,
    score: Number(a.score),
  })) as AttemptRecord[];

  const evaluation = evaluateStudentRisk(attempts, courseConfig, now);

  const { error: updateError } = await admin
    .from('profiles')
    .update({
      engagement_status: evaluation.engagementStatus,
      risk_score: evaluation.riskScore,
      risk_reasons: evaluation.reasons,
      average_score: evaluation.averageScore,
      attempt_count: evaluation.attemptCount,
      last_active_at: evaluation.lastActiveAt,
      weak_topics: evaluation.weakTopics,
      risk_metadata: {
        indicators: evaluation.indicators,
        baselineScore: evaluation.baselineScore,
        recentScore: evaluation.recentScore,
        thresholds: evaluation.thresholds,
        courseContext: evaluation.courseContext,
      },
      updated_at: now.toISOString(),
    })
    .eq('id', studentId);

  if (updateError) {
    throw new Error(`Failed to update student profile analytics: ${updateError.message}`);
  }

  return evaluation;
}

export async function recalculateAllStudents(admin: SupabaseClient): Promise<number> {
  const { data: students, error } = await admin
    .from('profiles')
    .select('id')
    .eq('role', 'student');

  if (error || !students) {
    throw new Error(`Failed to fetch students for recalculation: ${error?.message}`);
  }

  for (const s of students) {
    await recalculateStudentProfile(admin, s.id);
  }
  return students.length;
}

export async function getCohortOverviewAnalytics(admin: SupabaseClient) {
  const courseConfig = await getCourseConfig(admin);
  const { currentWeek, stage } = resolveCourseStage(courseConfig);

  const statuses: EngagementStatus[] = ['Engaged', 'At-Risk', 'Struggling', 'Insufficient Data'];

  const [totalRes, ...statusCounts] = await Promise.all([
    admin.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'student'),
    ...statuses.map((st) =>
      admin
        .from('profiles')
        .select('id', { count: 'exact', head: true })
        .eq('role', 'student')
        .eq('engagement_status', st)
    ),
  ]);

  const totalStudents = totalRes.count || 0;
  const counts: Record<EngagementStatus, number> = {
    Engaged: statusCounts[0].count || 0,
    'At-Risk': statusCounts[1].count || 0,
    Struggling: statusCounts[2].count || 0,
    'Insufficient Data': statusCounts[3].count || 0,
  };

  const toPct = (count: number) =>
    totalStudents > 0 ? Math.round((count / totalStudents) * 1000) / 10 : 0;

  const categories = statuses.map((category) => ({
    category,
    count: counts[category],
    percentage: toPct(counts[category]),
  }));

  const { count: totalAttempts } = await admin
    .from('attempts')
    .select('id', { count: 'exact', head: true });

  const { count: totalInterventions } = await admin
    .from('interventions')
    .select('id', { count: 'exact', head: true });

  return {
    totalStudents,
    totalAttempts: totalAttempts || 0,
    totalInterventions: totalInterventions || 0,
    categories,
    threeCoreCategories: categories.filter((c) => c.category !== 'Insufficient Data'),
    courseProgression: {
      courseName: courseConfig.course_name,
      currentWeek,
      courseDurationWeeks: courseConfig.course_duration_weeks,
      stageName: stage.name,
      stageDescription: stage.description,
      dynamicInactivityThresholdDays: stage.inactivityThresholdDays,
      gracePeriod: stage.gracePeriod,
      milestones: courseConfig.assessment_schedule.milestones,
    },
  };
}

export async function listPaginatedStudents(
  admin: SupabaseClient,
  options: {
    page?: number;
    pageSize?: number;
    search?: string;
    status?: string;
  }
) {
  const pageSize = Math.min(Math.max(1, options.pageSize || 20), 50);
  const page = Math.max(1, options.page || 1);
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = admin
    .from('profiles')
    .select(
      'id, email, full_name, engagement_status, risk_score, risk_reasons, average_score, attempt_count, last_active_at, weak_topics, created_at',
      { count: 'exact' }
    )
    .eq('role', 'student');

  if (options.status && options.status !== 'All') {
    query = query.eq('engagement_status', options.status);
  }

  const trimmedSearch = (options.search || '').trim();
  if (trimmedSearch.length > 0) {
    const safeTerm = trimmedSearch.replace(/[%_]/g, '\\$&');
    query = query.or(`full_name.ilike.%${safeTerm}%,email.ilike.%${safeTerm}%`);
  }

  const { data, count, error } = await query
    .order('risk_score', { ascending: false, nullsFirst: false })
    .order('last_active_at', { ascending: true, nullsFirst: true })
    .range(from, to);

  if (error) {
    throw new Error(`Failed to fetch paginated students: ${error.message}`);
  }

  const totalCount = count || 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  return {
    students: (data || []).map((row) => ({
      ...row,
      average_score: row.average_score !== null ? Number(row.average_score) : null,
    })),
    pagination: {
      page,
      pageSize,
      totalCount,
      totalPages,
    },
  };
}

export async function getStudentDrillDown(admin: SupabaseClient, studentId: string) {
  const [profileRes, attemptsRes, interventionsRes, courseConfig] = await Promise.all([
    admin.from('profiles').select('*').eq('id', studentId).eq('role', 'student').maybeSingle(),
    admin
      .from('attempts')
      .select('id, assessment_id, subject, mode, score, correct_count, total_questions, submitted_at, question_results')
      .eq('student_id', studentId)
      .order('submitted_at', { ascending: true }),
    admin
      .from('interventions')
      .select('*')
      .eq('student_id', studentId)
      .order('created_at', { ascending: false })
      .limit(20),
    getCourseConfig(admin),
  ]);

  if (profileRes.error || !profileRes.data) {
    return null;
  }

  const attempts = (attemptsRes.data || []).map((a) => ({
    ...a,
    score: Number(a.score),
  })) as AttemptRecord[];

  const evaluation = evaluateStudentRisk(attempts, courseConfig);

  return {
    student: {
      id: profileRes.data.id,
      email: profileRes.data.email,
      full_name: profileRes.data.full_name,
      created_at: profileRes.data.created_at,
    },
    verifiedAnalytics: evaluation,
    attemptHistory: attempts.map((a) => ({
      id: a.id,
      assessment_id: a.assessment_id,
      subject: a.subject,
      mode: a.mode,
      score: a.score,
      correct_count: a.correct_count,
      total_questions: a.total_questions,
      submitted_at: a.submitted_at,
    })),
    interventions: interventionsRes.data || [],
  };
}
