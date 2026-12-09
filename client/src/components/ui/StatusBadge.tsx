import type { EngagementStatus } from '../../types';

interface StatusBadgeProps {
  status: EngagementStatus | string;
  size?: 'sm' | 'md';
}

export function StatusBadge({ status, size = 'sm' }: StatusBadgeProps) {
  const styles: Record<string, string> = {
    Engaged:
      'bg-purple-50 text-purple-800 border-purple-200 ring-1 ring-purple-500/15',
    'At-Risk':
      'bg-orange-50 text-orange-800 border-orange-200 ring-1 ring-orange-500/20',
    Struggling:
      'bg-rose-100 text-rose-800 border-rose-300 ring-1 ring-rose-500/25',
    'Insufficient Data':
      'bg-[#F7F2F5] text-[#6B5A6E] border-[#E4D8E2]',
  };

  const dotColors: Record<string, string> = {
    Engaged: 'bg-purple-600',
    'At-Risk': 'bg-orange-500',
    Struggling: 'bg-rose-600',
    'Insufficient Data': 'bg-[#9A859D]',
  };

  const sizeClass = size === 'md' ? 'px-3 py-1 text-xs' : 'px-2.5 py-0.5 text-xs';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-semibold whitespace-nowrap ${sizeClass} ${
        styles[status] || styles['Insufficient Data']
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          dotColors[status] || dotColors['Insufficient Data']
        }`}
      />
      {status}
    </span>
  );
}
