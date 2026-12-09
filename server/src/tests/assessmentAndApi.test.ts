import { describe, expect, it, vi, beforeEach } from 'vitest';
import { SEED_ASSESSMENTS } from '../data/assessments.seed.js';
import { gradeAssessmentSubmission } from '../services/assessmentService.js';
import { invokeExpressApp } from './httpTestHelper.js';

// Mock Supabase & Groq modules for isolated API access-control & contract tests
const mockGetUser = vi.fn();
const mockFrom = vi.fn();

vi.mock('../config/supabase.js', () => ({
  getSupabaseAdmin: () => ({
    auth: { getUser: mockGetUser },
    from: mockFrom,
  }),
  getSupabaseForUser: vi.fn(),
}));

import { createApp } from '../app.js';

describe('Assessment Seed Bank & Scoring Engine', () => {
  it('contains 6 pre-built 10th-grade assessments with 20 valid MCQs each (120 total)', () => {
    expect(SEED_ASSESSMENTS).toHaveLength(6);
    const subjects = new Set(SEED_ASSESSMENTS.map((a) => a.subject));
    expect(subjects).toEqual(new Set(['Physics', 'Chemistry', 'Mathematics']));

    for (const assessment of SEED_ASSESSMENTS) {
      expect(assessment.questions).toHaveLength(20);
      for (const q of assessment.questions) {
        expect(q.options).toHaveLength(4);
        expect(q.correctOptionIndex).toBeGreaterThanOrEqual(0);
        expect(q.correctOptionIndex).toBeLessThanOrEqual(3);
        expect(q.explanation.length).toBeGreaterThan(5);
        expect(q.concept.length).toBeGreaterThan(2);
      }
    }
  });

  it('accurately grades submissions and generates wrong-answer review items', () => {
    const physicsQuiz = SEED_ASSESSMENTS.find((a) => a.id === 'quiz-physics')!;
    const answers: Record<string, number> = {};
    physicsQuiz.questions.forEach((q, idx) => {
      // Get first 15 correct, last 5 wrong
      answers[q.id] = idx < 15 ? q.correctOptionIndex : (q.correctOptionIndex + 1) % 4;
    });

    const graded = gradeAssessmentSubmission(physicsQuiz.questions, answers);
    expect(graded.totalQuestions).toBe(20);
    expect(graded.correctCount).toBe(15);
    expect(graded.score).toBe(75);
    const wrong = graded.questionResults.filter((r) => !r.isCorrect);
    expect(wrong).toHaveLength(5);
    expect(wrong[0].correctIndex).toBe(physicsQuiz.questions[15].correctOptionIndex);
    expect(wrong[0].explanation).toBe(physicsQuiz.questions[15].explanation);
  });
});

describe('API Authentication & Role Access Restrictions', () => {
  const app = createApp();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  function setupAuthUser(userId: string, email: string, role: 'student' | 'educator') {
    mockGetUser.mockResolvedValue({
      data: { user: { id: userId, email, user_metadata: { full_name: email } } },
      error: null,
    });
    mockFrom.mockImplementation((table: string) => {
      if (table === 'profiles') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: { id: userId, email, full_name: 'Test User', role },
                error: null,
              }),
            }),
          }),
        };
      }
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: null, error: null }),
            order: async () => ({ data: [], error: null }),
          }),
        }),
      };
    });
  }

  it('rejects unauthenticated requests with 401', async () => {
    const res = await invokeExpressApp(app, { method: 'GET', url: '/api/assessments' });
    expect(res.status).toBe(401);
  });

  it('prevents students from accessing educator analytics routes (403)', async () => {
    setupAuthUser('student-1', 'student1@student.edu', 'student');
    const res = await invokeExpressApp(app, {
      method: 'GET',
      url: '/api/educator/overview',
      headers: { Authorization: 'Bearer valid-token' },
    });
    expect(res.status).toBe(403);
  });

  it('prevents students from reading another student message thread (403)', async () => {
    setupAuthUser('student-1', 'student1@student.edu', 'student');
    const res = await invokeExpressApp(app, {
      method: 'GET',
      url: '/api/messages/thread/student-2',
      headers: { Authorization: 'Bearer valid-token' },
    });
    expect(res.status).toBe(403);
  });

  it('prevents educators from submitting student assessments (403)', async () => {
    setupAuthUser('educator-1', 'admin@example.com', 'educator');
    const res = await invokeExpressApp(app, {
      method: 'POST',
      url: '/api/attempts/submit',
      headers: { Authorization: 'Bearer valid-token' },
      body: { assessmentId: 'quiz-physics', selectedAnswers: {} },
    });
    expect(res.status).toBe(403);
  });

  it('hides correctOptionIndex from students fetching an assessment while exposing read-only answers to educators', async () => {
    setupAuthUser('student-1', 'student1@student.edu', 'student');
    const studentRes = await invokeExpressApp(app, {
      method: 'GET',
      url: '/api/assessments/quiz-physics',
      headers: { Authorization: 'Bearer valid-token' },
    });
    expect(studentRes.status).toBe(200);
    expect(studentRes.body.readOnly).toBe(false);
    expect(studentRes.body.questions).toHaveLength(20);
    expect(studentRes.body.questions[0].correctOptionIndex).toBeUndefined();

    setupAuthUser('educator-1', 'admin@example.com', 'educator');
    const educatorRes = await invokeExpressApp(app, {
      method: 'GET',
      url: '/api/assessments/quiz-physics',
      headers: { Authorization: 'Bearer valid-token' },
    });
    expect(educatorRes.status).toBe(200);
    expect(educatorRes.body.readOnly).toBe(true);
    expect(typeof educatorRes.body.questions[0].correctOptionIndex).toBe('number');
  });
});
