import { useState } from 'react';
import { ArrowRight, GraduationCap, Lock, Mail, Sparkles, User } from 'lucide-react';
import { isSupabaseClientConfigured, supabase } from '../../lib/supabase';

export function AuthPage() {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);

    try {
      if (mode === 'login') {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInError) throw signInError;
      } else {
        if (!fullName.trim()) {
          throw new Error('Please enter your full name.');
        }
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { full_name: fullName.trim() },
          },
        });
        if (signUpError) throw signUpError;
        if (!data.session) {
          setInfo(
            'Registration succeeded! Please check your email to confirm your account, then sign in.'
          );
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError(null);
    setLoading(true);
    try {
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin,
        },
      });
      if (oauthError) throw oauthError;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#FDF8FB] via-[#FAF2F8] to-[#FFF7F2] flex flex-col justify-center px-4 py-10">
      <div className="mx-auto grid w-full max-w-5xl grid-cols-1 overflow-hidden rounded-3xl border border-rose-200/80 bg-white shadow-xl shadow-purple-900/5 lg:grid-cols-12">
        {/* Left editorial highlight panel */}
        <div className="relative flex flex-col justify-between bg-gradient-to-br from-purple-800 via-rose-700 to-orange-600 p-8 text-white lg:col-span-5 lg:p-10">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur-sm">
              <Sparkles className="h-3.5 w-3.5 text-orange-200" />
              <span>AI Student Retention Platform</span>
            </div>

            <h1 className="mt-6 text-3xl font-extrabold tracking-tight leading-tight">
              Spot disengagement early. Intervene with precision.
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-purple-100">
              EduPulse pairs deterministic, course-aware risk analytics with targeted
              Groq AI quizzes, curated YouTube study plans, and direct educator messaging.
            </p>
          </div>

          <div className="mt-8 space-y-3 rounded-2xl border border-white/20 bg-white/10 p-4 text-xs backdrop-blur-sm">
            <p className="font-bold uppercase tracking-wider text-orange-200">
              Demo Credentials
            </p>
            <div className="space-y-1.5 text-purple-50">
              <p>
                <span className="font-semibold text-white">Educator (Admin):</span>{' '}
                <code className="rounded bg-black/25 px-1.5 py-0.5">admin@example.com</code> /{' '}
                <code className="rounded bg-black/25 px-1.5 py-0.5">admin123</code>
              </p>
              <p>
                <span className="font-semibold text-white">Student:</span> Register any account
                or sign in with Google / seeded student emails.
              </p>
            </div>
          </div>
        </div>

        {/* Right auth form */}
        <div className="p-8 sm:p-10 lg:col-span-7">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-purple-100 text-purple-700">
                <GraduationCap className="h-5 w-5" />
              </div>
              <span className="text-xl font-extrabold text-[#1F1629]">EduPulse</span>
            </div>

            <div className="inline-flex rounded-xl bg-[#F8F1F5] p-1">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                  setInfo(null);
                }}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                  mode === 'login'
                    ? 'bg-white text-purple-800 shadow-xs'
                    : 'text-[#6B5A6E] hover:text-[#1F1629]'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError(null);
                  setInfo(null);
                }}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                  mode === 'register'
                    ? 'bg-white text-purple-800 shadow-xs'
                    : 'text-[#6B5A6E] hover:text-[#1F1629]'
                }`}
              >
                Register
              </button>
            </div>
          </div>

          <h2 className="mt-6 text-2xl font-bold text-[#1F1629]">
            {mode === 'login' ? 'Welcome back' : 'Create your student account'}
          </h2>
          <p className="mt-1 text-sm text-[#6B5A6E]">
            {mode === 'login'
              ? 'Sign in with your Supabase email or Google account.'
              : 'Access 10th-grade Physics, Chemistry, and Mathematics assessments.'}
          </p>

          {!isSupabaseClientConfigured && (
            <div className="mt-4 rounded-xl border border-orange-300 bg-orange-50 p-3 text-xs text-orange-900">
              <strong>Setup notice:</strong> Configure <code>VITE_SUPABASE_URL</code> and{' '}
              <code>VITE_SUPABASE_ANON_KEY</code> in <code>.env</code> to enable authentication.
            </div>
          )}

          {error && (
            <div className="mt-4 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">
              {error}
            </div>
          )}

          {info && (
            <div className="mt-4 rounded-xl border border-purple-300 bg-purple-50 px-4 py-3 text-xs font-semibold text-purple-800">
              {info}
            </div>
          )}

          <form onSubmit={handleEmailAuth} className="mt-6 space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-semibold text-[#47384B]">
                  Full Name
                </label>
                <div className="relative mt-1.5">
                  <User className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#9B87A0]" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Alex Morgan"
                    className="w-full rounded-xl border border-rose-200 bg-[#FDF9FB] py-2.5 pl-10 pr-4 text-sm text-[#1F1629] focus:border-purple-600 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#47384B]">
                Email Address
              </label>
              <div className="relative mt-1.5">
                <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#9B87A0]" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-rose-200 bg-[#FDF9FB] py-2.5 pl-10 pr-4 text-sm text-[#1F1629] focus:border-purple-600 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#47384B]">
                Password
              </label>
              <div className="relative mt-1.5">
                <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#9B87A0]" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-rose-200 bg-[#FDF9FB] py-2.5 pl-10 pr-4 text-sm text-[#1F1629] focus:border-purple-600 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                />
              </div>
            </div>

            {mode === 'register' && (
              <p className="text-[11px] text-[#6B5A6E]">
                By registering, you confirm you are 18 years of age or older.
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-purple-700 via-rose-600 to-orange-500 px-4 py-3 text-sm font-bold text-white shadow-md shadow-purple-500/20 transition hover:opacity-95 disabled:opacity-50 cursor-pointer"
            >
              <span>
                {loading
                  ? 'Please wait...'
                  : mode === 'login'
                    ? 'Sign In with Email'
                    : 'Create Student Account'}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-rose-100" />
            <span className="text-xs font-medium text-[#8E7A93]">or continue with</span>
            <div className="h-px flex-1 bg-rose-100" />
          </div>

          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={loading}
            className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-rose-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#1F1629] shadow-xs transition hover:border-purple-300 hover:bg-purple-50/40 disabled:opacity-50 cursor-pointer"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
            <span>Continue with Google</span>
          </button>
        </div>
      </div>
    </div>
  );
}
