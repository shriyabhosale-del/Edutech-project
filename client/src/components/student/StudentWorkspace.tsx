import { useState } from 'react';
import { BookOpen, ClipboardCheck, Dumbbell, MessageSquare } from 'lucide-react';
import type { UserProfile } from '../../types';
import { BrandHeader, type NavTabItem } from '../ui/BrandHeader';
import { MessageThread } from '../ui/MessageThread';
import { AssessmentRunner } from './AssessmentRunner';
import { NotebooksView } from './NotebooksView';

interface StudentWorkspaceProps {
  user: UserProfile;
  onSignOut: () => void;
}

type StudentTab = 'quiz' | 'practice' | 'notebooks' | 'messages';

export function StudentWorkspace({ user, onSignOut }: StudentWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<StudentTab>('quiz');

  const tabs: NavTabItem[] = [
    {
      id: 'quiz',
      label: 'Quiz Yourself',
      icon: <ClipboardCheck className="h-4 w-4" />,
    },
    {
      id: 'practice',
      label: 'Practice Makes Perfect',
      icon: <Dumbbell className="h-4 w-4" />,
    },
    {
      id: 'notebooks',
      label: 'Notebooks',
      icon: <BookOpen className="h-4 w-4" />,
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
        onSelectTab={(id) => setActiveTab(id as StudentTab)}
        onSignOut={onSignOut}
      />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {activeTab === 'quiz' && <AssessmentRunner mode="quiz" />}
        {activeTab === 'practice' && <AssessmentRunner mode="practice" />}
        {activeTab === 'notebooks' && <NotebooksView />}
        {activeTab === 'messages' && (
          <MessageThread
            currentUserId={user.id}
            role="student"
            initialStudentId={user.id}
          />
        )}
      </main>
    </div>
  );
}
