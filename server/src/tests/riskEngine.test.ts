import { describe, expect, it } from 'vitest';
import { buildDefaultCourseConfig } from '../data/assessments.seed.js';
import { countExcludedBreakDays, evaluateStudentRisk } from '../services/riskEngine.js';
import type { AttemptRecord, CourseConfig } from '../types/domain.js';

function makeAttempt(
  score: number,
  daysAgo: number,
  now: Date,
  subject: 'Physics' | 'Chemistry' | 'Mathematics' = 'Physics',
  wrongConcepts: string[] = []
): AttemptRecord {
  const submittedAt = new Date(now.getTime() - daysAgo * 24 * 60 * 60 * 1000).toISOString();
  const questionResults = wrongConcepts.map((concept, idx) => ({
    questionId: `q-${idx}`,
    concept,
    prompt: `Question on ${concept}`,
    options: ['A', 'B', 'C', 'D'] as [string, string, string, string],
    selectedIndex: 0,
    correctIndex: 1,
    isCorrect: false,
    explanation: 'Explanation',
  }));

  return {
    id: `att-${daysAgo}-${score}`,
    student_id: 'student-1',
    assessment_id: 'quiz-physics',
    subject,
    mode: 'quiz',
    question_ids: questionResults.map((q) => q.questionId),
    selected_answers: {},
    question_results: questionResults,
    score,
    correct_count: Math.round((score / 100) * 20),
    total_questions: 20,
    submitted_at: submittedAt,
  };
}

function makeActiveMidCourseConfig(now: Date): CourseConfig {
  const cfg = buildDefaultCourseConfig(now);
  // Remove break periods unless explicitly testing break exclusion
  cfg.assessment_schedule.noActivityPeriods = [];
  return cfg;
}

