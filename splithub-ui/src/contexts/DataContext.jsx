import React, { createContext, useContext, useCallback } from 'react';
import { useAuth } from './AuthContext';
import toast from 'react-hot-toast';
import axios from '/axiosConfig';
import { useMutation, useQueryClient } from '@tanstack/react-query';

const DataContext = createContext();

export const useData = () => useContext(DataContext);

export const DataProvider = ({ children }) => {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  // Optimized dashboard initialization
  const fetchDashboardData = useCallback(async (userId) => {
    try {
      // Single endpoint to get all dashboard data
      const response = await axios.get(`/api/dashboard/init?user_id=${userId}`);
      return response.data;
    } catch (error) {
      toast.error("Error fetching dashboard data");
      console.error("Error fetching dashboard data:", error);
      throw error;
    }
  }, []);

  const fetchProjectsAndWebsites = useCallback(async (userId) => {
    try {
      const response = await axios.get(`/api/project_access?user_id=${userId}`);
      const accessibleProjects = response.data;

      if (!Array.isArray(accessibleProjects) || accessibleProjects.length === 0) {
        return []; // Return an empty array if no projects are found
      }

      const projectIds = accessibleProjects.map(access => access.project_id);

      // Combine requests into a single call
      const [projectResponse, websiteResponse] = await Promise.all([
        axios.get(`/api/projects?project_ids=${projectIds.join(',')}`),
        axios.get(`/api/websites?project_ids=${projectIds.join(',')}`) // Modified to accept multiple project IDs
      ]);

      const projectData = projectResponse.data;
      const websiteData = websiteResponse.data;

      const projectsWithWebsites = projectData.map(project => {
        project.websites = websiteData.filter(website => website.project_id === project.project_id);
        project.access_level = accessibleProjects.find(access => access.project_id === project.project_id)?.access_level || 'viewer';
        return project;
      });

      return projectsWithWebsites;
    } catch (error) {
      toast.error("Error fetching accounts and websites");
      console.error("Error fetching accounts and websites:", error);
      throw error;
    }
  }, []);

  const fetchProjectsList = useCallback(async (userId) => {
    try {
      const response = await axios.get(`/api/project_access?user_id=${userId}`);
      const accessibleProjects = response.data;

      if (!Array.isArray(accessibleProjects) || accessibleProjects.length === 0) {
        return []; // Return an empty array if no projects are found
      }

      const projectIds = accessibleProjects.map(access => access.project_id);
      const projectResponse = await axios.get(`/api/projects?project_ids=${projectIds.join(',')}`);
      return projectResponse.data;
    } catch (error) {
      console.log("Error fetching projects list");
      console.error("Error fetching projects list:", error);
      throw error;
    }
  }, []);

  const fetchProjectDetails = useCallback(async (projectId) => {
    if (!user || !user.id) return null;  // Add check for user object
    try {
      const projectResponse = await axios.get(`/api/projects?project_ids=${projectId}`);
      if (!projectResponse.data || projectResponse.data.length === 0) {
        throw new Error("Project not found");
      }
      const projectData = projectResponse.data[0];

      const websiteResponse = await axios.get(`/api/websites?project_id=${projectId}`);
      projectData.websites = websiteResponse.data;

      const accessResponse = await axios.get(`/api/project_access?project_id=${projectId}`);
      const accessData = accessResponse.data;

      projectData.access_level = accessData.find(access => access.user_id === user.id)?.access_level || 'viewer';

      return projectData;
    } catch (error) {
      console.log("Error fetching project details");
      console.error("Error fetching project details:", error);
      throw error;
    }
  }, [user]);

  const fetchAccessList = async (project_id) => {
    try {
      const response = await axios.get(`/api/project_access?project_id=${project_id}`);
      return response.data;
    } catch (error) {
      console.log("Failed to fetch access list: " + error.message);
      throw error;
    }
  };

  const createProject = useMutation({
    mutationFn: async (projectData) => {
      if (!user || !user.id) return null;  // Add check for user object
      const { data: newProject } = await axios.post('/api/projects', projectData);
      console.log('New project created:', newProject);
      await axios.post('/api/project_access', {
        project_id: newProject.project_id,
        user_id: user.id,
        access_level: 'admin'
      });
      return newProject;
    },
    onSuccess: () => {
      // More specific cache invalidation
      queryClient.invalidateQueries(['projects']);
      queryClient.invalidateQueries(['projectsList']);
      queryClient.invalidateQueries(['accounts']);
      toast.success("Account created successfully with permissions set");
    },
    onError: (error) => {
      if (error.response && error.response.status === 422) {
        const validationErrors = error.response.data.detail;
        validationErrors.forEach(err => console.log(`Field ${err.loc.join('.')} - ${err.msg}`));
      } else {
        console.log("Error creating account");
      }
      console.error("Error creating account:", error);
    }
  });

  const updateProject = useMutation({
    mutationFn: async ({ project_id, newProjectData }) => {
      await axios.put(`/api/projects/${project_id}`, newProjectData);
    },
    onSuccess: (data, variables) => {
      // Only invalidate specific project data
      queryClient.invalidateQueries(['projectDetails', variables.project_id]);
      queryClient.invalidateQueries(['projectsList']);
      toast.success("Account updated successfully");
    },
    onError: (error) => {
      console.log("Error updating account");
      console.error("Error updating account:", error);
    }
  });

  const deleteProject = useMutation({
    mutationFn: async (project_id) => {
      await axios.delete(`/api/projects/${project_id}`);
    },
    onSuccess: (data, project_id) => {
      // Remove deleted project from cache
      queryClient.removeQueries(['projectDetails', project_id]);
      queryClient.invalidateQueries(['projects']);
      queryClient.invalidateQueries(['projectsList']);
      queryClient.invalidateQueries(['accounts']);
      toast.success("Account deleted successfully");
    },
    onError: (error) => {
      console.log("Error deleting account");
      console.error("Error deleting account:", error);
    }
  });

  const createWebsite = useMutation({
    mutationFn: async ({ project_id, domain }) => {
      const { data: newWebsite } = await axios.post('/api/websites', { project_id, domain });
      return newWebsite;
    },
    onSuccess: (data, variables) => {
      // Only invalidate project-specific data
      queryClient.invalidateQueries(['projectDetails', variables.project_id]);
      queryClient.invalidateQueries(['websites', variables.project_id]);
      toast.success("Website created successfully");
    },
    onError: (error) => {
      if (error.response && error.response.status === 422) {
        const validationErrors = error.response.data.detail;
        validationErrors.forEach(err => console.log(`Field ${err.loc.join('.')} - ${err.msg}`));
      } else {
        console.log("Error creating website");
      }
      console.error("Error creating website:", error);
    }
  });

  const updateWebsite = useMutation({
    mutationFn: async (websiteData) => {
      const { website_id, project_id, domain } = websiteData;
      const updatedData = {
        project_id,
        domain,
        updated_at: new Date().toISOString()
      };
      const response = await axios.put(`/api/websites/${website_id}`, updatedData);
      return response.data;
    },
    onSuccess: (data, variables) => {
      // Only invalidate specific data
      queryClient.invalidateQueries(['projectDetails', variables.project_id]);
      queryClient.invalidateQueries(['websites', variables.project_id]);
      queryClient.invalidateQueries(['websiteAndRole', variables.website_id]);
      toast.success("Website updated successfully");
    },
    onError: (error) => {
      if (error.response && error.response.status === 422) {
        const validationErrors = error.response.data.detail;
        validationErrors.forEach(err => console.log(`Field ${err.loc.join('.')} - ${err.msg}`));
      } else {
        console.log("Error updating website: " + error.message);
      }
      console.error("Error updating website:", error);
    }
  });

  const deleteWebsite = useMutation({
    mutationFn: async (website_id) => {
      await axios.delete(`/api/websites/${website_id}`);
    },
    onSuccess: (data, website_id) => {
      // Remove specific website data from cache
      queryClient.removeQueries(['websiteAndRole', website_id]);
      queryClient.invalidateQueries(['projectDetails']);
      queryClient.invalidateQueries(['websites']);
      toast.success("Website deleted successfully");
    },
    onError: (error) => {
      console.log("Error deleting website");
      console.error("Error deleting website:", error);
    }
  });

  // Share project access
  const shareProject = useMutation({
    mutationFn: async ({ project_id, user_id, access_level }) => {
      await axios.post('/api/project_access', { project_id, user_id, access_level });
    },
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries(['accessList', variables.project_id]);
      toast.success("Project shared successfully");
    },
    onError: (error) => {
      console.log("Failed to share project: " + error.message);
      console.error("Error sharing project:", error);
    }
  });

  // Remove project access
  const removeAccess = useMutation({
    mutationFn: async ({ project_id, user_id }) => {
      await axios.delete(`/api/project_access`, {
        params: { project_id, user_id }
      });
    },
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries(['accessList', variables.project_id]);
      toast.success("Access removed successfully");
    },
    onError: (error) => {
      console.log("Failed to remove access: " + error.message);
      console.error("Error removing access:", error);
    }
  });

  const saveExclusions = useMutation({
    mutationFn: async ({ website_id, exclude_data }) => {
      const response = await axios.post('/api/save-exclusions', { website_id, exclude_data });
      return response.data;
    },
    onSuccess: (data, variables) => {
      // Only invalidate specific website data
      queryClient.invalidateQueries(['websiteAndRole', variables.website_id]);
      // Don't invalidate all websites, just update cache directly if possible
      toast.success("Exclusions saved successfully");
    },
    onError: (error) => {
      console.error("Error saving exclusions:", error);
      toast.error("Failed to save exclusions");
    }
  });

  // Targeting Rules API functions
  const saveTargetingRules = useMutation({
    mutationFn: async ({ testId, rules }) => {
      const response = await axios.post(`/api/tests/${testId}/targeting-rules`, { rules });
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['targetingRules']);
    },
    onError: (error) => {
      console.error("Error saving targeting rules:", error);
      throw error;
    }
  });

  const fetchTargetingRules = useCallback(async (testId) => {
    try {
      const response = await axios.get(`/api/tests/${testId}/targeting-rules`);
      return response.data;
    } catch (error) {
      console.error("Error fetching targeting rules:", error);
      throw error;
    }
  }, []);

  const evaluateTargetingRules = useCallback(async (testId, context) => {
    try {
      const response = await axios.post(`/api/tests/${testId}/targeting-rules/evaluate`, { context });
      return response.data;
    } catch (error) {
      console.error("Error evaluating targeting rules:", error);
      throw error;
    }
  }, []);


  return (
    <DataContext.Provider value={{
      fetchDashboardData,
      fetchProjectsAndWebsites,
      fetchProjectsList,
      fetchProjectDetails,
      saveExclusions: saveExclusions.mutateAsync,
      createProject: createProject.mutateAsync,
      updateProject: updateProject.mutateAsync,
      deleteProject: deleteProject.mutateAsync,
      createWebsite: createWebsite.mutateAsync,
      updateWebsite: updateWebsite.mutateAsync,
      deleteWebsite: deleteWebsite.mutateAsync,
      fetchAccessList,
      shareProject: shareProject.mutateAsync,
      removeAccess: removeAccess.mutateAsync,
      // Targeting rules functions
      saveTargetingRules: saveTargetingRules.mutateAsync,
      fetchTargetingRules,
      evaluateTargetingRules,
    }}>
      {children}
    </DataContext.Provider>
  );
};

export { DataContext };
