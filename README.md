# EduPulse — AI-Powered Student Engagement Platform (MVP)

An AI-powered Educator Assistant and Student Assessment Portal designed to detect disengaging learners early, surface weak academic concepts from actual assessment data, and deliver targeted interventions via Groq (`openai/gpt-oss-120b`) and Supabase.

## Setup Instructions

### 1. Create Supabase Project & Run Schema
1. Create a new project in [Supabase](https://supabase.com).
2. Open the **SQL Editor** and run [`supabase/schema.sql`](supabase/schema.sql).
3. *(Optional for Google OAuth)* Enable the **Google** provider under **Authentication → Providers** in Supabase and set your redirect URL to `http://localhost:5173`.

### 2. Configure Environment Variables
Copy `.env.example` to `.env` in the repository root and fill in your credentials:
- `SUPABASE_URL` & `VITE_SUPABASE_URL`
- `SUPABASE_ANON_KEY` & `VITE_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (backend only)
- `GROQ_API_KEY` (backend only)
- `GROQ_MODEL=openai/gpt-oss-120b`

### 3. Install Dependencies & Seed Demo Cohort
```bash
npm install
npm --prefix server install
npm --prefix client install
npm run seed
```
Running `npm run seed` provisions:
- Educator account: `admin@example.com` / `admin123`
- 6 pre-built 10th-grade assessments (`Quiz Yourself` and `Practice Makes Perfect` for Physics, Chemistry, and Mathematics — 120 MCQs total)
- 36 mock students across `Engaged`, `At-Risk`, `Struggling`, and `Insufficient Data` categories with realistic historical attempts, notes, and messages

### 4. Run Development Servers & Tests
```bash
npm run dev
npm test
npm run build
```
- Frontend runs at `http://localhost:5173`
- Backend API runs at `http://localhost:4000`
