import React, { useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useLocation } from 'react-router-dom';
import Button from "../Button";
import TestCard from "../TestCard";
import CreateEditTest from "../../forms/CreateEditTest";
import Loading from "../Loading";
import CreateWebsite from "../../forms/CreateWebsite";
import { useAuth } from "../../../contexts/AuthContext";
import { useDrawer } from "../../../contexts/DrawerContext";
import toast from "react-hot-toast";
import axios from "/axiosConfig";
import Card from "../Card";
import Instruction from '../TabsProject/Instruction';
import { getFavicon } from '../../../utils/getFavicon';
import { defaultQueryConfig } from '../../../utils/queryConfig';

const fetchTests = async ({ queryKey }) => {
  const [, website_id] = queryKey;
  const { data } = await axios.get(`/api/tests?website_id=${website_id}`);
  data.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  return data;
};

const TestsTab = ({ onTestSaved, project_id, role, website, onBack }) => {
  const { user } = useAuth();
  const { openDrawer } = useDrawer();
  const queryClient = useQueryClient();
  const [sortType, setSortType] = useState('date_descending'); // Default sort
  const [activeTab, setActiveTab] = useState('tests');
  const [statusFilter, setStatusFilter] = useState('all');
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const queryParams = new URLSearchParams(location.search);
    const websiteId = queryParams.get('website');
    if (websiteId) {
      // Load the website data based on the websiteId
    }
  }, [location.search]);

  const { data: tests = [], isLoading: isTestsLoading } = useQuery({
    queryKey: ['tests', website.website_id],
    queryFn: fetchTests,
    enabled: !!website.website_id,
    ...defaultQueryConfig,
  });

  const handleCreateTest = () => {
    openDrawer({
      title: "Create Test",
      children: <CreateEditTest onTestSaved={onTestSaved} website_id={website.website_id} domain={website.domain} />
    });
  };

  const handleEditWebsite = () => {
    openDrawer({
      title: "Edit Website",
      children: (
        <CreateWebsite
          project={{ project_id: project_id }}
          website_id={website.website_id}
          existingWebsiteDetails={website}
          isUpdateMode={true}
          onWebsiteSaved={() => queryClient.invalidateQueries(['projectDetails', project_id])}
        />
      )
    });
  };

  const handleDeleteWebsite = async () => {
    try {
      await axios.delete(`/api/websites/${website.website_id}`);
      queryClient.invalidateQueries(['projectDetails', project_id]);
      toast.success('Website deleted successfully');
      onBack(); // Go back to websites tab after deletion
    } catch (error) {
      console.error('Error deleting website:', error);
      console.log('Error deleting website. Please try again.');
    }
  };

  const handleSortChange = (event) => {
    setSortType(event.target.value);
  };

  const handleStatusFilterChange = (status) => {
    setStatusFilter(status);
  };

  function sortTests(tests, sortType) {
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
        return tests; // Fallback if no sort type is matched
    }
  }

  const filteredTests = tests.filter(test => statusFilter === 'all' || test.status === statusFilter);
  const sortedTests = sortTests(filteredTests, sortType);

  const tabs = [
    { key: "tests", label: "Tests", icon: "quiz" },
    { key: "instruction", label: "Instruction", icon: "content_copy" }
  ];

  const statusTabs = [
    { key: "all", label: "All" },
    { key: "active", label: "Active" },
    { key: "in progress", label: "In Progress" },
    { key: "inactive", label: "Inactive" },
    { key: "paused", label: "Paused" }
  ];

  const handleTabClick = (key) => {
    setActiveTab(key);
  };

  const handleBackClick = () => {
    const queryParams = new URLSearchParams(location.search);
    queryParams.delete('website');
    navigate(`${location.pathname}?${queryParams.toString()}`);
    onBack();
  };

  return (
    <Card cardClass="mb-4 pb-0">
      <div className="py-2 mx-auto flex md:items-start md:justify-between flex-col gap-4 mb-0">
        <div className='flex flex-row gap-4 items-center mb-2'>
          <div className='flex flex-col gap-1'>
            <button onClick={handleBackClick} className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[16px] text-gray-950 dark:text-white">
                arrow_back
              </span>
              <span className="text-l font-semibold leading-none">Websites</span>
            </button>
          </div>
        </div>
        <div className='flex flex-row gap-4 justify-between w-full items-start'>
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-2">
              <img src={getFavicon(website.domain)} alt="favicon" className="w-5 h-5" onError={(e) => { e.target.onerror = null; e.target.src = '/path-to-your-default-icon'; }} />
              <span className="text-l font-semibold">{website.domain}</span>
            </div>
            {role !== 'viewer' && (
              <div className="flex flex-col gap-2">
                {role === 'admin' && (
                  <button onClick={handleEditWebsite} className="text-sm text-blue-500 p-0 m-0 border-none bg-none outline-none text-left">
                    Delete Website
                  </button>
                )}
                <button onClick={handleCreateTest} className="text-sm text-blue-500 p-0 m-0 border-none bg-none outline-none text-left">
                  Add Test
                </button>
              </div>
            )}
          </div>
          {role !== 'viewer' && (
            <Button onClick={handleCreateTest}
              className="text-sm bg-gradient-to-r from-pink-500 to-purple-500 background-animate text-white py-1 px-2 rounded">
              Add Test +
            </Button>
          )}
        </div>
        <div className="flex w-full gap-4 border-b mt-2 border-gray-300 bg-g bg-gradient-to-t from-gray-100 to-20%">
          <ul className="flex flex-row gap-4">
            {tabs.map((tab) => (
              <li
                key={tab.key}
                className={`cursor-pointer ${activeTab === tab.key
                    ? "border-b-[2px] border-blue-500 mb-[-1px]"
                    : ""
                  }`}
              >
                <a
                  {...(!tab.link
                    ? {
                      onClick: () => handleTabClick(tab.key),
                    }
                    : {
                      href: tab.link,
                    })}
                  className={`flex items-center px-4 py-2 text-sm font-medium gap-2 ${activeTab === tab.key
                      ? "text-blue-700 dark:text-blue-500"
                      : "text-gray-900 hover:bg-gray-200 dark:text-white dark:hover:bg-gray-700"
                    }`}
                >
                  <span className="material-symbols-outlined text-[16px]">
                    {tab.icon}
                  </span>{" "}
                  {tab.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
      {activeTab === 'tests' ? (
        <>
          <div className="flex flex-row justify-between w-full mt-4">
            <ul className="flex flex-row gap-2">
              {statusTabs.map((tab) => (
                <li
                  key={tab.key}
                  onClick={() => handleStatusFilterChange(tab.key)}
                >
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
            <div className="relative dropdown-container flex items-center">
              <div>
                <label htmlFor="sortTests" className="mr-2 text-sm font-medium text-gray-700">Sort by:</label>
                <select
                  onChange={handleSortChange}
                  value={sortType}
                  id="sortTests"
                  className="bg-white appearance-none border-[1px] bg-transparent text-gray-900 py-1 px-2 rounded text-sm border-gray-400"
                  aria-label="Sort tests by"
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
          </div>
          {isTestsLoading ? (
            <Loading />
          ) : (
            <div className="flex flex-col gap-2 w-full py-2 mb-4 mt-2">
              {sortedTests.length > 0 ? (
                sortedTests.map((test) => (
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
                    onTestUpdated={() => queryClient.invalidateQueries(['tests', website.website_id])}
                    domain={website.domain}
                    website_id={website.website_id}
                    role={role}
                    description={test.description}
                  />
                ))
              ) : (
                <div className="text-center text-gray-500 mt-4">No tests found</div>
              )}
            </div>
          )}
        </>
      ) : (
        <Instruction website_id={website.website_id} websites={[website]} />
      )}
    </Card>
  );
};

export default TestsTab;
