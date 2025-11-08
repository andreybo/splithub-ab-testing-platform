import React from 'react';
import Card from '../ui/Card';
import Loading from '../ui/Loading';
import { useNavigate } from 'react-router-dom';

const ProjectsList = ({ projects, isLoading, user }) => {
  const navigate = useNavigate();

  const handleProjectClick = (projectId) => {
    navigate(`/dashboard/${projectId}`);
  };

  const getAccessLevelBadge = (accessLevel) => {
    const badges = {
      admin: { color: 'bg-purple-100 text-purple-800', label: 'Admin' },
      editor: { color: 'bg-blue-100 text-blue-800', label: 'Editor' },
      viewer: { color: 'bg-gray-100 text-gray-800', label: 'Viewer' }
    };

    const badge = badges[accessLevel] || badges.viewer;

    return (
      <span className={`inline-block px-2 py-1 rounded-full text-xs font-medium ${badge.color}`}>
        {badge.label}
      </span>
    );
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  if (isLoading) {
    return <Loading />;
  }

  return (
    <Card>
      <div className="mb-6">
        <h2 className="text-xl font-bold text-gray-800 mb-2">My Projects</h2>
        <p className="text-gray-600">Projects you have access to and your role in each</p>
      </div>

      {projects && projects.length > 0 ? (
        <div className="space-y-4">
          {projects.map((project) => (
            <div
              key={project.project_id}
              onClick={() => handleProjectClick(project.project_id)}
              className="border border-gray-200 rounded-lg p-4 hover:border-blue-300 hover:shadow-md transition-all duration-200 cursor-pointer"
            >
              <div className="flex justify-between items-start mb-3">
                <div>
                  <h3 className="text-lg font-semibold text-gray-800 mb-1">
                    {project.name}
                  </h3>
                  <p className="text-sm text-gray-600">
                    Created: {formatDate(project.created_at)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {getAccessLevelBadge(project.access_level)}
                  <span className="material-symbols-outlined text-gray-400 text-[20px]">
                    chevron_right
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                <div>
                  <p className="text-gray-500">Websites</p>
                  <p className="font-medium text-gray-800">
                    {project.websites_count || 0}
                  </p>
                </div>
                <div>
                  <p className="text-gray-500">Tests</p>
                  <p className="font-medium text-gray-800">
                    {project.tests_count || 0}
                  </p>
                </div>
                <div>
                  <p className="text-gray-500">Impressions</p>
                  <p className="font-medium text-gray-800">
                    {project.max_impressions ? project.max_impressions.toLocaleString() : '0'}
                  </p>
                </div>
                <div>
                  <p className="text-gray-500">Status</p>
                  <span className={`inline-block px-2 py-1 rounded-full text-xs font-medium ${project.status === 'active'
                    ? 'bg-green-100 text-green-800'
                    : 'bg-gray-100 text-gray-800'
                    }`}>
                    {project.status || 'Active'}
                  </span>
                </div>
              </div>

              {project.description && (
                <div className="mt-3">
                  <p className="text-sm text-gray-600">{project.description}</p>
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-12">
          <span className="material-symbols-outlined text-[64px] text-gray-300 mb-4 block">
            folder_open
          </span>
          <h3 className="text-lg font-medium text-gray-800 mb-2">No Projects Yet</h3>
          <p className="text-gray-600 mb-4">
            You don't have access to any projects yet. Create your first project to get started.
          </p>
          <button
            onClick={() => navigate('/projects')}
            className="bg-gradient-to-r from-blue-500 to-purple-500 text-white px-6 py-2 rounded-md hover:from-blue-600 hover:to-purple-600"
          >
            Go to Projects
          </button>
        </div>
      )}
    </Card>
  );
};

export default ProjectsList;
