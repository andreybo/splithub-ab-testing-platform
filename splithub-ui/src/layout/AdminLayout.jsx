import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate, useParams, useLocation } from 'react-router-dom';
import { Dropdown } from 'flowbite-react';
import { useAuth } from './../contexts/AuthContext';
import { useData } from './../contexts/DataContext';
import { useCurrentProject } from '../contexts/CurrentProjectContext';
import { useQuery } from '@tanstack/react-query';
import MenuItem from "../components/ui/MenuItem";
import NotificationBar from "../components/ui/NotificationBar";
import Logo from '../assets/logo.svg';

function AdminLayout({ }) {
  const navigate = useNavigate();
  const { project_id } = useParams();
  const location = useLocation();
  const { currentProjectId, currentProjectName, setCurrentProjectInfo, clearCurrentProjectInfo } = useCurrentProject();
  const { user, isAuthInitializing, signOutUser } = useAuth();
  const { fetchProjectsList } = useData();

  // Use project_id from URL if available, otherwise use from context
  const effectiveProjectId = project_id || currentProjectId;

  const localStorageKey = 'headMenu';
  const [isOpen, setIsOpen] = useState(() => {
    const saved = localStorage.getItem(localStorageKey);
    if (window.innerWidth < 768) {
      return true;
    } else if (saved !== null) {
      return JSON.parse(saved);
    } else {
      return true;
    }
  });

  useEffect(() => {
    localStorage.setItem(localStorageKey, JSON.stringify(isOpen));
  }, [isOpen]);

  const toggleOpen = () => {
    setIsOpen(!isOpen);
  };

  useEffect(() => {
    const handleResize = () => {
      const shouldOpen = window.innerWidth <= 768;
      setIsOpen(shouldOpen);
    };

    window.addEventListener('resize', handleResize);

    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Fetch the list of all projects for the project selector
  const { data: projects } = useQuery({
    queryKey: ['projectsList', user?.id],
    queryFn: () => fetchProjectsList(user.id),
    enabled: !!user?.id,
  });

  // Update current project name when projects are loaded and we have an effective project ID
  useEffect(() => {
    if (projects && effectiveProjectId && !currentProjectName) {
      const project = projects.find(p => p.project_id === effectiveProjectId);
      if (project) {
        setCurrentProjectInfo(effectiveProjectId, project.name);
      }
    }
  }, [projects, effectiveProjectId, currentProjectName, setCurrentProjectInfo]);

  // Auto-set project info from URL params
  useEffect(() => {
    if (project_id && projects) {
      const project = projects.find(p => p.project_id === project_id);
      if (project) {
        setCurrentProjectInfo(project_id, project.name);
      }
    } else if (!project_id && !location.pathname.includes('/websites/')) {
      // Clear project info when not on dashboard or test pages
      clearCurrentProjectInfo();
    }
  }, [project_id, projects, location.pathname, setCurrentProjectInfo, clearCurrentProjectInfo]);

  // Check for saved project on component mount - only for dashboard routes
  useEffect(() => {
    // Don't redirect if we're on a route that doesn't require project_id (like test details)
    const isTestRoute = location.pathname.includes('/websites/') && location.pathname.includes('/test/');
    const isReportsRoute = location.pathname.includes('/reports');
    const isBuyImpressionsRoute = location.pathname.includes('/buy-impressions');
    const isSuccessRoute = location.pathname.includes('/success');
    const isCancelRoute = location.pathname.includes('/cancel');
    const isProjectsRoute = location.pathname.includes('/projects');
    const isProfileRoute = location.pathname.includes('/profile');

    if (isTestRoute || isReportsRoute || isBuyImpressionsRoute || isSuccessRoute || isCancelRoute || isProjectsRoute || isProfileRoute) {
      return;
    }

    if (!project_id && projects && projects.length > 0) {
      const savedProjectId = localStorage.getItem('selectedProjectId');
      if (savedProjectId && projects.find(p => p.project_id === savedProjectId)) {
        navigate(`/dashboard/${savedProjectId}`);
      } else if (projects.length > 0) {
        // If no saved project or saved project doesn't exist, select the first one
        localStorage.setItem('selectedProjectId', projects[0].project_id);
        navigate(`/dashboard/${projects[0].project_id}`);
      }
    }
  }, [projects, project_id, navigate, location.pathname]);

  const handleProjectChange = (projectId) => {
    // Save selected project to localStorage
    localStorage.setItem('selectedProjectId', projectId);
    navigate(`/dashboard/${projectId}`);
  };

  if (isAuthInitializing) {
    return (
      <div className="w-[94rem] max-w-full mx-auto flex items-center justify-center h-screen">
        <div role="status">
          <svg aria-hidden="true" className="w-8 h-8 text-gray-200 animate-spin dark:text-gray-600 fill-blue-600" viewBox="0 0 100 101" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M100 50.5908C100 78.2051 77.6142 100.591 50 100.591C22.3858 100.591 0 78.2051 0 50.5908C0 22.9766 22.3858 0.59082 50 0.59082C77.6142 0.59082 100 22.9766 100 50.5908ZM9.08144 50.5908C9.08144 73.1895 27.4013 91.5094 50 91.5094C72.5987 91.5094 90.9186 73.1895 90.9186 50.5908C90.9186 27.9921 72.5987 9.67226 50 9.67226C27.4013 9.67226 9.08144 27.9921 9.08144 50.5908Z" fill="currentColor" />
            <path d="M93.9676 39.0409C96.393 38.4038 97.8624 35.9116 97.0079 33.5539C95.2932 28.8227 92.871 24.3692 89.8167 20.348C85.8452 15.1192 80.8826 10.7238 75.2124 7.41289C69.5422 4.10194 63.2754 1.94025 56.7698 1.05124C51.7666 0.367541 46.6976 0.446843 41.7345 1.27873C39.2613 1.69328 37.813 4.19778 38.4501 6.62326C39.0873 9.04874 41.5694 10.4717 44.0505 10.1071C47.8511 9.54855 51.7191 9.52689 55.5402 10.0491C60.8642 10.7766 65.9928 12.5457 70.6331 15.2552C75.2735 17.9648 79.3347 21.5619 82.5849 25.841C84.9175 28.9121 86.7997 32.2913 88.1811 35.8758C89.083 38.2158 91.5421 39.6781 93.9676 39.0409Z" fill="currentFill" />
          </svg>
          <span className="sr-only">Loading...</span>
        </div>
      </div>
    );
  } else {
    return (
      <>
        <div className="bg-white relative min-h-screen h-full">
          <NotificationBar />
          <nav className="bg-gray-950 border-b px-4 left-0 right-0 z-[102] h-[50px] flex items-center mobile:fixed mobile:top-0">
            <div className="w-[94rem] max-w-full mx-auto flex flex-wrap justify-between items-center">
              <div className="flex justify-start items-center">
                <NavLink to="/" className="flex items-center justify-between mr-4">
                  <img src={Logo} alt="SplitHub" width={'100px'} />
                </NavLink>

                {/* Project Display - Same design for all pages */}
                {projects && projects.length > 0 && (
                  <div className="flex items-center gap-2 ml-6">
                    <button
                      onClick={() => navigate('/projects')}
                      className="bg-gray-800 border border-gray-600 text-gray-200 py-1.5 px-2 rounded-md text-sm hover:bg-gray-700 hover:border-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all cursor-pointer flex items-center gap-3 min-w-[120px] justify-between"
                      title="Click to change project"
                    >
                      <div className="flex flex-col items-start gap-0.5">
                        <span className="text-[8px] text-gray-400 leading-none">Project</span>
                        <span className="text-[12px] text-gray-200 leading-none font-medium">
                          {currentProjectName || 'Loading...'}
                        </span>
                      </div>
                      <span className="material-symbols-outlined text-[16px] text-gray-400">
                        chevron_right
                      </span>
                    </button>
                  </div>
                )}

                <div className="relative hidden justify-center items-center w-[30px] h-[30px]">
                  <button
                    className="outline-none border-none w-full h-full flex items-center justify-center"
                    onClick={toggleOpen}
                  >
                    <span className="material-symbols-outlined text-[16px] text-white">
                      menu
                    </span>
                  </button>
                </div>
              </div>

              <div className='flex flex-row gap-4 items-center'>
                <a href='https://docs.splithub.io/integration/' target='_blank' rel='noreferrer' className='text-gray-400 flex flex-row items-center gap-1'>
                  Docs
                  <span className="material-symbols-outlined text-[16px] leading-none">
                    open_in_new
                  </span>
                </a>
                <div className="grid grid-cols-[32px] gap-2 h-[32px] my-1">
                  {user && (
                    <Dropdown
                      className="w-56 border-none"
                      label=""
                      dismissOnClick={false}
                      renderTrigger={() => (
                        <button
                          type="button"
                          className="flex w-full h-[100%] items-center p-0 text-gray-400 justify-center dark:bg-gray-200 rounded-[40px] dark:text-white hover:bg-gray-100 dark:hover:bg-gray-700 group"
                          id="user-menu-button"
                        >
                          <span className="material-symbols-outlined text-[24px] text-gray-400">
                            account_circle
                          </span>
                        </button>
                      )}
                    >
                      <Dropdown.Header className="rounded">
                        <span className="block text-sm">{user.displayName}</span>
                        <span className="block truncate text-sm font-medium">
                          {user.email}
                        </span>
                      </Dropdown.Header>
                      <Dropdown.Item
                        className="rounded py-2 px-4"
                        onClick={() => navigate('/profile')}
                      >
                        <div className="flex items-center gap-2">
                          <span className="material-symbols-outlined text-[16px]">person</span>
                          Profile Settings
                        </div>
                      </Dropdown.Item>
                      <Dropdown.Divider />
                      <Dropdown.Item className="rounded py-2 px-4" onClick={signOutUser}>
                        <div className="flex items-center gap-2">
                          <span className="material-symbols-outlined text-[16px]">logout</span>
                          Log out
                        </div>
                      </Dropdown.Item>
                    </Dropdown>
                  )}
                </div>
              </div>
            </div>
          </nav>

          <div
            className='flex relative min-h-full mobile:grid-cols-[100%] w-full px-4'
          >
            <div
              className={`hidden relative z-[55] mt-[-50px] mobile:w-full mobile:mt-0 mobile:fixed mobile:top-[50px] mobile mobile:z-50 ${isOpen ? 'w-[170px]' : 'w-[61px]'
                }`}
            >
              <div className="sticky-element w-full min-h-screen mobile:relative mobile:min-h-[50px]">
                <div className="pt-[50px] mobile:p-0 h-screen bg-gray-100 dark:bg-gray-800 border-r border-gray-150 dark:border-gray-700 mobile:border-b mobile:h-[40px] mobile:flex mobile:flex-row mobile:px-4">
                  <div className="flex flex-col mobile:flex-row justify-between mobile:items-center">
                    <div className="pt-0">
                      <ul className="mobile:flex mobile:flex-row mobile:gap-4 mobile:items-center">
                        <li>
                          <MenuItem
                            buttonLabel="Projects"
                            buttonIcon="responsive_layout"
                            isOpen={isOpen}
                            isDropdown={false}
                            parentLink="/projects"
                            submenuItems={[]}
                          />
                        </li>
                        <li>
                          <MenuItem
                            buttonLabel="Reports"
                            buttonIcon="assessment"
                            isOpen={isOpen}
                            isDropdown={true}
                            parentLink="#"
                            submenuItems={[
                              { title: "Dashboard", link: "/reports" },
                            ]}
                          />
                        </li>
                      </ul>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <main
              className='relative w-full'
            /*style={{
              width: isOpen ? 'calc(100% - 170px)' : 'calc(100% - 61px)',
            }}*/
            >
              <Outlet />
            </main>
          </div>
        </div>
      </>
    );
  }
}

export default AdminLayout;
