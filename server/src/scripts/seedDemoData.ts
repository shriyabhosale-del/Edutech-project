import { getSupabaseAdmin } from '../config/supabase.js';
import { buildDefaultCourseConfig, SEED_ASSESSMENTS } from '../data/assessments.seed.js';
import { recalculateStudentProfile } from '../services/analyticsService.js';
import type { AssessmentDefinition, AttemptQuestionResult } from '../types/domain.js';

interface StudentBlueprint {
  name: string;
  email: string;
  attempts: Array<{
    assessmentIndex: number;
    targetScorePct: number;
    daysAgo: number;
    weakConcepts?: string[];
  }>;
}

const STUDENT_BLUEPRINTS: StudentBlueprint[] = [
  // Engaged students (14)
  { name: 'Aarav Sharma', email: 'aarav.sharma@student.edu', attempts: [{ assessmentIndex: 0, targetScorePct: 85, daysAgo: 2 }, { assessmentIndex: 2, targetScorePct: 90, daysAgo: 5 }, { assessmentIndex: 4, targetScorePct: 88, daysAgo: 8 }] },
  { name: 'Maya Lin', email: 'maya.lin@student.edu', attempts: [{ assessmentIndex: 1, targetScorePct: 92, daysAgo: 1 }, { assessmentIndex: 3, targetScorePct: 85, daysAgo: 4 }, { assessmentIndex: 5, targetScorePct: 90, daysAgo: 9 }] },
  { name: 'Liam OConnor', email: 'liam.oconnor@student.edu', attempts: [{ assessmentIndex: 0, targetScorePct: 78, daysAgo: 3 }, { assessmentIndex: 4, targetScorePct: 82, daysAgo: 7 }] },
  { name: 'Sofia Rodriguez', email: 'sofia.rodriguez@student.edu', attempts: [{ assessmentIndex: 2, targetScorePct: 88, daysAgo: 2 }, { assessmentIndex: 3, targetScorePct: 91, daysAgo: 6 }, { assessmentIndex: 0, targetScorePct: 84, daysAgo: 11 }] },
  { name: 'Noah Kim', email: 'noah.kim@student.edu', attempts: [{ assessmentIndex: 4, targetScorePct: 95, daysAgo: 1 }, { assessmentIndex: 5, targetScorePct: 92, daysAgo: 5 }] },
  { name: 'Zara Patel', email: 'zara.patel@student.edu', attempts: [{ assessmentIndex: 0, targetScorePct: 80, daysAgo: 4 }, { assessmentIndex: 2, targetScorePct: 85, daysAgo: 9 }, { assessmentIndex: 4, targetScorePct: 80, daysAgo: 13 }] },
  { name: 'Ethan Brooks', email: 'ethan.brooks@student.edu', attempts: [{ assessmentIndex: 1, targetScorePct: 75, daysAgo: 3 }, { assessmentIndex: 3, targetScorePct: 78, daysAgo: 8 }] },
  { name: 'Chloe Nguyen', email: 'chloe.nguyen@student.edu', attempts: [{ assessmentIndex: 0, targetScorePct: 90, daysAgo: 2 }, { assessmentIndex: 4, targetScorePct: 90, daysAgo: 6 }, { assessmentIndex: 2, targetScorePct: 65, daysAgo: 1 }] }, // Single isolated dip against strong baseline
  { name: 'Lucas Fernandez', email: 'lucas.fernandez@student.edu', attempts: [{ assessmentIndex: 2, targetScorePct: 72, daysAgo: 5 }, { assessmentIndex: 4, targetScorePct: 78, daysAgo: 2 }] },
  { name: 'Amara Okafor', email: 'amara.okafor@student.edu', attempts: [{ assessmentIndex: 0, targetScorePct: 86, daysAgo: 3 }, { assessmentIndex: 2, targetScorePct: 89, daysAgo: 7 }, { assessmentIndex: 5, targetScorePct: 91, daysAgo: 10 }] },
  { name: 'Hannah Abbott', email: 'hannah.abbott@student.edu', attempts: [{ assessmentIndex: 1, targetScorePct: 76, daysAgo: 4 }, { assessmentIndex: 3, targetScorePct: 81, daysAgo: 9 }] },
  { name: 'Julian Vance', email: 'julian.vance@student.edu', attempts: [{ assessmentIndex: 4, targetScorePct: 84, daysAgo: 2 }, { assessmentIndex: 0, targetScorePct: 82, daysAgo: 6 }] },
  { name: 'Priya Nair', email: 'priya.nair@student.edu', attempts: [{ assessmentIndex: 2, targetScorePct: 94, daysAgo: 1 }, { assessmentIndex: 4, targetScorePct: 91, daysAgo: 4 }, { assessmentIndex: 0, targetScorePct: 89, daysAgo: 10 }] },
  { name: 'Owen Gallagher', email: 'owen.gallagher@student.edu', attempts: [{ assessmentIndex: 1, targetScorePct: 60, daysAgo: 14 }, { assessmentIndex: 3, targetScorePct: 68, daysAgo: 9 }, { assessmentIndex: 5, targetScorePct: 80, daysAgo: 4 }, { assessmentIndex: 0, targetScorePct: 85, daysAgo: 1 }] }, // Improving student

  // At-Risk students (11)
  { name: 'Daniel Morales', email: 'daniel.morales@student.edu', attempts: [{ assessmentIndex: 0, targetScorePct: 65, daysAgo: 5, weakConcepts: ['Electricity', 'Optics & Mirrors'] }, { assessmentIndex: 2, targetScorePct: 72, daysAgo: 2, weakConcepts: ['Acids, Bases & Salts'] }] }, // Avg 68.5 (<70 -> +2)
  { name: 'Nadia Hassan', email: 'nadia.hassan@student.edu', attempts: [{ assessmentIndex: 4, targetScorePct: 85, daysAgo: 12 }, { assessmentIndex: 5, targetScorePct: 75, daysAgo: 7 }, { assessmentIndex: 0, targetScorePct: 65, daysAgo: 2, weakConcepts: ['Electricity', 'Magnetism'] }] }, // Recent decline (+3)
  { name: 'Caleb Wright', email: 'caleb.wright@student.edu', attempts: [{ assessmentIndex: 2, targetScorePct: 82, daysAgo: 33 }, { assessmentIndex: 4, targetScorePct: 80, daysAgo: 28 }] }, // Inactive 28 calendar / >21 effective days (+3)
  { name: 'Elena Popov', email: 'elena.popov@student.edu', attempts: [{ assessmentIndex: 0, targetScorePct: 64, daysAgo: 6, weakConcepts: ['Laws of Motion', 'Refraction of Light'] }, { assessmentIndex: 1, targetScorePct: 73, daysAgo: 2 }] }, // Avg <70 (+2)
  { name: 'Marcus Reed', email: 'marcus.reed@student.edu', attempts: [{ assessmentIndex: 2, targetScorePct: 88, daysAgo: 14 }, { assessmentIndex: 3, targetScorePct: 84, daysAgo: 9 }, { assessmentIndex: 4, targetScorePct: 62, daysAgo: 3, weakConcepts: ['Trigonometry', 'Quadratic Equations'] }] },
  { name: 'Tessa Laurent', email: 'tessa.laurent@student.edu', attempts: [{ assessmentIndex: 0, targetScorePct: 78, daysAgo: 32 }, { assessmentIndex: 2, targetScorePct: 76, daysAgo: 27 }] }, // Inactive (+3)
  { name: 'Rohan Mehta', email: 'rohan.mehta@student.edu', attempts: [{ assessmentIndex: 4, targetScorePct: 84, daysAgo: 10 }, { assessmentIndex: 5, targetScorePct: 65, daysAgo: 3, weakConcepts: ['Trigonometry', 'Coordinate Geometry'] }] }, // Decline (+3)
  { name: 'Grace Park', email: 'grace.park@student.edu', attempts: [{ assessmentIndex: 1, targetScorePct: 66, daysAgo: 5, weakConcepts: ['Electricity'] }, { assessmentIndex: 3, targetScorePct: 71, daysAgo: 2 }] }, // Avg <70 (+2)
  { name: 'Isaiah Grant', email: 'isaiah.grant@student.edu', attempts: [{ assessmentIndex: 0, targetScorePct: 79, daysAgo: 34 }, { assessmentIndex: 4, targetScorePct: 75, daysAgo: 29 }] }, // Inactive (+3)
  { name: 'Nora Lindqvist', email: 'nora.lindqvist@student.edu', attempts: [{ assessmentIndex: 2, targetScorePct: 86, daysAgo: 15 }, { assessmentIndex: 3, targetScorePct: 72, daysAgo: 8 }, { assessmentIndex: 4, targetScorePct: 68, daysAgo: 2, weakConcepts: ['Arithmetic Progressions', 'Probability'] }] },
  { name: 'Victor Chen', email: 'victor.chen@student.edu', attempts: [{ assessmentIndex: 0, targetScorePct: 68, daysAgo: 4, weakConcepts: ['Optics & Mirrors'] }, { assessmentIndex: 2, targetScorePct: 70, daysAgo: 1 }] },

  // Struggling students (7)
  { name: 'Tyler Jenkins', email: 'tyler.jenkins@student.edu', attempts: [{ assessmentIndex: 0, targetScorePct: 60, daysAgo: 12, weakConcepts: ['Electricity', 'Optics & Mirrors'] }, { assessmentIndex: 2, targetScorePct: 55, daysAgo: 6, weakConcepts: ['Chemical Equations', 'Acids, Bases & Salts'] }, { assessmentIndex: 4, targetScorePct: 50, daysAgo: 2, weakConcepts: ['Quadratic Equations', 'Trigonometry'] }] },
  { name: 'Kira Volkov', email: 'kira.volkov@student.edu', attempts: [{ assessmentIndex: 0, targetScorePct: 80, daysAgo: 36 }, { assessmentIndex: 2, targetScorePct: 58, daysAgo: 30, weakConcepts: ['Carbon Compounds', 'Acids, Bases & Salts'] }, { assessmentIndex: 4, targetScorePct: 54, daysAgo: 27, weakConcepts: ['Trigonometry'] }] },
  { name: 'Devon Brooks', email: 'devon.brooks@student.edu', attempts: [{ assessmentIndex: 1, targetScorePct: 55, daysAgo: 8, weakConcepts: ['Electricity', 'Work & Energy'] }, { assessmentIndex: 3, targetScorePct: 48, daysAgo: 3, weakConcepts: ['Chemical Reactions', 'Metals & Non-Metals'] }] },
  { name: 'Samira Al-Mansoor', email: 'samira.mansoor@student.edu', attempts: [{ assessmentIndex: 4, targetScorePct: 78, daysAgo: 18 }, { assessmentIndex: 5, targetScorePct: 55, daysAgo: 9, weakConcepts: ['Quadratic Equations', 'Trigonometry'] }, { assessmentIndex: 0, targetScorePct: 52, daysAgo: 3, weakConcepts: ['Electricity'] }] },
  { name: 'Blake Foster', email: 'blake.foster@student.edu', attempts: [{ assessmentIndex: 0, targetScorePct: 62, daysAgo: 31, weakConcepts: ['Laws of Motion'] }, { assessmentIndex: 2, targetScorePct: 55, daysAgo: 26, weakConcepts: ['Periodic Classification'] }] },
  { name: 'Yuki Tanaka', email: 'yuki.tanaka@student.edu', attempts: [{ assessmentIndex: 2, targetScorePct: 60, daysAgo: 7, weakConcepts: ['Carbon Compounds'] }, { assessmentIndex: 4, targetScorePct: 50, daysAgo: 2, weakConcepts: ['Coordinate Geometry', 'Trigonometry'] }] },
  { name: 'Mateo Silva', email: 'mateo.silva@student.edu', attempts: [{ assessmentIndex: 0, targetScorePct: 76, daysAgo: 14 }, { assessmentIndex: 1, targetScorePct: 56, daysAgo: 8, weakConcepts: ['Electricity', 'Magnetism'] }, { assessmentIndex: 3, targetScorePct: 52, daysAgo: 3, weakConcepts: ['Chemical Equations'] }] },

  // Insufficient Data students (4)
  { name: 'Aria Montgomery', email: 'aria.montgomery@student.edu', attempts: [{ assessmentIndex: 0, targetScorePct: 80, daysAgo: 2 }] },
  { name: 'Leo Sterling', email: 'leo.sterling@student.edu', attempts: [{ assessmentIndex: 4, targetScorePct: 65, daysAgo: 1 }] },
  { name: 'Freya Lind', email: 'freya.lind@student.edu', attempts: [] },
  { name: 'Sanjay Kapoor', email: 'sanjay.kapoor@student.edu', attempts: [{ assessmentIndex: 2, targetScorePct: 75, daysAgo: 3 }] },
];

