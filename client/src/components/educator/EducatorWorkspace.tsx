import { useState } from 'react';
import { BookOpenCheck, LayoutDashboard, MessageSquare, Users } from 'lucide-react';
import type { EngagementStatus, UserProfile } from '../../types';
import { BrandHeader, type NavTabItem } from '../ui/BrandHeader';
import { MessageThread } from '../ui/MessageThread';
import { EducatorAssessmentsView } from './EducatorAssessmentsView';
import { OverviewDashboard } from './OverviewDashboard';
import { StudentDrillDown } from './StudentDrillDown';
import { StudentsList } from './StudentsList';

interface EducatorWorkspaceProps {
  user: UserProfile;
  onSignOut: () => void;
}

type EducatorTab = 'overview' | 'students' | 'assessments' | 'messages';

export function EducatorWorkspace({ user, onSignOut }: EducatorWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<EducatorTab>('overview');
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<EngagementStatus | 'All'>('All');
  const [messageStudentId, setMessageStudentId] = useState<string | null>(null);

  const tabs: NavTabItem[] = [
    {
      id: 'overview',
      label: 'Overview',
      icon: <LayoutDashboard className="h-4 w-4" />,
    },
    {
      id: 'students',
      label: 'Students',
      icon: <Users className="h-4 w-4" />,
    },
    {
      id: 'assessments',
      label: 'Assessments',
      icon: <BookOpenCheck className="h-4 w-4" />,
    },
    {
      id: 'messages',
      label: 'Messages',
      icon: <MessageSquare className="h-4 w-4" />,
    },
  ];

  return (
    <div className="min-h-screen bg-[#FDF9FB]">
      <BrandHeader
        user={user}
        tabs={tabs}
        activeTab={activeTab}
        onSelectTab={(id) => {
          setActiveTab(id as EducatorTab);
          if (id !== 'students') setSelectedStudentId(null);
        }}
        onSignOut={onSignOut}
      />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {activeTab === 'overview' && (
          <OverviewDashboard
            onSelectStatusFilter={(status) => {
              setStatusFilter(status);
              setSelectedStudentId(null);
              setActiveTab('students');
            }}
          />
        )}

        {activeTab === 'students' &&
          (selectedStudentId ? (
            <StudentDrillDown
              studentId={selectedStudentId}
              onBack={() => setSelectedStudentId(null)}
              onOpenMessagesForStudent={(sid) => {
                setMessageStudentId(sid);
                setActiveTab('messages');
              }}
            />
          ) : (
            <StudentsList
              initialStatusFilter={statusFilter}
              onSelectStudent={(sid) => setSelectedStudentId(sid)}
            />
          ))}

        {activeTab === 'assessments' && <EducatorAssessmentsView />}

        {activeTab === 'messages' && (
          <MessageThread
            currentUserId={user.id}
            role="educator"
            initialStudentId={messageStudentId}
          />
        )}
      </main>
    </div>
  );
}
