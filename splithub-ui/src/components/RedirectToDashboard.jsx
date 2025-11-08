import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../contexts/AuthContext';
import Loading from './ui/Loading';
import axios from '/axiosConfig';

const fetchProjects = async (userId) => {

    try {
        // Use single optimized endpoint
        const response = await axios.get(`/api/project_access?user_id=${userId}&include_projects=true`);
        const data = response.data;

        if (data.projects && data.projects.length > 0) {
            return data.projects;
        }

        // Fallback to original logic if needed
        const projectsResponse = await axios.get(`/api/projects?user_id=${userId}`);
        const projects = projectsResponse.data;

        let allProjects = projects;

        // If no projects found, fetch projects by access
        if (projects.length === 0) {
            const accessResponse = await axios.get(`/api/project_access?user_id=${userId}`);
            const accessEntries = accessResponse.data;
            const accessProjectIds = accessEntries.map(entry => entry.project_id).join(',');

            if (accessProjectIds) {
                const accessProjectsResponse = await axios.get(`/api/projects?project_ids=${accessProjectIds}`);
                const accessProjects = accessProjectsResponse.data;
                allProjects = accessProjects;
            }
        }

        return allProjects;
    } catch (error) {
        console.error('Error fetching projects:', error);
        throw error;
    }
};

const RedirectToDashboard = () => {
    const { user } = useAuth();
    const navigate = useNavigate();

    const { data: projects, isLoading, isError } = useQuery({
        queryKey: ['projects-redirect', user?.id],
        queryFn: () => fetchProjects(user.id),
        enabled: !!user?.id,
        staleTime: 2 * 60 * 1000, // 2 minutes for redirect data
        cacheTime: 5 * 60 * 1000, // 5 minutes cache
        refetchOnWindowFocus: false,
    });

    useEffect(() => {
        if (!user) {
            console.log('No user, redirecting to login');
            navigate('/login', { replace: true });
            return;
        }

        if (!isLoading && !isError && projects) {
            if (projects.length > 0) {
                const oldestProject = projects.reduce((prev, curr) => (new Date(prev.created_at) < new Date(curr.created_at) ? prev : curr));
                console.log('Redirecting to oldest project:', oldestProject);
                navigate(`/dashboard/${oldestProject.project_id}`, { replace: true });
            } else {
                console.log('No projects found, redirecting to /projects');
                navigate('/projects', { replace: true });
            }
        }
    }, [user, isLoading, isError, projects, navigate]);

    return <Loading />;
};

export default RedirectToDashboard;