function buildDeterministicAttempt(
  studentId: string,
  assessment: AssessmentDefinition,
  targetScorePct: number,
  daysAgo: number,
  weakConcepts: string[] = []
) {
  const questions = assessment.questions;
  const totalQuestions = questions.length;
  const desiredCorrect = Math.round((targetScorePct / 100) * totalQuestions);

  // Prioritize marking weakConcepts wrong first so analytics accurately surfaces weak topics
  const sortedIndices = questions
    .map((q, idx) => ({ idx, isWeak: weakConcepts.includes(q.concept) }))
    .sort((a, b) => Number(a.isWeak) - Number(b.isWeak));

  const correctSet = new Set(sortedIndices.slice(0, desiredCorrect).map((item) => item.idx));

  const selectedAnswers: Record<string, number> = {};
  const questionResults: AttemptQuestionResult[] = questions.map((q, idx) => {
    const isCorrect = correctSet.has(idx);
    const selectedIndex = isCorrect ? q.correctOptionIndex : (q.correctOptionIndex + 1) % 4;
    selectedAnswers[q.id] = selectedIndex;
    return {
      questionId: q.id,
      concept: q.concept,
      prompt: q.prompt,
      options: q.options,
      selectedIndex,
      correctIndex: q.correctOptionIndex,
      isCorrect,
      explanation: q.explanation,
    };
  });

  const correctCount = questionResults.filter((r) => r.isCorrect).length;
  const score = Math.round((correctCount / totalQuestions) * 10000) / 100;
  const submittedAt = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();

  return {
    student_id: studentId,
    assessment_id: assessment.id,
    subject: assessment.subject,
    mode: assessment.mode,
    question_ids: questions.map((q) => q.id),
    selected_answers: selectedAnswers,
    question_results: questionResults,
    score,
    correct_count: correctCount,
    total_questions: totalQuestions,
    submitted_at: submittedAt,
  };
}

