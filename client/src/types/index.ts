export type UserRole = 'educator' | 'student';
export type Subject = 'Physics' | 'Chemistry' | 'Mathematics';
export type AssessmentMode = 'quiz' | 'practice';
export type EngagementStatus = 'Engaged' | 'At-Risk' | 'Struggling' | 'Insufficient Data';
export type MessageType = 'custom_message' | 'ai_quiz' | 'ai_youtube';

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  engagement_status?: EngagementStatus;
  average_score?: number | null;
  attempt_count?: number;
  last_active_at?: string | null;
}

export interface AssessmentSummary {
  id: string;
  title: string;
  subject: Subject;
  mode: AssessmentMode;
  gradeLevel: string;
  description: string;
  questionCount: number;
}

export interface StudentQuestion {
  id: string;
  assessmentId: string;
  subject: Subject;
  prompt: string;
  options: [string, string, string, string];
  orderIndex: number;
  correctOptionIndex?: number;
  explanation?: string;
  concept?: string;
}

export interface WrongAnswerItem {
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
  assessment_id: string;
  subject: Subject;
  mode: AssessmentMode;
  score: number;
  correct_count: number;
  total_questions: number;
  submitted_at: string;
  question_results?: WrongAnswerItem[];
}

export interface NoteRecord {
  id: string;
  student_id: string;
  title: string;
  content: string;
  subject_tag: string | null;
  created_at: string;
  updated_at: string;
}

export interface AIQuizPayload {
  title: string;
  targetWeakAreas: string[];
  questions: Array<{
    question: string;
    options: [string, string, string, string];
    correctIndex: number;
    explanation: string;
    concept: string;
  }>;
  aiGenerated: true;
  model: string;
}

export interface AIYouTubePayload {
  title: string;
  targetWeakAreas: string[];
  videos: Array<{
    title: string;
    channelOrFocus: string;
    topic: string;
    whyRecommended: string;
    searchUrl: string;
  }>;
  aiGenerated: true;
  model: string;
}

export interface MessageRecord {
  id: string;
  conversation_student_id: string;
  sender_id: string;
  receiver_id: string;
  message_type: MessageType;
  content: string;
  metadata: {
    senderRole?: UserRole;
    senderName?: string;
    quiz?: AIQuizPayload;
    recommendations?: AIYouTubePayload;
  };
  is_read: boolean;
  created_at: string;
}

export interface ConversationSummary {
  studentId: string;
  counterpartId: string | null;
  counterpartName: string;
  counterpartEmail: string;
  engagementStatus?: EngagementStatus;
  lastMessage: string;
  lastMessageType: MessageType;
  lastMessageAt: string | null;
  unreadCount: number;
}

export interface WeakTopicMetric {
  topic: string;
  subject: Subject;
  incorrectCount: number;
  totalCount: number;
  accuracy: number;
}

export interface StudentListItem {
  id: string;
  email: string;
  full_name: string;
  engagement_status: EngagementStatus;
  risk_score: number | null;
  risk_reasons: string[];
  average_score: number | null;
  attempt_count: number;
  last_active_at: string | null;
  weak_topics: WeakTopicMetric[];
}

export interface RiskIndicatorDetail {
  code: string;
  label: string;
  points: number;
  triggered: boolean;
  explanation: string;
  category: 'academic' | 'engagement' | 'trend';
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
    academicStatus: string;
    engagementStatus: string;
    trendStatus: string;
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

export interface StudentDrillDownResponse {
  student: {
    id: string;
    email: string;
    full_name: string;
    created_at: string;
  };
  verifiedAnalytics: RiskEvaluationResult;
  attemptHistory: AttemptRecord[];
  interventions: Array<{
    id: string;
    intervention_type: MessageType;
    weak_topics: string[];
    summary: string;
    created_at: string;
  }>;
}

export interface CohortOverviewResponse {
  totalStudents: number;
  totalAttempts: number;
  totalInterventions: number;
  categories: Array<{
    category: EngagementStatus;
    count: number;
    percentage: number;
  }>;
  threeCoreCategories: Array<{
    category: EngagementStatus;
    count: number;
    percentage: number;
  }>;
  courseProgression: {
    courseName: string;
    currentWeek: number;
    courseDurationWeeks: number;
    stageName: string;
    stageDescription: string;
    dynamicInactivityThresholdDays: number;
    gracePeriod: boolean;
    milestones: Array<{ week: number; title: string; expectedAssessments: number }>;
  };
}
