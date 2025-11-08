import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useData } from '../contexts/DataContext';
import { useDrawer } from '../contexts/DrawerContext';
import { useCurrentProject } from '../contexts/CurrentProjectContext';
import Loading from '../components/ui/Loading';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Sidebar from '../components/ui/Sidebar';
import SettingsTab from '../components/ui/TabsProject/SettingsTab';
import AccessTab from '../components/ui/TabsProject/AccessTab';
import Instruction from '../components/ui/TabsProject/Instruction';
import Card from '../components/ui/Card';
import ImpressionsForm from '../components/forms/ImpressionsForm';
import WebsitesTab from '../components/ui/TabsProject/WebsitesTab';
import axios from '/axiosConfig';
import TestCard from '../components/ui/TestCard';
import CreateEditTest from '../components/forms/CreateEditTest';
import CreateWebsite from '../components/forms/CreateWebsite';
import { defaultQueryConfig, frequentUpdateQueryConfig } from '../utils/queryConfig';
import useFreshData from '../hooks/useFreshData';

// Remove DomainManagementSidebar component - no longer needed

const AllTestsView = ({ project, selectedDomain, setSelectedDomain, role, queryClient, allTestsData, project_id }) => {
  const { openDrawer } = useDrawer();
  const [sortType, setSortType] = useState('date_descending');
  const [statusFilter, setStatusFilter] = useState('all');

  const handleCreateTest = (websiteId, domain) => {
    openDrawer({
      title: "Create Test",
      children: <CreateEditTest
        onTestSaved={() => queryClient.invalidateQueries(['allProjectTests'])}
        website_id={websiteId}
        domain={domain}
        websites={project.websites || []}
        project_id={project.project_id}
      />
    });
  };

  const handleSortChange = (event) => {
    setSortType(event.target.value);
  };

  const handleStatusFilterChange = (status) => {
    setStatusFilter(status);
  };

  const sortTests = (tests, sortType) => {
    switch (sortType) {
      case 'name_ascending':
        return tests.slice().sort((a, b) => a.name.localeCompare(b.name));
      case 'name_descending':
        return tests.slice().sort((a, b) => b.name.localeCompare(a.name));
      case 'date_ascending':
        return tests.slice().sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
      case 'date_descending':
        return tests.slice().sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
      case 'status_ascending':
        return tests.slice().sort((a, b) => a.status.localeCompare(b.status));
      case 'status_descending':
        return tests.slice().sort((a, b) => b.status.localeCompare(a.status));
      default:
        return tests;
    }
  };

  // Filter tests by domain and status
  const filteredTests = (allTestsData || []).filter(test => {
    const statusMatch = statusFilter === 'all' || test.status === statusFilter;
    const domainMatch = selectedDomain === 'all' || test.website_id === selectedDomain;
    return statusMatch && domainMatch;
  });

  const sortedTests = sortTests(filteredTests, sortType);

  const statusTabs = [
    { key: "all", label: "All" },
    { key: "active", label: "Active" },
    { key: "in progress", label: "In Progress" },
    { key: "inactive", label: "Inactive" },
    { key: "paused", label: "Paused" }
  ];

  const getWebsiteByTestId = (testId) => {
    const test = allTestsData?.find(t => t.test_id === testId);
    return project.websites?.find(w => w.website_id === test?.website_id);
  };
  return (
    <div>
      <Card>
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-xl font-bold text-gray-700">All Tests</h3>
          <div className="flex gap-2">
            <select
              value={selectedDomain}
              onChange={(e) => setSelectedDomain(e.target.value)}
              className="bg-white border border-gray-300 rounded-md px-3 py-1 text-sm"
            >
              <option value="all">All Domains</option>
              {project.websites?.map(website => (
                <option key={website.website_id} value={website.website_id}>
                  {website.domain}
                </option>
              ))}
            </select>
            {role !== 'viewer' && (
              <button
                onClick={() => {
                  if (selectedDomain !== 'all') {
                    const website = project.websites?.find(w => w.website_id === selectedDomain);
                    if (website) {
                      handleCreateTest(website.website_id, website.domain);
                    }
                  } else {
                    handleCreateTest(null, null);
                  }
                }}
                className="bg-gradient-to-r from-blue-500 to-purple-500 text-white px-3 py-1 rounded-md text-sm hover:from-blue-600 hover:to-purple-600"
              >
                + Add New Test
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-row justify-between w-full mb-4">
          <ul className="flex flex-row gap-2">
            {statusTabs.map((tab) => (
              <li key={tab.key} onClick={() => handleStatusFilterChange(tab.key)}>
                <span
                  className={`flex items-center py-1 px-2 rounded text-sm cursor-pointer ${statusFilter === tab.key
                    ? "text-blue-700 bg-blue-100 border-blue-500"
                    : "text-gray-900 hover:bg-gray-200 bg-gray-100 border-gray-300 rounded-lg"
                    }`}
                >
                  {tab.label}
                </span>
              </li>
            ))}
          </ul>
          <div className="flex items-center">
            <label htmlFor="sortTests" className="mr-2 text-sm font-medium text-gray-700">Sort by:</label>
            <select
              onChange={handleSortChange}
              value={sortType}
              id="sortTests"
              className="bg-white appearance-none border-[1px] bg-transparent text-gray-900 py-1 px-2 rounded text-sm border-gray-400"
            >
              <option value="date_descending">Newest First</option>
              <option value="date_ascending">Oldest First</option>
              <option value="name_ascending">A-Z</option>
              <option value="name_descending">Z-A</option>
              <option value="status_ascending">Status A-Z</option>
              <option value="status_descending">Status Z-A</option>
            </select>
          </div>
        </div>

        <div className="space-y-2">
          {sortedTests.length > 0 ? (
            sortedTests.map((test) => {
              const website = getWebsiteByTestId(test.test_id);
              return (
                <TestCard
                  key={test.test_id}
                  test_id={test.test_id}
                  title={test.name}
                  status={test.status}
                  pagePath={test.page_path}
                  fullUrl={test.full_url}
                  testType={test.test_type}
                  impressionLimit={test.impression_limit}
                  spentImpressions={test.spent_impressions}
                  endDate={test.end_date}
                  startDate={test.start_date}
                  onTestUpdated={() => queryClient.invalidateQueries(['allProjectTests'])}
                  domain={(website && website.domain) ? website.domain : 'Unknown'}
                  website_id={test.website_id}
                  role={role}
                  description={test.description}
                />
              );
            })
          ) : project.websites?.length === 0 ? (
            <div className="text-center text-gray-500 py-8">
              <div>
                <p>No tests found.</p>
                {role !== 'viewer' && (
                  <button
                    onClick={() => {
                      if (project.websites && project.websites.length > 0) {
                        handleCreateTest(project.websites[0].website_id, project.websites[0].domain);
                      } else {
                        handleCreateTest(null, null);
                      }
                    }}
                    className="bg-gradient-to-r from-blue-500 to-purple-500 text-white px-3 py-1 rounded-md text-sm hover:from-blue-600 hover:to-purple-600 mt-2"
                  >
                    + Add New Test
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="text-center text-gray-500 py-8">
              <p>No tests found for the selected filters.</p>
            </div>
          )}
        </div>
      </Card>

      {/* Articles Section */}
      <div className="mt-8">
        <p className="text-sm text-gray-500 mb-3">Learn More About A/B Testing:</p>
        <div className="space-y-2">
          <a
            href="https://news.splithub.io/i/the-importance-of-ab-testing-your-website-HD7A8ghICIX/"
            target="_blank"
            rel="noopener noreferrer"
            className="block text-sm text-gray-600 hover:text-blue-600 transition-colors duration-200"
          >
            The Importance of A/B Testing Your Website
          </a>

          <a
            href="https://news.splithub.io/i/creative-ab-testing-ideas-XuZDVNz0PJH/"
            target="_blank"
            rel="noopener noreferrer"
            className="block text-sm text-gray-600 hover:text-blue-600 transition-colors duration-200"
          >
            Creative A/B Testing Ideas
          </a>
        </div>
      </div>
    </div>
  );
};

const AllAccounts = () => {
  const { project_id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { openDrawer } = useDrawer();
  const { fetchProjectDetails } = useData();
  const { setCurrentProjectInfo } = useCurrentProject();
  const { invalidateProjectData } = useFreshData();
  const [activeTab, setActiveTab] = useState('tests');
  const [selectedDomain, setSelectedDomain] = useState('all');

  // Force fresh data on component mount to avoid stale cache issues
  useEffect(() => {
    if (project_id) {
      console.log('[AllProjects] Invalidating cache for fresh data on mount');
      invalidateProjectData(project_id);
    }
  }, [project_id, invalidateProjectData]);

  // Fetch details for the current project
  const { data: currentProject, isLoading: isProjectDetailsLoading, isError: isProjectDetailsError, error: projectDetailsError } = useQuery({
    queryKey: ['projectDetails', project_id],
    queryFn: () => fetchProjectDetails(project_id),
    enabled: !!project_id,
    ...defaultQueryConfig,
    onSuccess: (data) => {
      console.log('Project details loaded successfully:', data);
      // Set current project info in context
      if (data?.project_id && data?.name) {
        setCurrentProjectInfo(data.project_id, data.name);
      }
    },
    onError: (error) => console.error('Failed to fetch project details:', error),
  });

  // Fetch all tests for all websites to calculate active tests count
  const { data: allTestsData } = useQuery({
    queryKey: ['allProjectTests', currentProject?.websites?.map(w => w.website_id)],
    queryFn: async () => {
      if (!currentProject?.websites?.length) return [];

      const testPromises = currentProject.websites.map(async (website) => {
        try {
          const { data } = await axios.get(`/api/tests?website_id=${website.website_id}`);
          return data || [];
        } catch (error) {
          console.error(`Failed to fetch tests for website ${website.website_id}:`, error);
          return [];
        }
      });

      const allTests = await Promise.all(testPromises);
      return allTests.flat();
    },
    enabled: !!currentProject?.websites?.length,
    ...frequentUpdateQueryConfig, // Use frequent update config since this data changes often
  });

  const handleAccountUpdated = () => {
    queryClient.invalidateQueries(['projectDetails', project_id]);
  };

  // Handle website selection from URL - simplified for new structure
  useEffect(() => {
    const queryParams = new URLSearchParams(location.search);
    const websiteId = queryParams.get('website');

    if (websiteId && currentProject?.websites) {
      const website = currentProject.websites.find((site) => site.website_id === websiteId);
      if (website) {
        setSelectedDomain(website.website_id);
        setActiveTab('tests');
      }
    }
  }, [location.search, currentProject?.websites]);

  const handleBuyImpressions = () => {
    openDrawer({
      title: 'Buy Impressions',
      children: (
        <ImpressionsForm
          project_id={currentProject.project_id}
          onImpressionsPurchased={(impressions) => {
            console.log(`Purchased ${impressions} impressions`);
            handleAccountUpdated();
          }}
        />
      ),
    });
  };

  const handleTabClick = (key) => {
    setActiveTab(key);
    // Reset domain selection when switching tabs
    if (key !== 'tests') {
      setSelectedDomain('all');
    }
  };

  const handleWebsiteClick = (website) => {
    // Navigate with website parameter - useEffect will handle the rest
    const queryParams = new URLSearchParams(location.search);
    queryParams.set('website', website.website_id);
    navigate(`${location.pathname}?${queryParams.toString()}`);
  };

  if (isProjectDetailsLoading) return <Loading />;
  if (isProjectDetailsError) return <div>Error: {projectDetailsError.message}</div>;

  const sidebarMenuItems = [
    { key: 'tests', label: 'Tests', icon: 'science' },
    { key: 'websites', label: 'Websites', icon: 'devices' },
    { key: 'settings', label: 'Settings', icon: 'settings' },
    { key: 'instruction', label: 'Instruction', icon: 'content_copy' },
    { key: 'access', label: 'Access', icon: 'share' },
  ];

  // Calculate available impressions as total minus spent and reserved, ensuring it's never negative
  const availableImpressions = Math.max(0,
    (currentProject?.max_impressions || 0) -
    (currentProject?.spent_impressions || 0) -
    Math.max(0, currentProject?.reserved_impressions || 0)
  );

  // Calculate total active tests from fetched data
  const getTotalActiveTests = () => {
    if (!allTestsData) return 0;

    return allTestsData.filter(test =>
      test.status === 'active' || test.status === 'in progress'
    ).length;
  };

  const totalActiveTests = getTotalActiveTests();
  const totalWebsites = currentProject?.websites?.length || 0;
  const totalTests = allTestsData?.length || 0;

  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-[0.2fr_0.6fr_0.2fr] w-[94rem] max-w-full mx-auto mt-8 gap-4">
        <div>
          <Sidebar
            menuItems={sidebarMenuItems.map((item) => ({
              ...item,
              onClick: () => handleTabClick(item.key),
            }))}
            activeTab={activeTab}
          />
        </div>
        <div>
          {currentProject && activeTab === 'tests' && (
            <AllTestsView
              project={currentProject}
              selectedDomain={selectedDomain}
              setSelectedDomain={setSelectedDomain}
              role={currentProject.access_level}
              queryClient={queryClient}
              allTestsData={allTestsData}
              project_id={project_id}
            />
          )}
          {currentProject && activeTab === 'websites' && (
            <WebsitesTab
              project={currentProject}
              handleAccountUpdated={handleAccountUpdated}
              role={currentProject.access_level}
              onSelectWebsite={handleWebsiteClick}
            />
          )}
          {currentProject && activeTab === 'settings' && (
            <SettingsTab project={currentProject} handleAccountUpdated={handleAccountUpdated} role={currentProject.access_level} />
          )}
          {currentProject && activeTab === 'access' && <AccessTab project={currentProject} role={currentProject.access_level} />}
          {currentProject && activeTab === 'instruction' && <Instruction websites={currentProject.websites} />}
        </div>
        <div>
          <div className="space-y-4">
            {/* Impressions Card */}
            <Card>
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 bg-gradient-to-r from-blue-500 to-purple-500 rounded-full flex items-center justify-center">
                  <span className="material-symbols-outlined text-white text-[20px]">
                    insights
                  </span>
                </div>
                <h2 className="text-lg font-bold text-gray-700">Impressions</h2>
              </div>

              <div className="space-y-4">
                <div>
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-sm text-gray-600">Available</span>
                    <span className="text-lg font-bold text-blue-600">
                      {availableImpressions.toLocaleString()}
                    </span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div
                      className="bg-gradient-to-r from-blue-500 to-purple-500 h-2 rounded-full transition-all duration-300"
                      style={{
                        width: `${currentProject?.max_impressions > 0
                          ? (availableImpressions / currentProject.max_impressions) * 100
                          : 0}%`
                      }}
                    ></div>
                  </div>
                  <div className="flex justify-between text-xs text-gray-500 mt-1">
                    <span>0</span>
                    <span>{(currentProject?.max_impressions || 0).toLocaleString()}</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-gray-50 p-3 rounded-lg">
                    <p className="text-xs text-gray-500">Spent</p>
                    <p className="text-lg font-semibold text-gray-700">
                      {currentProject?.spent_impressions.toLocaleString()}
                    </p>
                  </div>
                  <div className="bg-gray-50 p-3 rounded-lg">
                    <p className="text-xs text-gray-500">Reserved</p>
                    <p className="text-lg font-semibold text-gray-700">
                      {currentProject?.reserved_impressions.toLocaleString()}
                    </p>
                  </div>
                </div>

                {currentProject.access_level === 'admin' && (
                  <button
                    onClick={handleBuyImpressions}
                    className="text-white bg-gradient-to-r from-purple-500 to-pink-500 hover:bg-gradient-to-l focus:ring-4 focus:outline-none focus:ring-purple-200 font-medium rounded-lg text-sm px-5 py-2.5 text-center w-full transition-all duration-200"
                  >
                    Add Impressions +
                  </button>
                )}
              </div>
            </Card>

            {/* Project Overview Card */}
            <Card>
              <h2 className="text-lg font-bold text-gray-700 mb-4">Project Overview</h2>
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-blue-500 text-[20px]">
                      devices
                    </span>
                    <span className="text-sm text-gray-600">Websites</span>
                  </div>
                  <span className="text-lg font-semibold text-gray-700">{totalWebsites}</span>
                </div>

                <div className="flex justify-between items-center">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-green-500 text-[20px]">
                      science
                    </span>
                    <span className="text-sm text-gray-600">Active Tests</span>
                  </div>
                  <span className="text-lg font-semibold text-green-600">{totalActiveTests}</span>
                </div>

                <div className="flex justify-between items-center">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-orange-500 text-[20px]">
                      experiment
                    </span>
                    <span className="text-sm text-gray-600">Total Tests</span>
                  </div>
                  <span className="text-lg font-semibold text-orange-600">{totalTests}</span>
                </div>

                <div className="flex justify-between items-center">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-purple-500 text-[20px]">
                      trending_up
                    </span>
                    <span className="text-sm text-gray-600">Conversion Rate</span>
                  </div>
                  <span className="text-lg font-semibold text-purple-600">
                    {currentProject?.conversion_rate ? `${currentProject.conversion_rate.toFixed(2)}%` : '-'}
                  </span>
                </div>
              </div>
            </Card>
          </div>

        </div>
      </div>
    </>
  );
};

export default AllAccounts;
