import { useCallback, useEffect, useState } from 'react';
import { AuthPage } from './components/auth/AuthPage';
import { EducatorWorkspace } from './components/educator/EducatorWorkspace';
import { StudentWorkspace } from './components/student/StudentWorkspace';
import { apiRequest } from './lib/api';
import { supabase } from './lib/supabase';
import type { UserProfile } from './types';

export function App() {
  const [sessionReady, setSessionReady] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const syncProfile = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    if (!data.session) {
      setUserProfile(null);
      setSessionReady(true);
      return;
    }

    try {
      const res = await apiRequest<{ user: UserProfile }>('/auth/me');
      setUserProfile(res.user);
      setAuthError(null);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to load profile.');
      setUserProfile(null);
    } finally {
      setSessionReady(true);
    }
  }, []);

  useEffect(() => {
    syncProfile();
    const { data: subscription } = supabase.auth.onAuthStateChange(() => {
      syncProfile();
    });
    return () => {
      subscription.subscription.unsubscribe();
    };
  }, [syncProfile]);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    setUserProfile(null);
  };

  if (!sessionReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FDF9FB]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-purple-200 border-t-purple-700" />
          <p className="text-sm font-semibold text-[#6B5A6E]">
            Loading EduPulse workspace...
          </p>
        </div>
      </div>
    );
  }

  if (authError && !userProfile) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#FDF9FB] p-6 text-center">
        <div className="max-w-md rounded-2xl border border-rose-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-rose-800">Workspace Connection Issue</h2>
          <p className="mt-2 text-sm text-[#47384B]">{authError}</p>
          <button
            type="button"
            onClick={handleSignOut}
            className="mt-4 rounded-xl bg-purple-700 px-4 py-2 text-xs font-bold text-white cursor-pointer"
          >
            Return to Sign In
          </button>
        </div>
      </div>
    );
  }

  if (!userProfile) {
    return <AuthPage />;
  }

  if (userProfile.role === 'educator') {
    return <EducatorWorkspace user={userProfile} onSignOut={handleSignOut} />;
  }

  return <StudentWorkspace user={userProfile} onSignOut={handleSignOut} />;
}

export default App;
