import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Search, SlidersHorizontal } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import type { EngagementStatus, StudentListItem } from '../../types';
import { StatusBadge } from '../ui/StatusBadge';

interface StudentsListProps {
  initialStatusFilter?: EngagementStatus | 'All';
  onSelectStudent: (studentId: string) => void;
}

const FILTER_OPTIONS: Array<EngagementStatus | 'All'> = [
  'All',
  'Struggling',
  'At-Risk',
  'Engaged',
  'Insufficient Data',
];

export function StudentsList({
  initialStatusFilter = 'All',
  onSelectStudent,
}: StudentsListProps) {
  const [students, setStudents] = useState<StudentListItem[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<EngagementStatus | 'All'>(
    initialStatusFilter
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setStatusFilter(initialStatusFilter);
    setPage(1);
  }, [initialStatusFilter]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const fetchStudents = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: '20',
        status: statusFilter,
        search: debouncedSearch,
      });
      const res = await apiRequest<{
        students: StudentListItem[];
        pagination: {
          page: number;
          pageSize: number;
          totalCount: number;
          totalPages: number;
        };
      }>(`/educator/students?${params.toString()}`);

      setStudents(res.students);
      setTotalPages(res.pagination.totalPages);
      setTotalCount(res.pagination.totalCount);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch students.');
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, debouncedSearch]);

  useEffect(() => {
    fetchStudents();
  }, [fetchStudents]);

  return (
    <div className="space-y-5">
      {/* Search & Status Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-rose-200/80 bg-white p-4 shadow-sm">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#9B87A0]" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search students by name or email (server-side)..."
            className="w-full rounded-xl border border-rose-200 bg-[#FDF9FB] py-2.5 pl-10 pr-4 text-sm text-[#1F1629] placeholder-[#9B87A0] focus:border-purple-600 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#6B5A6E]">
            <SlidersHorizontal className="h-3.5 w-3.5 text-purple-700" />
            Status:
          </span>
          {FILTER_OPTIONS.map((opt) => {
            const active = statusFilter === opt;
            return (
              <button
                key={opt}
                type="button"
                onClick={() => {
                  setStatusFilter(opt);
                  setPage(1);
                }}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-purple-700 to-rose-600 text-white shadow-xs'
                    : 'border border-rose-200 bg-[#FDF9FB] text-[#47384B] hover:border-purple-300'
                }`}
              >
                {opt}
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-300 bg-rose-50 p-4 text-xs font-semibold text-rose-800">
          {error}
        </div>
      )}

      {/* Student Table */}
      <div className="overflow-hidden rounded-2xl border border-rose-200/80 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-rose-100 bg-[#FAF4F8] text-xs uppercase tracking-wider text-[#6B5A6E]">
              <tr>
                <th className="px-5 py-3.5">Student</th>
                <th className="px-4 py-3.5">Avg Score</th>
                <th className="px-4 py-3.5">Last Active</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5">Weak Topics</th>
                <th className="px-5 py-3.5">Explainable Risk Reasons</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-rose-100/70">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-sm text-[#6B5A6E]">
                    Loading students...
                  </td>
                </tr>
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-sm text-[#6B5A6E]">
                    No students match the current search or filter criteria.
                  </td>
                </tr>
              ) : (
                students.map((st) => (
                  <tr
                    key={st.id}
                    onClick={() => onSelectStudent(st.id)}
                    className="transition hover:bg-purple-50/40 cursor-pointer"
                  >
                    <td className="px-5 py-4">
                      <p className="font-bold text-[#1F1629] hover:text-purple-800">
                        {st.full_name}
                      </p>
                      <p className="text-xs text-[#6B5A6E]">{st.email}</p>
                    </td>
                    <td className="px-4 py-4">
                      {st.average_score !== null ? (
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                            st.average_score >= 70
                              ? 'bg-purple-100 text-purple-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {st.average_score}%
                        </span>
                      ) : (
                        <span className="text-xs text-[#8E7A93]">—</span>
                      )}
                      <p className="mt-1 text-[11px] text-[#8E7A93]">
                        {st.attempt_count} attempt{st.attempt_count === 1 ? '' : 's'}
                      </p>
                    </td>
                    <td className="px-4 py-4 text-xs text-[#47384B] whitespace-nowrap">
                      {st.last_active_at
                        ? new Date(st.last_active_at).toLocaleDateString()
                        : 'No attempts'}
                    </td>
                    <td className="px-4 py-4">
                      <StatusBadge status={st.engagement_status} />
                      {st.risk_score !== null && (
                        <p className="mt-1 text-[11px] font-medium text-[#6B5A6E]">
                          Risk score: {st.risk_score}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-4">
                      {Array.isArray(st.weak_topics) && st.weak_topics.length > 0 ? (
                        <div className="flex flex-wrap gap-1 max-w-[200px]">
                          {st.weak_topics.slice(0, 2).map((w) => (
                            <span
                              key={`${w.subject}-${w.topic}`}
                              className="rounded-md bg-orange-100 px-2 py-0.5 text-[11px] font-semibold text-orange-900"
                            >
                              {w.topic} ({w.accuracy}%)
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-[#8E7A93]">None detected</span>
                      )}
                    </td>
                    <td className="px-5 py-4">
                      <p className="max-w-xs text-xs leading-relaxed text-[#47384B]">
                        {Array.isArray(st.risk_reasons) && st.risk_reasons.length > 0
                          ? st.risk_reasons[0]
                          : '—'}
                      </p>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Server-side Pagination Controls (20 per page) */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-rose-100 bg-[#FAF4F8] px-5 py-3.5 text-xs text-[#47384B]">
          <span>
            Showing page <strong>{page}</strong> of <strong>{totalPages}</strong> (
            {totalCount} total students • 20 per page)
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-3 py-1.5 font-semibold text-[#1F1629] hover:border-purple-400 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>Previous</span>
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-3 py-1.5 font-semibold text-[#1F1629] hover:border-purple-400 disabled:opacity-40 cursor-pointer"
            >
              <span>Next</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