async function ensureAuthUser(
  email: string,
  password: string,
  fullName: string,
  role: 'educator' | 'student'
): Promise<string> {
  const admin = getSupabaseAdmin();
  const { data: listData } = await admin.auth.admin.listUsers({ perPage: 1000 });
  const existing = listData?.users?.find((u) => u.email?.toLowerCase() === email.toLowerCase());

  if (existing) {
    await admin.from('profiles').upsert(
      {
        id: existing.id,
        email,
        full_name: fullName,
        role,
      },
      { onConflict: 'id' }
    );
    return existing.id;
  }

  const { data: created, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  });

  if (error || !created.user) {
    throw new Error(`Failed creating auth user ${email}: ${error?.message}`);
  }

  await admin.from('profiles').upsert(
    {
      id: created.user.id,
      email,
      full_name: fullName,
      role,
    },
    { onConflict: 'id' }
  );

  return created.user.id;
}

async function seed() {
  const admin = getSupabaseAdmin();
  console.log('1/5 Seeding course configuration...');
  const courseConfig = buildDefaultCourseConfig();
  await admin.from('course_config').upsert(courseConfig, { onConflict: 'id' });

  console.log('2/5 Seeding 6 assessments and 120 10th-grade MCQs...');
  for (const assessment of SEED_ASSESSMENTS) {
    await admin.from('assessments').upsert(
      {
        id: assessment.id,
        title: assessment.title,
        subject: assessment.subject,
        mode: assessment.mode,
        grade_level: assessment.gradeLevel,
        description: assessment.description,
        question_count: assessment.questionCount,
      },
      { onConflict: 'id' }
    );

    const questionRows = assessment.questions.map((q) => ({
      id: q.id,
      assessment_id: q.assessmentId,
      subject: q.subject,
      concept: q.concept,
      prompt: q.prompt,
      options: q.options,
      correct_option_index: q.correctOptionIndex,
      explanation: q.explanation,
      order_index: q.orderIndex,
    }));

    const { error: qErr } = await admin.from('questions').upsert(questionRows, { onConflict: 'id' });
    if (qErr) throw new Error(`Failed seeding questions for ${assessment.id}: ${qErr.message}`);
  }

  console.log('3/5 Ensuring Educator admin account (admin@example.com / admin123)...');
  const educatorId = await ensureAuthUser(
    'admin@example.com',
    'admin123',
    'Dr. Elena Vance',
    'educator'
  );

  console.log(`4/5 Seeding ${STUDENT_BLUEPRINTS.length} mock student records & historical attempts...`);
  const seededStudentIds: string[] = [];

  for (const blueprint of STUDENT_BLUEPRINTS) {
    const studentId = await ensureAuthUser(
      blueprint.email,
      'student123',
      blueprint.name,
      'student'
    );
    seededStudentIds.push(studentId);

    const { count: existingAttemptCount } = await admin
      .from('attempts')
      .select('id', { count: 'exact', head: true })
      .eq('student_id', studentId);

    if ((existingAttemptCount || 0) === 0 && blueprint.attempts.length > 0) {
      const attemptRows = blueprint.attempts.map((a) =>
        buildDeterministicAttempt(
          studentId,
          SEED_ASSESSMENTS[a.assessmentIndex],
          a.targetScorePct,
          a.daysAgo,
          a.weakConcepts
        )
      );
      const { error: attErr } = await admin.from('attempts').insert(attemptRows);
      if (attErr) throw new Error(`Failed inserting attempts for ${blueprint.email}: ${attErr.message}`);
    }

    await recalculateStudentProfile(admin, studentId);
  }

  console.log('5/5 Seeding sample notebook entries and educator-student messages...');
  const sampleStudentId = seededStudentIds[14]; // Daniel Morales (At-Risk)
  const sampleStrugglingId = seededStudentIds[25]; // Tyler Jenkins (Struggling)

  const { count: existingNotes } = await admin
    .from('notes')
    .select('id', { count: 'exact', head: true })
    .eq('student_id', sampleStudentId);

  if ((existingNotes || 0) === 0) {
    await admin.from('notes').insert([
      {
        student_id: sampleStudentId,
        title: 'Ohm’s Law & Parallel Circuits Formula Sheet',
        subject_tag: 'Physics',
        content: 'V = I * R\nParallel resistance: 1/R_eq = 1/R1 + 1/R2\nSeries resistance: R_eq = R1 + R2\nRemember to convert kW to Watts before calculating kWh!',
      },
      {
        student_id: sampleStudentId,
        title: 'Acids & Bases Quick Notes',
        subject_tag: 'Chemistry',
        content: 'Phenolphthalein turns pink in basic solutions.\nBaking soda = NaHCO3.\nNeutralization: Acid + Base -> Salt + Water.',
      },
    ]);
  }

  const { count: existingMessages } = await admin
    .from('messages')
    .select('id', { count: 'exact', head: true });

  if ((existingMessages || 0) === 0) {
    await admin.from('messages').insert([
      {
        conversation_student_id: sampleStrugglingId,
        sender_id: educatorId,
        receiver_id: sampleStrugglingId,
        message_type: 'custom_message',
        content: 'Hi Tyler, I noticed your recent scores in Electricity and Quadratic Equations dipped below 70%. Let’s focus on one concept at a time this week—reply here with whichever topic feels trickiest!',
        metadata: { senderRole: 'educator', senderName: 'Dr. Elena Vance' },
      },
      {
        conversation_student_id: sampleStrugglingId,
        sender_id: sampleStrugglingId,
        receiver_id: educatorId,
        message_type: 'custom_message',
        content: 'Thanks Dr. Vance! Parallel resistor calculations and finding the discriminant in quadratics are what confused me most.',
        metadata: { senderRole: 'student', senderName: 'Tyler Jenkins' },
      },
      {
        conversation_student_id: sampleStudentId,
        sender_id: educatorId,
        receiver_id: sampleStudentId,
        message_type: 'custom_message',
        content: 'Hi Daniel, great effort completing your Physics and Chemistry checks! Review your Optics & Mirrors misses before Friday’s checkpoint.',
        metadata: { senderRole: 'educator', senderName: 'Dr. Elena Vance' },
      },
    ]);
  }

  console.log('Seed complete! Demo logins:');
  console.log('  Educator: admin@example.com / admin123');
  console.log('  Sample Student: tyler.jenkins@student.edu / student123');
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
