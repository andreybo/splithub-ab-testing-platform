import React, { useState, useEffect } from 'react';
import { useDrawer } from '../../contexts/DrawerContext';
import { useData } from '../../contexts/DataContext';
import Button from '../ui/Button';
import EditProjectForm from "../forms/CreateProject";
import { Link, useNavigate } from 'react-router-dom';
import { getFavicon } from '../../utils/getFavicon';

const ProjectCard = ({ project_id, title, role, onProjectUpdated, websites, impressions, userId }) => {
  const { openDrawer } = useDrawer();
  const navigate = useNavigate();

  const handleEditProject = () => {
    openDrawer({
      title: "Edit Project",
      children: <EditProjectForm
        project_id={project_id}
        initialProjectName={title}
        onProjectUpdated={onProjectUpdated}
      />
    });
  };

  const handleOpenProject = () => {
    // Save selected project to localStorage
    localStorage.setItem('selectedProjectId', project_id);
    navigate(`/dashboard/${project_id}`);
  };

  return (
    <div className="block bg-white rounded-lg border-gray-300 border-[1px] dark:bg-gray-800 dark:border-gray-700 p-5 mb-6 overflow-hidden">
      <div className="flex md:justify-between md:items-center pb-2 flex-col md:flex-row gap-4 ove">
        <div className='flex flex-col gap-0'>
          <h3 className='font-xl text-gray-700 font-bold pl-2'>
            {title}
          </h3>
          <small className="text-gray-500 pl-2">Available impressions: {impressions}</small>
        </div>
        <div>
          <div className='flex flex-row gap-2'>
            <button
              className="text-sm h-[42px] flex-nowrap text-nowrap bg-gray-900 hover:bg-blue-500 text-white py-2 px-4 rounded-lg w-full  font-medium text-center flex items-center justify-center"
              onClick={handleOpenProject}
            >
              Open Project
            </button>
            {role !== 'viewer' && (
              <button className="w-[42px] h-[42px] text-sm flex-nowrap text-nowrap bg-gray-100 hover:bg-gray-200 text-gray-700 py-2 px-4 rounded-lg  font-medium text-center flex items-center justify-center flex-row gap-2" onClick={handleEditProject}>
                <span className="material-symbols-outlined text-[18px] text-blue-500 group-hover:text-white">
                  settings
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
      <div className="flex flex-col gap-2 mt-4 relative overflow-x-auto">
        {websites.length > 0 && (
          <div className='flex flex-col gap-2'>
            <p className="text-gray-500 text-sm font-normal pl-2">Websites</p>
            {websites.map((website, index) => (
              <Link key={website.website_id} to={`/dashboard/${project_id}?website=${website.website_id}`}>
                <div className="flex justify-between items-center border-b border-gray-200 py-2 px-2 hover:bg-gray-100">
                  <div className="flex items-center gap-2">
                    <img
                      src={getFavicon(website.domain)}
                      alt="favicon"
                      className="w-5 h-5"
                      onError={(e) => {
                        e.target.onerror = null;
                        e.target.src = '/path-to-your-default-icon';
                      }}
                    />
                    <span className="text-l font-semibold">{website.domain}</span>
                  </div>
                  <span className="material-symbols-outlined text-[18px] text-gray-500">chevron_right</span>
                </div>
              </Link>
            ))}
          </div>
        )}
        {websites.length === 0 && (
          <div className="p-2 text-center text-gray-500">No websites found for this project</div>
        )}
      </div>
    </div>
  );
};

export default ProjectCard;
