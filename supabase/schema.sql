-- EduPulse AI Student Engagement Platform — Supabase PostgreSQL Schema
-- Run this script in the Supabase SQL Editor before seeding demo data.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Profiles (extends auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('educator', 'student')),
  engagement_status TEXT NOT NULL DEFAULT 'Insufficient Data'
    CHECK (engagement_status IN ('Engaged', 'At-Risk', 'Struggling', 'Insufficient Data')),
  risk_score INTEGER,
  risk_reasons JSONB NOT NULL DEFAULT '[]'::jsonb,
  average_score NUMERIC(5,2),
  attempt_count INTEGER NOT NULL DEFAULT 0,
  last_active_at TIMESTAMPTZ,
  weak_topics JSONB NOT NULL DEFAULT '[]'::jsonb,
  risk_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_role_status ON public.profiles(role, engagement_status);
CREATE INDEX IF NOT EXISTS idx_profiles_last_active ON public.profiles(last_active_at DESC);
CREATE INDEX IF NOT EXISTS idx_profiles_name_email ON public.profiles(full_name, email);

-- 2. Assessments
CREATE TABLE IF NOT EXISTS public.assessments (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  subject TEXT NOT NULL CHECK (subject IN ('Physics', 'Chemistry', 'Mathematics')),
  mode TEXT NOT NULL CHECK (mode IN ('quiz', 'practice')),
  grade_level TEXT NOT NULL DEFAULT '10th Grade',
  description TEXT NOT NULL,
  question_count INTEGER NOT NULL DEFAULT 20,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_assessments_subject_mode ON public.assessments(subject, mode);

-- 3. Questions
CREATE TABLE IF NOT EXISTS public.questions (
  id TEXT PRIMARY KEY,
  assessment_id TEXT NOT NULL REFERENCES public.assessments(id) ON DELETE CASCADE,
  subject TEXT NOT NULL CHECK (subject IN ('Physics', 'Chemistry', 'Mathematics')),
  concept TEXT NOT NULL,
  prompt TEXT NOT NULL,
  options JSONB NOT NULL,
  correct_option_index INTEGER NOT NULL CHECK (correct_option_index BETWEEN 0 AND 3),
  explanation TEXT NOT NULL,
  order_index INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_questions_assessment ON public.questions(assessment_id, order_index);

-- 4. Attempts (immutable historical records)
CREATE TABLE IF NOT EXISTS public.attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  assessment_id TEXT NOT NULL REFERENCES public.assessments(id) ON DELETE CASCADE,
  subject TEXT NOT NULL CHECK (subject IN ('Physics', 'Chemistry', 'Mathematics')),
  mode TEXT NOT NULL CHECK (mode IN ('quiz', 'practice')),
  question_ids JSONB NOT NULL,
  selected_answers JSONB NOT NULL,
  question_results JSONB NOT NULL,
  score NUMERIC(5,2) NOT NULL,
  correct_count INTEGER NOT NULL,
  total_questions INTEGER NOT NULL,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_attempts_student_submitted ON public.attempts(student_id, submitted_at ASC);
CREATE INDEX IF NOT EXISTS idx_attempts_assessment ON public.attempts(assessment_id);
CREATE INDEX IF NOT EXISTS idx_attempts_submitted_at ON public.attempts(submitted_at DESC);

-- 5. Notes (Student Notebooks)
CREATE TABLE IF NOT EXISTS public.notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL DEFAULT 'Untitled Note',
  content TEXT NOT NULL DEFAULT '',
  subject_tag TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notes_student_updated ON public.notes(student_id, updated_at DESC);

-- 6. Messages (3-second polling inbox between Educator and Student)
CREATE TABLE IF NOT EXISTS public.messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  receiver_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  message_type TEXT NOT NULL DEFAULT 'custom_message'
    CHECK (message_type IN ('custom_message', 'ai_quiz', 'ai_youtube')),
  content TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_messages_conversation_created
  ON public.messages(conversation_student_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_messages_receiver_created
  ON public.messages(receiver_id, created_at DESC);

-- 7. Interventions (Audit log of educator actions; outcome tracking deferred to Phase 2)
CREATE TABLE IF NOT EXISTS public.interventions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  educator_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  intervention_type TEXT NOT NULL CHECK (intervention_type IN ('ai_quiz', 'ai_youtube', 'custom_message')),
  message_id UUID REFERENCES public.messages(id) ON DELETE SET NULL,
  weak_topics JSONB NOT NULL DEFAULT '[]'::jsonb,
  summary TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_interventions_student_created
  ON public.interventions(student_id, created_at DESC);

-- 8. Course Progression & Threshold Configuration
CREATE TABLE IF NOT EXISTS public.course_config (
  id TEXT PRIMARY KEY DEFAULT 'default',
  course_name TEXT NOT NULL,
  course_start_date DATE NOT NULL,
  course_duration_weeks INTEGER NOT NULL DEFAULT 12,
  stages JSONB NOT NULL,
  assessment_schedule JSONB NOT NULL,
  risk_weights JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Helper function for RLS role check
CREATE OR REPLACE FUNCTION public.is_educator()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'educator'
  );
$$;

-- Trigger to auto-create profile on Supabase Auth signup (email/password or Google OAuth)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  assigned_role TEXT;
  derived_name TEXT;
BEGIN
  IF LOWER(COALESCE(NEW.email, '')) = 'admin@example.com' THEN
    assigned_role := 'educator';
  ELSE
    assigned_role := 'student';
  END IF;

  derived_name := COALESCE(
    NEW.raw_user_meta_data ->> 'full_name',
    NEW.raw_user_meta_data ->> 'name',
    SPLIT_PART(COALESCE(NEW.email, 'Student'), '@', 1)
  );

  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (NEW.id, NEW.email, derived_name, assigned_role)
  ON CONFLICT (id) DO UPDATE
    SET email = EXCLUDED.email,
        full_name = COALESCE(NULLIF(public.profiles.full_name, ''), EXCLUDED.full_name),
        updated_at = NOW();

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Enable Row Level Security across all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.interventions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_config ENABLE ROW LEVEL SECURITY;

-- Profiles RLS
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
CREATE POLICY "Users can view own profile"
  ON public.profiles FOR SELECT
  USING (id = auth.uid() OR public.is_educator());

DROP POLICY IF EXISTS "Users can update own display name" ON public.profiles;
CREATE POLICY "Users can update own display name"
  ON public.profiles FOR UPDATE
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid() AND role = (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid()));

-- Assessments RLS
DROP POLICY IF EXISTS "Authenticated users can read assessments" ON public.assessments;
CREATE POLICY "Authenticated users can read assessments"
  ON public.assessments FOR SELECT
  TO authenticated
  USING (TRUE);

-- Questions RLS (Educators only directly; students retrieve sanitized questions via backend API)
DROP POLICY IF EXISTS "Educators can read full questions" ON public.questions;
CREATE POLICY "Educators can read full questions"
  ON public.questions FOR SELECT
  USING (public.is_educator());

-- Attempts RLS
DROP POLICY IF EXISTS "Students read own attempts and educators read all" ON public.attempts;
CREATE POLICY "Students read own attempts and educators read all"
  ON public.attempts FOR SELECT
  USING (student_id = auth.uid() OR public.is_educator());

DROP POLICY IF EXISTS "Students insert own attempts" ON public.attempts;
CREATE POLICY "Students insert own attempts"
  ON public.attempts FOR INSERT
  WITH CHECK (student_id = auth.uid());

-- Notes RLS
DROP POLICY IF EXISTS "Students manage own notes" ON public.notes;
CREATE POLICY "Students manage own notes"
  ON public.notes FOR ALL
  USING (student_id = auth.uid())
  WITH CHECK (student_id = auth.uid());

-- Messages RLS
DROP POLICY IF EXISTS "Users read own conversations" ON public.messages;
CREATE POLICY "Users read own conversations"
  ON public.messages FOR SELECT
  USING (
    conversation_student_id = auth.uid()
    OR sender_id = auth.uid()
    OR receiver_id = auth.uid()
    OR public.is_educator()
  );

DROP POLICY IF EXISTS "Users send own messages" ON public.messages;
CREATE POLICY "Users send own messages"
  ON public.messages FOR INSERT
  WITH CHECK (sender_id = auth.uid());

-- Interventions RLS
DROP POLICY IF EXISTS "Educators manage interventions" ON public.interventions;
CREATE POLICY "Educators manage interventions"
  ON public.interventions FOR ALL
  USING (public.is_educator())
  WITH CHECK (public.is_educator());

-- Course config RLS
DROP POLICY IF EXISTS "Authenticated users read course config" ON public.course_config;
CREATE POLICY "Authenticated users read course config"
  ON public.course_config FOR SELECT
  TO authenticated
  USING (TRUE);

DROP POLICY IF EXISTS "Educators update course config" ON public.course_config;
CREATE POLICY "Educators update course config"
  ON public.course_config FOR UPDATE
  USING (public.is_educator())
  WITH CHECK (public.is_educator());
