import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useData } from '../contexts/DataContext';
import { useQuery } from '@tanstack/react-query';
import Card from '../components/ui/Card';
import Sidebar from '../components/ui/Sidebar';
import Loading from '../components/ui/Loading';
import PersonalSettings from '../components/profile/PersonalSettings';
import UsageSettings from '../components/profile/SubscriptionSettings';
import ProjectsList from '../components/profile/ProjectsList';
import SecuritySettings from '../components/profile/SecuritySettings';
import AccountDeletion from '../components/profile/AccountDeletion';

const Profile = () => {
  const { user } = useAuth();
  const { fetchProjectsList } = useData();
  const [activeTab, setActiveTab] = useState('personal');

  // Fetch user's projects
  const { data: projects, isLoading: isProjectsLoading } = useQuery({
    queryKey: ['projectsList', user?.id],
    queryFn: () => fetchProjectsList(user.id),
    enabled: !!user?.id,
  });

  const sidebarMenuItems = [
    { key: 'personal', label: 'Personal Info', icon: 'person' },
    { key: 'security', label: 'Security', icon: 'security' },
    { key: 'usage', label: 'Usage', icon: 'analytics' },
    { key: 'projects', label: 'My Projects', icon: 'folder' },
    { key: 'account', label: 'Account', icon: 'settings' },
  ];

  if (!user) {
    return <Loading />;
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-[0.2fr_0.8fr] w-[94rem] max-w-full mx-auto mt-8 gap-4">
      {/* Sidebar */}
      <div>
        <Sidebar
          menuItems={sidebarMenuItems.map((item) => ({
            ...item,
            onClick: () => setActiveTab(item.key),
          }))}
          activeTab={activeTab}
        />
      </div>

      {/* Main Content */}
      <div>
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-800">Profile Settings</h1>
          <p className="text-gray-600 mt-2">Manage your account settings and preferences</p>
        </div>

        {/* Tab Content */}
        {activeTab === 'personal' && (
          <PersonalSettings user={user} />
        )}

        {activeTab === 'security' && (
          <SecuritySettings user={user} />
        )}

        {activeTab === 'usage' && (
          <UsageSettings user={user} />
        )}

        {activeTab === 'projects' && (
          <ProjectsList
            projects={projects}
            isLoading={isProjectsLoading}
            user={user}
          />
        )}

        {activeTab === 'account' && (
          <AccountDeletion user={user} />
        )}
      </div>
    </div>
  );
};

export default Profile;
