import React from 'react';
import ProjectShare from '../../forms/ProjectShare';
import Card from '../Card';

const AccessTab = ({ project, role }) => {
  return (
    <Card title="Access">
      {role === 'admin' ? (
      <ProjectShare project_id={project.project_id} />
      ) : (
        <p>You do not have permission to manage access to this project.</p>
      )}
    </Card>
  );
};

export default AccessTab;