describe('Deterministic Risk Engine & Dynamic Course Thresholds', () => {
  const now = new Date('2026-10-15T12:00:00Z');

  it('marks students with fewer than 2 attempts as Insufficient Data', () => {
    const cfg = makeActiveMidCourseConfig(now);
    const zero = evaluateStudentRisk([], cfg, now);
    expect(zero.engagementStatus).toBe('Insufficient Data');
    expect(zero.riskScore).toBeNull();

    const one = evaluateStudentRisk([makeAttempt(85, 2, now)], cfg, now);
    expect(one.engagementStatus).toBe('Insufficient Data');
    expect(one.riskScore).toBeNull();
    expect(one.reasons[0]).toContain('minimum attempts');
  });

  it('classifies consistent passing active students as Engaged (0-1 points)', () => {
    const cfg = makeActiveMidCourseConfig(now);
    const result = evaluateStudentRisk(
      [makeAttempt(85, 10, now), makeAttempt(88, 3, now)],
      cfg,
      now
    );
    expect(result.engagementStatus).toBe('Engaged');
    expect(result.riskScore).toBe(0);
    expect(result.thresholds.academicStatus).toBe('Passing');
    expect(result.thresholds.engagementStatus).toBe('Active');
  });

  it('adds +2 when average score is below 70 (At-Risk)', () => {
    const cfg = makeActiveMidCourseConfig(now);
    const result = evaluateStudentRisk(
      [makeAttempt(65, 6, now), makeAttempt(72, 2, now)],
      cfg,
      now
    );
    expect(result.riskScore).toBe(2);
    expect(result.engagementStatus).toBe('At-Risk');
    expect(result.reasons.some((r) => r.includes('below 70%'))).toBe(true);
  });

  it('adds +3 for recent decline >= 10 points (At-Risk)', () => {
    const cfg = makeActiveMidCourseConfig(now);
    const result = evaluateStudentRisk(
      [makeAttempt(86, 8, now), makeAttempt(68, 2, now)],
      cfg,
      now
    );
    expect(result.riskScore).toBe(3);
    expect(result.engagementStatus).toBe('At-Risk');
    expect(result.thresholds.trendStatus).toBe('Declining');
  });

  it('adds +3 for 21+ effective days of inactivity in Mid-course (At-Risk)', () => {
    const cfg = makeActiveMidCourseConfig(now);
    const result = evaluateStudentRisk(
      [makeAttempt(85, 30, now), makeAttempt(84, 22, now)],
      cfg,
      now
    );
    expect(result.riskScore).toBe(3);
    expect(result.engagementStatus).toBe('At-Risk');
    expect(result.thresholds.engagementStatus).toBe('Disengaging');
  });

  it('classifies 2+ consecutive attempts below 70 with avg < 70 as Struggling (5+ points)', () => {
    const cfg = makeActiveMidCourseConfig(now);
    const result = evaluateStudentRisk(
      [makeAttempt(60, 7, now), makeAttempt(55, 2, now, 'Physics', ['Electricity', 'Optics'])],
      cfg,
      now
    );
    expect(result.riskScore).toBe(5);
    expect(result.engagementStatus).toBe('Struggling');
    expect(result.weakTopics.map((w) => w.topic)).toContain('Electricity');
  });

  it('does NOT penalize students for unscheduled break periods', () => {
    const cfg = makeActiveMidCourseConfig(now);
    const breakStart = new Date(now.getTime() - 10 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const breakEnd = new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    cfg.assessment_schedule.noActivityPeriods = [
      { label: 'Midterm Break', startDate: breakStart, endDate: breakEnd },
    ];

    // 23 calendar days inactive, minus 5 scheduled break days = 18 effective days (< 21 threshold)
    const excluded = countExcludedBreakDays(
      new Date(now.getTime() - 23 * 24 * 60 * 60 * 1000),
      now,
      cfg.assessment_schedule.noActivityPeriods
    );
    expect(excluded).toBe(5);

    const result = evaluateStudentRisk(
      [makeAttempt(84, 30, now), makeAttempt(82, 23, now)],
      cfg,
      now
    );
    expect(result.courseContext.rawDaysSinceLastAttempt).toBe(23);
    expect(result.courseContext.excludedBreakDays).toBe(5);
    expect(result.courseContext.effectiveDaysSinceLastAttempt).toBe(18);
    expect(result.engagementStatus).toBe('Engaged');
  });

  it('applies Onboarding grace period and Final stage tighter 14-day threshold', () => {
    // Onboarding (Week 1)
    const onboardingCfg = makeActiveMidCourseConfig(now);
    onboardingCfg.course_start_date = new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);
    const onboardingRes = evaluateStudentRisk(
      [makeAttempt(80, 25, now), makeAttempt(82, 22, now)],
      onboardingCfg,
      now
    );
    expect(onboardingRes.courseContext.stageName).toBe('Onboarding');
    expect(onboardingRes.thresholds.engagementStatus).toBe('Grace Period');
    expect(onboardingRes.engagementStatus).toBe('Engaged');

    // Final stage (Week 11 -> threshold 14 days)
    const finalCfg = makeActiveMidCourseConfig(now);
    finalCfg.course_start_date = new Date(now.getTime() - 73 * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);
    const finalRes = evaluateStudentRisk(
      [makeAttempt(85, 22, now), makeAttempt(84, 15, now)],
      finalCfg,
      now
    );
    expect(finalRes.courseContext.stageName).toBe('Final stage');
    expect(finalRes.courseContext.dynamicInactivityThresholdDays).toBe(14);
    expect(finalRes.engagementStatus).toBe('At-Risk');
  });

  it('does not penalize a student for a single isolated poor assessment against a strong baseline', () => {
    const cfg = makeActiveMidCourseConfig(now);
    const result = evaluateStudentRisk(
      [
        makeAttempt(90, 14, now),
        makeAttempt(90, 10, now),
        makeAttempt(88, 6, now),
        makeAttempt(66, 1, now),
      ],
      cfg,
      now
    );
    expect(result.thresholds.trendStatus).toBe('Single Dip Watch');
    expect(result.engagementStatus).toBe('Engaged');
    expect(result.riskScore).toBe(0);
  });
});
