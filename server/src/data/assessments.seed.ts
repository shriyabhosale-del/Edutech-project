import type { AssessmentDefinition, CourseConfig } from '../types/domain.js';
import { physicsQuizQuestions, physicsPracticeQuestions } from './physics.seed.js';
import { chemistryQuizQuestions, chemistryPracticeQuestions } from './chemistry.seed.js';
import { mathematicsQuizQuestions, mathematicsPracticeQuestions } from './mathematics.seed.js';

export const SEED_ASSESSMENTS: AssessmentDefinition[] = [
  {
    id: 'quiz-physics',
    title: 'Physics Mastery Quiz',
    subject: 'Physics',
    mode: 'quiz',
    gradeLevel: '10th Grade',
    description: '20 randomized 10th-grade Physics MCQs covering mechanics, optics, electricity, magnetism, and waves.',
    questionCount: physicsQuizQuestions.length,
    questions: physicsQuizQuestions,
  },
  {
    id: 'practice-physics',
    title: 'Physics Practice Assessment',
    subject: 'Physics',
    mode: 'practice',
    gradeLevel: '10th Grade',
    description: '20 randomized 10th-grade Physics practice MCQs to strengthen problem-solving accuracy.',
    questionCount: physicsPracticeQuestions.length,
    questions: physicsPracticeQuestions,
  },
  {
    id: 'quiz-chemistry',
    title: 'Chemistry Mastery Quiz',
    subject: 'Chemistry',
    mode: 'quiz',
    gradeLevel: '10th Grade',
    description: '20 randomized 10th-grade Chemistry MCQs covering reactions, acids & bases, metals, and organic fundamentals.',
    questionCount: chemistryQuizQuestions.length,
    questions: chemistryQuizQuestions,
  },
  {
    id: 'practice-chemistry',
    title: 'Chemistry Practice Assessment',
    subject: 'Chemistry',
    mode: 'practice',
    gradeLevel: '10th Grade',
    description: '20 randomized 10th-grade Chemistry practice MCQs for conceptual reinforcement.',
    questionCount: chemistryPracticeQuestions.length,
    questions: chemistryPracticeQuestions,
  },
  {
    id: 'quiz-mathematics',
    title: 'Mathematics Mastery Quiz',
    subject: 'Mathematics',
    mode: 'quiz',
    gradeLevel: '10th Grade',
    description: '20 randomized 10th-grade Mathematics MCQs covering algebra, trigonometry, geometry, and probability.',
    questionCount: mathematicsQuizQuestions.length,
    questions: mathematicsQuizQuestions,
  },
  {
    id: 'practice-mathematics',
    title: 'Mathematics Practice Assessment',
    subject: 'Mathematics',
    mode: 'practice',
    gradeLevel: '10th Grade',
    description: '20 randomized 10th-grade Mathematics practice MCQs for speed and accuracy.',
    questionCount: mathematicsPracticeQuestions.length,
    questions: mathematicsPracticeQuestions,
  },
];

export function buildDefaultCourseConfig(referenceNow: Date = new Date()): CourseConfig {
  // Default start date 7 weeks ago -> currently in Week 8 (Mid-course) of a 12-week term
  const start = new Date(referenceNow.getTime() - 49 * 24 * 60 * 60 * 1000);
  const startDateStr = start.toISOString().slice(0, 10);

  // Include a scheduled 5-day midterm break 3 weeks ago so dynamic threshold skips non-scheduled days
  const breakStart = new Date(referenceNow.getTime() - 25 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const breakEnd = new Date(referenceNow.getTime() - 21 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  return {
    id: 'default',
    course_name: '10th Grade STEM Core Cohort',
    course_start_date: startDateStr,
    course_duration_weeks: 12,
    stages: [
      {
        name: 'Onboarding',
        startWeek: 1,
        endWeek: 2,
        inactivityThresholdDays: 28,
        gracePeriod: true,
        description: 'Initial orientation and baseline assessments; extended grace window before inactivity penalties apply.',
      },
      {
        name: 'Early learning',
        startWeek: 3,
        endWeek: 5,
        inactivityThresholdDays: 21,
        gracePeriod: false,
        description: 'Core concept acquisition with standard 21-day participation window.',
      },
      {
        name: 'Mid-course',
        startWeek: 6,
        endWeek: 9,
        inactivityThresholdDays: 21,
        gracePeriod: false,
        description: 'Cumulative skill building; balances baseline comparisons and 21-day scheduled-activity threshold.',
      },
      {
        name: 'Final stage',
        startWeek: 10,
        endWeek: 12,
        inactivityThresholdDays: 14,
        gracePeriod: false,
        description: 'Exam readiness phase with tighter 14-day participation expectation.',
      },
    ],
    assessment_schedule: {
      milestones: [
        { week: 2, title: 'Baseline Diagnostic Check', expectedAssessments: 2 },
        { week: 5, title: 'Early Unit Checkpoint', expectedAssessments: 4 },
        { week: 8, title: 'Mid-Course Mastery Review', expectedAssessments: 6 },
        { week: 11, title: 'Final Readiness Mock', expectedAssessments: 8 },
      ],
      noActivityPeriods: [
        {
          label: 'Mid-Term Academic Break',
          startDate: breakStart,
          endDate: breakEnd,
        },
      ],
    },
    risk_weights: {
      academicPassThreshold: 70,
      trendDeclineThreshold: 10,
      trendImproveThreshold: 10,
      avgBelowWeight: 2,
      declineWeight: 3,
      inactivityWeight: 3,
      consecutiveLowWeight: 3,
      minAttemptsForClassification: 2,
    },
  };
}
