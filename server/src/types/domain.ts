export type UserRole = 'educator' | 'student';
export type Subject = 'Physics' | 'Chemistry' | 'Mathematics';
export type AssessmentMode = 'quiz' | 'practice';
export type EngagementStatus = 'Engaged' | 'At-Risk' | 'Struggling' | 'Insufficient Data';
export type MessageType = 'custom_message' | 'ai_quiz' | 'ai_youtube';

export interface QuestionItem {
  id: string;
  assessmentId: string;
  subject: Subject;
  concept: string;
  prompt: string;
  options: [string, string, string, string];
  correctOptionIndex: number;
  explanation: string;
  orderIndex: number;
}

export interface AssessmentDefinition {
  id: string;
  title: string;
  subject: Subject;
  mode: AssessmentMode;
  gradeLevel: string;
  description: string;
  questionCount: number;
  questions: QuestionItem[];
}

export interface AttemptQuestionResult {
  questionId: string;
  concept: string;
  prompt: string;
  options: [string, string, string, string];
  selectedIndex: number | null;
  correctIndex: number;
  isCorrect: boolean;
  explanation: string;
}

export interface AttemptRecord {
  id: string;
  student_id: string;
  assessment_id: string;
  subject: Subject;
  mode: AssessmentMode;
  question_ids: string[];
  selected_answers: Record<string, number>;
  question_results: AttemptQuestionResult[];
  score: number;
  correct_count: number;
  total_questions: number;
  submitted_at: string;
}

export interface CourseStageConfig {
  name: 'Onboarding' | 'Early learning' | 'Mid-course' | 'Final stage';
  startWeek: number;
  endWeek: number;
  inactivityThresholdDays: number;
  gracePeriod: boolean;
  description: string;
}

export interface NoActivityPeriod {
  label: string;
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
}

export interface CourseMilestone {
  week: number;
  title: string;
  expectedAssessments: number;
}

export interface RiskWeightsConfig {
  academicPassThreshold: number;
  trendDeclineThreshold: number;
  trendImproveThreshold: number;
  avgBelowWeight: number;
  declineWeight: number;
  inactivityWeight: number;
  consecutiveLowWeight: number;
  minAttemptsForClassification: number;
}

export interface CourseConfig {
  id: string;
  course_name: string;
  course_start_date: string;
  course_duration_weeks: number;
  stages: CourseStageConfig[];
  assessment_schedule: {
    milestones: CourseMilestone[];
    noActivityPeriods: NoActivityPeriod[];
  };
  risk_weights: RiskWeightsConfig;
  updated_at?: string;
}

export interface RiskIndicatorDetail {
  code: 'AVG_BELOW_70' | 'RECENT_DECLINE' | 'INACTIVITY' | 'CONSECUTIVE_LOW' | 'SINGLE_DIP_WATCH' | 'IMPROVING_TREND';
  label: string;
  points: number;
  triggered: boolean;
  explanation: string;
  category: 'academic' | 'engagement' | 'trend';
}

export interface WeakTopicMetric {
  topic: string;
  subject: Subject;
  incorrectCount: number;
  totalCount: number;
  accuracy: number;
}

export interface RiskEvaluationResult {
  engagementStatus: EngagementStatus;
  riskScore: number | null;
  reasons: string[];
  indicators: RiskIndicatorDetail[];
  averageScore: number | null;
  baselineScore: number | null;
  recentScore: number | null;
  attemptCount: number;
  lastActiveAt: string | null;
  weakTopics: WeakTopicMetric[];
  thresholds: {
    academicStatus: 'Passing' | 'Below Academic Threshold' | 'Insufficient Data';
    engagementStatus: 'Active' | 'Disengaging' | 'Grace Period' | 'Insufficient Data';
    trendStatus: 'Improving' | 'Stable' | 'Declining' | 'Single Dip Watch' | 'Insufficient Data';
  };
  courseContext: {
    currentWeek: number;
    courseDurationWeeks: number;
    stageName: string;
    dynamicInactivityThresholdDays: number;
    rawDaysSinceLastAttempt: number | null;
    effectiveDaysSinceLastAttempt: number | null;
    excludedBreakDays: number;
  };
}
