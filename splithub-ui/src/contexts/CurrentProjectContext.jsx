import React, { createContext, useContext, useState, useEffect } from 'react';

const CurrentProjectContext = createContext();

export const useCurrentProject = () => {
  const context = useContext(CurrentProjectContext);
  if (!context) {
    throw new Error('useCurrentProject must be used within a CurrentProjectProvider');
  }
  return context;
};

export const CurrentProjectProvider = ({ children }) => {
  const [currentProjectId, setCurrentProjectId] = useState(() => {
    // Initialize from localStorage if available
    return localStorage.getItem('selectedProjectId') || null;
  });
  const [currentProjectName, setCurrentProjectName] = useState(null);

  // Set project info from test details or other sources
  const setCurrentProjectInfo = (projectId, projectName) => {
    setCurrentProjectId(projectId);
    setCurrentProjectName(projectName);
    // Save to localStorage whenever project is set
    if (projectId) {
      localStorage.setItem('selectedProjectId', projectId);
    }
  };

  // Reset project info
  const clearCurrentProjectInfo = () => {
    setCurrentProjectId(null);
    setCurrentProjectName(null);
  };

  const value = {
    currentProjectId,
    currentProjectName,
    setCurrentProjectInfo,
    clearCurrentProjectInfo,
  };

  return (
    <CurrentProjectContext.Provider value={value}>
      {children}
    </CurrentProjectContext.Provider>
  );
};
