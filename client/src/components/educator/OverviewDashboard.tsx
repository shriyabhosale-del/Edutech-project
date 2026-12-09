import { useEffect, useState } from 'react';
import {
  BarChart3,
  CalendarClock,
  CheckCircle2,
  Send,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiRequest } from '../../lib/api';
import type { CohortOverviewResponse, EngagementStatus } from '../../types';
import { StatusBadge } from '../ui/StatusBadge';

const CATEGORY_COLORS: Record<EngagementStatus, string> = {
  Engaged: '#7C3AED',           // Bold purple
  'At-Risk': '#F97316',         // Bold warm orange
  Struggling: '#E11D48',        // Bold rose pink
  'Insufficient Data': '#B8A2B9', // Subtle plum-grey
};

export function OverviewDashboard({
  onSelectStatusFilter,
}: {
  onSelectStatusFilter?: (status: EngagementStatus) => void;
}) {
  const [data, setData] = useState<CohortOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiRequest<CohortOverviewResponse>('/educator/overview');
        if (active) {
          setData(res);
          setError(null);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Failed to load dashboard overview.');
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-32 animate-pulse rounded-2xl bg-rose-100/50" />
        ))}
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-2xl border border-rose-300 bg-rose-50 p-6 text-sm font-semibold text-rose-800">
        {error || 'Unable to load cohort overview.'}
      </div>
    );
  }

  const engaged = data.categories.find((c) => c.category === 'Engaged');
  const atRisk = data.categories.find((c) => c.category === 'At-Risk');
  const struggling = data.categories.find((c) => c.category === 'Struggling');
  const insufficient = data.categories.find((c) => c.category === 'Insufficient Data');

  return (
    <div className="space-y-6">
      {/* Course Progression Context Banner */}
      <div className="rounded-2xl border border-purple-200/80 bg-gradient-to-r from-purple-900 via-rose-800 to-orange-700 p-6 text-white shadow-md">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">
              <CalendarClock className="h-3.5 w-3.5 text-orange-200" />
              <span>
                Week {data.courseProgression.currentWeek} of{' '}
                {data.courseProgression.courseDurationWeeks} •{' '}
                {data.courseProgression.stageName} Stage
              </span>
            </div>
            <h2 className="mt-3 text-2xl font-extrabold tracking-tight">
              {data.courseProgression.courseName} — Cohort Health
            </h2>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-purple-100">
              {data.courseProgression.stageDescription} Dynamic inactivity threshold:{' '}
              <strong className="text-white">
                {data.courseProgression.dynamicInactivityThresholdDays} effective days
              </strong>{' '}
              (scheduled academic breaks excluded automatically).
            </p>
          </div>

          <div className="flex gap-3">
            <div className="rounded-xl bg-white/15 px-4 py-3 text-center backdrop-blur-xs">
              <p className="text-[11px] uppercase tracking-wider text-purple-100">
                Total Students
              </p>
              <p className="text-2xl font-extrabold">{data.totalStudents}</p>
            </div>
            <div className="rounded-xl bg-white/15 px-4 py-3 text-center backdrop-blur-xs">
              <p className="text-[11px] uppercase tracking-wider text-purple-100">
                Attempts Logged
              </p>
              <p className="text-2xl font-extrabold">{data.totalAttempts}</p>
            </div>
            <div className="rounded-xl bg-white/15 px-4 py-3 text-center backdrop-blur-xs">
              <p className="text-[11px] uppercase tracking-wider text-purple-100">
                Interventions
              </p>
              <p className="text-2xl font-extrabold">{data.totalInterventions}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Category KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { item: engaged, accent: 'border-purple-200 bg-purple-50/50', text: 'text-purple-800' },
          { item: atRisk, accent: 'border-orange-200 bg-orange-50/60', text: 'text-orange-800' },
          { item: struggling, accent: 'border-rose-300 bg-rose-50/70', text: 'text-rose-800' },
          { item: insufficient, accent: 'border-[#E5D7E3] bg-[#FAF6F9]', text: 'text-[#5C4B60]' },
        ].map(({ item, accent, text }) =>
          item ? (
            <button
              key={item.category}
              type="button"
              onClick={() => onSelectStatusFilter?.(item.category)}
              className={`rounded-2xl border p-5 text-left shadow-xs transition hover:-translate-y-0.5 hover:shadow-md cursor-pointer ${accent}`}
            >
              <div className="flex items-center justify-between">
                <StatusBadge status={item.category} />
                <Users className="h-4 w-4 text-[#8E7A93]" />
              </div>
              <p className={`mt-4 text-3xl font-extrabold ${text}`}>
                {item.percentage}%
              </p>
              <p className="mt-1 text-xs font-medium text-[#6B5A6E]">
                {item.count} of {data.totalStudents} students
              </p>
            </button>
          ) : null
        )}
      </div>

      {/* Recharts Visualizations */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-rose-200/80 bg-white p-6 shadow-sm lg:col-span-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-[#1F1629]">
                Engagement Distribution (Pie)
              </h3>
              <p className="text-xs text-[#6B5A6E]">
                Calculated directly from verified Supabase student records
              </p>
            </div>
            <BarChart3 className="h-4 w-4 text-purple-700" />
          </div>

          <div className="mt-4 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.categories.filter((c) => c.count > 0)}
                  dataKey="count"
                  nameKey="category"
                  cx="50%"
                  cy="50%"
                  innerRadius={58}
                  outerRadius={98}
                  paddingAngle={3}
                  label={({ category, percentage }) => `${category}: ${percentage}%`}
                >
                  {data.categories
                    .filter((c) => c.count > 0)
                    .map((entry) => (
                      <Cell
                        key={entry.category}
                        fill={CATEGORY_COLORS[entry.category]}
                      />
                    ))}
                </Pie>
                <Tooltip
                  formatter={(value: number, name: string) => [
                    `${value} students`,
                    name,
                  ]}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-rose-200/80 bg-white p-6 shadow-sm lg:col-span-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-[#1F1629]">
                Cohort Breakdown by Category (Bar)
              </h3>
              <p className="text-xs text-[#6B5A6E]">
                Engaged vs At-Risk vs Struggling vs Insufficient Data
              </p>
            </div>
            <Send className="h-4 w-4 text-rose-600" />
          </div>

          <div className="mt-4 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.categories} margin={{ top: 10, right: 16, left: 0, bottom: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F3E6EE" />
                <XAxis dataKey="category" tick={{ fontSize: 11, fill: '#47384B' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#47384B' }} />
                <Tooltip
                  formatter={(value: number) => [`${value} students`, 'Count']}
                />
                <Bar dataKey="count" radius={[8, 8, 0, 0]}>
                  {data.categories.map((entry) => (
                    <Cell
                      key={entry.category}
                      fill={CATEGORY_COLORS[entry.category]}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Course Milestones */}
      <div className="rounded-2xl border border-rose-200/80 bg-white p-6 shadow-sm">
        <h3 className="text-base font-bold text-[#1F1629]">
          Course Progression Milestones
        </h3>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {data.courseProgression.milestones.map((m) => {
            const reached = data.courseProgression.currentWeek >= m.week;
            return (
              <div
                key={m.week}
                className={`rounded-xl border p-4 ${
                  reached
                    ? 'border-purple-200 bg-purple-50/60'
                    : 'border-rose-100 bg-[#FEFAFC]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-purple-700">
                    Week {m.week}
                  </span>
                  {reached && <CheckCircle2 className="h-4 w-4 text-purple-700" />}
                </div>
                <p className="mt-1.5 text-sm font-bold text-[#1F1629]">{m.title}</p>
                <p className="mt-1 text-xs text-[#6B5A6E]">
                  Target: {m.expectedAssessments} assessments
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
