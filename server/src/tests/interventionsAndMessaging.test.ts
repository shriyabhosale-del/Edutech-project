import { describe, expect, it, vi, beforeEach } from 'vitest';
import { invokeExpressApp } from './httpTestHelper.js';

const mockGetUser = vi.fn();
const mockFrom = vi.fn();
const mockCreateChatCompletion = vi.fn();

vi.mock('../config/supabase.js', () => ({
  getSupabaseAdmin: () => ({
    auth: { getUser: mockGetUser },
    from: mockFrom,
  }),
  getSupabaseForUser: vi.fn(),
}));

vi.mock('groq-sdk', () => ({
  default: class MockGroq {
    chat = {
      completions: {
        create: mockCreateChatCompletion,
      },
    };
  },
}));

vi.mock('../config/env.js', () => ({
  env: {
    port: 4000,
    clientUrl: 'http://localhost:5173',
    supabaseUrl: 'https://example.supabase.co',
    supabaseAnonKey: 'anon',
    supabaseServiceRoleKey: 'service',
    groqApiKey: 'test-groq-key',
    groqModel: 'openai/gpt-oss-120b',
  },
  assertSupabaseConfigured: () => {},
}));

import { createApp } from '../app.js';

describe('AI Interventions, Messaging Ordering, and Notebook Isolation', () => {
  const app = createApp();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('generates an AI-curated quiz via Groq and delivers it to the student Messages inbox', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'edu-1', email: 'admin@example.com' } },
      error: null,
    });

    const insertedMessages: Array<Record<string, unknown>> = [];
    const insertedInterventions: Array<Record<string, unknown>> = [];

    mockFrom.mockImplementation((table: string) => {
      if (table === 'profiles') {
        return {
          select: () => ({
            eq: (_col: string, val: string) => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: {
                    id: val,
                    email: 'tyler@student.edu',
                    full_name: 'Tyler Jenkins',
                    role: 'student',
                    created_at: '2026-09-01T00:00:00Z',
                  },
                  error: null,
                }),
              }),
              maybeSingle: async () => ({
                data: {
                  id: 'edu-1',
                  email: 'admin@example.com',
                  full_name: 'Dr. Elena Vance',
                  role: 'educator',
                },
                error: null,
              }),
            }),
          }),
        };
      }
      if (table === 'course_config') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: null, error: null }),
            }),
          }),
          upsert: async () => ({ error: null }),
        };
      }
      if (table === 'attempts') {
        return {
          select: () => ({
            eq: () => ({
              order: async () => ({
                data: [
                  {
                    id: 'a1',
                    student_id: 'stu-1',
                    assessment_id: 'quiz-physics',
                    subject: 'Physics',
                    mode: 'quiz',
                    score: 55,
                    correct_count: 11,
                    total_questions: 20,
                    submitted_at: new Date().toISOString(),
                    question_results: [
                      {
                        questionId: 'phys-quiz-3',
                        concept: 'Electricity',
                        isCorrect: false,
                      },
                    ],
                  },
                  {
                    id: 'a2',
                    student_id: 'stu-1',
                    assessment_id: 'practice-physics',
                    subject: 'Physics',
                    mode: 'practice',
                    score: 50,
                    correct_count: 10,
                    total_questions: 20,
                    submitted_at: new Date().toISOString(),
                    question_results: [
                      {
                        questionId: 'phys-practice-3',
                        concept: 'Electricity',
                        isCorrect: false,
                      },
                    ],
                  },
                ],
                error: null,
              }),
            }),
          }),
        };
      }
      if (table === 'interventions') {
        return {
          select: () => ({
            eq: () => ({
              order: () => ({
                limit: async () => ({ data: [], error: null }),
              }),
            }),
          }),
          insert: (row: Record<string, unknown>) => {
            insertedInterventions.push(row);
            return {
              select: () => ({
                single: async () => ({ data: { id: 'int-1', ...row }, error: null }),
              }),
            };
          },
        };
      }
      if (table === 'messages') {
        return {
          insert: (row: Record<string, unknown>) => {
            insertedMessages.push(row);
            return {
              select: () => ({
                single: async () => ({ data: { id: 'msg-1', ...row }, error: null }),
              }),
            };
          },
        };
      }
      return { select: () => ({}) };
    });

    mockCreateChatCompletion.mockResolvedValue({
      choices: [
        {
          message: {
            content: JSON.stringify({
              title: 'Electricity Fundamentals Boost',
              targetWeakAreas: ['Physics: Electricity'],
              questions: [
                {
                  question: 'What is the voltage across a 5 Ω resistor carrying 3 A?',
                  options: ['8 V', '15 V', '1.67 V', '2 V'],
                  correctIndex: 1,
                  explanation: 'V = I × R = 3 × 5 = 15 V.',
                  concept: 'Electricity',
                },
              ],
            }),
          },
        },
      ],
    });

    const res = await invokeExpressApp(app, {
      method: 'POST',
      url: '/api/educator/students/stu-1/interventions/ai-quiz',
      headers: { Authorization: 'Bearer edu-token' },
    });

    expect(res.status).toBe(201);
    expect(mockCreateChatCompletion).toHaveBeenCalledTimes(1);
    expect(mockCreateChatCompletion.mock.calls[0][0].model).toBe('openai/gpt-oss-120b');
    expect(insertedMessages).toHaveLength(1);
    expect(insertedMessages[0].message_type).toBe('ai_quiz');
    expect(insertedMessages[0].conversation_student_id).toBe('stu-1');
    expect(insertedInterventions).toHaveLength(1);
    expect(insertedInterventions[0].intervention_type).toBe('ai_quiz');
  });

  it('orders educator conversations with the latest message first', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'edu-1', email: 'admin@example.com' } },
      error: null,
    });

    mockFrom.mockImplementation((table: string) => {
      if (table === 'profiles') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: {
                  id: 'edu-1',
                  email: 'admin@example.com',
                  full_name: 'Dr. Elena Vance',
                  role: 'educator',
                },
                error: null,
              }),
            }),
            in: async () => ({
              data: [
                { id: 'stu-older', full_name: 'Older Student', email: 'older@student.edu', engagement_status: 'At-Risk' },
                { id: 'stu-newer', full_name: 'Newer Student', email: 'newer@student.edu', engagement_status: 'Struggling' },
              ],
              error: null,
            }),
          }),
        };
      }
      if (table === 'messages') {
        return {
          select: () => ({
            order: () => ({
              limit: async () => ({
                data: [
                  {
                    conversation_student_id: 'stu-newer',
                    content: 'Newest message',
                    message_type: 'custom_message',
                    created_at: '2026-10-15T12:00:00Z',
                    receiver_id: 'edu-1',
                    is_read: false,
                  },
                  {
                    conversation_student_id: 'stu-older',
                    content: 'Older message',
                    message_type: 'custom_message',
                    created_at: '2026-10-14T12:00:00Z',
                    receiver_id: 'stu-older',
                    is_read: true,
                  },
                ],
                error: null,
              }),
            }),
          }),
        };
      }
      return { select: () => ({}) };
    });

    const res = await invokeExpressApp(app, {
      method: 'GET',
      url: '/api/messages/conversations',
      headers: { Authorization: 'Bearer edu-token' },
    });

    expect(res.status).toBe(200);
    expect(res.body.conversations).toHaveLength(2);
    expect(res.body.conversations[0].studentId).toBe('stu-newer');
    expect(res.body.conversations[1].studentId).toBe('stu-older');
  });
});
