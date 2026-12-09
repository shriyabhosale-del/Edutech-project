import { LogOut, Sparkles } from 'lucide-react';
import type { ReactNode } from 'react';
import type { UserProfile } from '../../types';

export interface NavTabItem {
  id: string;
  label: string;
  icon: ReactNode;
  badge?: number;
}

interface BrandHeaderProps {
  user: UserProfile;
  tabs: NavTabItem[];
  activeTab: string;
  onSelectTab: (id: string) => void;
  onSignOut: () => void;
}

export function BrandHeader({
  user,
  tabs,
  activeTab,
  onSelectTab,
  onSignOut,
}: BrandHeaderProps) {
  const isEducator = user.role === 'educator';

  return (
    <header className="sticky top-0 z-30 border-b border-rose-200/70 bg-white/95 backdrop-blur-md">
      <div className="h-1 w-full bg-gradient-to-r from-purple-700 via-rose-500 to-orange-500" />
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-purple-700 via-rose-600 to-orange-500 text-white shadow-sm shadow-purple-500/20">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-lg font-extrabold tracking-tight text-[#1F1629]">
                  EduPulse
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider ${
                    isEducator
                      ? 'bg-purple-100 text-purple-800 border border-purple-200'
                      : 'bg-orange-100 text-orange-800 border border-orange-200'
                  }`}
                >
                  {isEducator ? 'Educator Assistant' : 'Student Portal'}
                </span>
              </div>
              <p className="hidden text-xs text-[#6B5A6E] sm:block">
                AI-Powered Student Engagement & Retention Platform
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold text-[#1F1629]">{user.full_name}</p>
              <p className="text-xs text-[#6B5A6E]">{user.email}</p>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50/70 px-3 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 hover:text-rose-900 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav
          aria-label="Primary Workspace Tabs"
          className="-mb-px flex gap-1 overflow-x-auto pb-0"
        >
          {tabs.map((tab) => {
            const active = tab.id === activeTab;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectTab(tab.id)}
                className={`group relative inline-flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-3 text-sm font-semibold transition cursor-pointer ${
                  active
                    ? 'border-purple-700 text-purple-800 bg-purple-50/60 rounded-t-lg'
                    : 'border-transparent text-[#6B5A6E] hover:border-rose-300 hover:text-[#1F1629]'
                }`}
              >
                <span className={active ? 'text-purple-700' : 'text-[#8E7A93] group-hover:text-rose-500'}>
                  {tab.icon}
                </span>
                <span>{tab.label}</span>
                {typeof tab.badge === 'number' && tab.badge > 0 && (
                  <span className="rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
