import React, { useEffect, useState } from 'react';
import { useParams, NavLink } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Button from "../components/ui/Button";
import TestCard from "../components/ui/TestCard";
import CreateEditTest from "../components/forms/CreateEditTest";
import Loading from "../components/ui/Loading";
import { useAuth } from "../contexts/AuthContext";
import { useDrawer } from "../contexts/DrawerContext";
import toast from "react-hot-toast";
import axios from "/axiosConfig";
import { defaultQueryConfig } from '../utils/queryConfig';

const fetchTests = async ({ queryKey }) => {
  const [, website_id] = queryKey;
  const { data } = await axios.get(`/api/tests?website_id=${website_id}`);
  data.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  return data;
};

const fetchWebsiteAndRole = async ({ queryKey }) => {
  const [, website_id, user_id] = queryKey;
  const { data: website } = await axios.get(`/api/websites/${website_id}`);
  let role = null;

  if (website?.project_id && user_id) {
    const { data: roleData } = await axios.get(`/api/project_access/role?project_id=${website.project_id}&user_id=${user_id}`);
    role = roleData;
  }

  return { website, role };
};

const Tests = () => {
  const { user } = useAuth();
  const { openDrawer } = useDrawer();
  const { website_id } = useParams();
  const queryClient = useQueryClient();
  const [userRole, setUserRole] = useState(null);
  const [sortType, setSortType] = useState('date_descending'); // Default sort

  const { data, isLoading: isWebsiteAndRoleLoading } = useQuery({
    queryKey: ['websiteAndRole', website_id, user.id],
    queryFn: fetchWebsiteAndRole,
    enabled: !!website_id && !!user.id,
    ...defaultQueryConfig,
    onSuccess: (data) => {
      console.log("Fetched role:", data.role); // Add console log to verify role data
      setUserRole(data.role || 'viewer');  // Default to 'viewer' if role is null
    },
    onError: (error) => {
      console.log("Failed to fetch website or user role");
      console.error("Error fetching website or user role:", error);
    }
  });

  const { data: tests = [], isLoading: isTestsLoading } = useQuery({
    queryKey: ['tests', website_id, sortType],
    queryFn: fetchTests,
    enabled: !!website_id,
    ...defaultQueryConfig,
    select: (data) => sortTests(data, sortType),
  });

  const handleCreateTest = () => {
    openDrawer({
      title: "Create Test",
      children: <CreateEditTest onTestSaved={() => queryClient.invalidateQueries(['tests', website_id])} website_id={website_id} domain={data?.website?.domain} />
    });
  };

  const handleEditTest = (test) => {
    openDrawer({
      title: "Edit Test",
      children: <CreateEditTest onTestSaved={() => queryClient.invalidateQueries(['tests', website_id])} existingTestDetails={test} website_id={website_id} domain={data?.website?.domain} />
    });
  };

  const handleDeleteTest = async (testId) => {
    try {
      await axios.delete(`/api/tests/${testId}`);
      queryClient.invalidateQueries(['tests', website_id]);
      toast.success('Test deleted successfully');
    } catch (error) {
      console.error('Error deleting test:', error);
      console.log('Error deleting test. Please try again.');
    }
  };

  const handleSortChange = (event) => {
    setSortType(event.target.value);
    queryClient.invalidateQueries(['tests', website_id]);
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

  const renderUserRoleActions = () => {
    if (userRole !== 'viewer') {
      return (
        <div className="flex gap-4">
          <button onClick={handleCreateTest} className="text-l bg-none border-blue-500 hover:bg-blue-500 text-blue-500 py-1 px-2 w-[34px] h-[34px] border-[1px] rounded-full hover:text-white">
            +
          </button>
        </div>
      );
    }
  };

  useEffect(() => {
    if (data && data.role) {
      console.log("Setting user role:", data.role);
      setUserRole(data.role);
    }
  }, [data]);

  return (
    <>
      <div className="w-[94rem] max-w-full py-2 mx-auto flex md:items-start md:justify-between flex-col md:flex-row gap-4 mb-4">
        <div className="flex flex-row gap-4">
          <NavLink to="/projects" className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[16px] text-gray-950 dark:text-white">
              arrow_back
            </span>
            {isWebsiteAndRoleLoading ? (
              <span className="text-l font-semibold text-gray-500">Loading...</span>
            ) : (
              <span className="text-l font-semibold leading-none">{data?.website?.domain}</span>
            )}
          </NavLink>
          {renderUserRoleActions()}
        </div>
        <div className="flex">
          <div className="relative dropdown-container flex items-center">
            <select
              onChange={handleSortChange}
              value={sortType}
              className="appearance-none border-none bg-transparent text-gray-900 py-1 px-4 rounded text-sm w-full"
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
      {isTestsLoading || isWebsiteAndRoleLoading ? (
        <Loading />
      ) : (
        tests.length > 0 ? (
          <div className="flex flex-col gap-0 w-[94rem] max-w-full py-2 mx-auto">
            {tests.map((test) => (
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
                onTestUpdated={() => queryClient.invalidateQueries(['tests', website_id])}
                onEdit={() => handleEditTest(test)}
                onDelete={() => handleDeleteTest(test.test_id)}
                userId={user.id}
                domain={data?.website?.domain}
                website_id={website_id}
                role={userRole}
              />
            ))}
            {userRole !== 'viewer' && (
              <div className="flex gap-4">
                <Button onClick={handleCreateTest} buttonType="dark">
                  Add Test
                </Button>
              </div>
            )}
          </div>
        ) : (
          <div className='flex flex-col text-center items-center justify-center gap-4'>
            <div className="text-center text-gray-500">No tests found</div>
            {userRole !== 'viewer' && (
              <Button onClick={handleCreateTest} className="text-sm bg-gray-900 hover:bg-blue-500 text-white py-1 px-2 rounded">
                Add Test
              </Button>
            )}
          </div>
        )
      )}
    </>
  );
};

export default Tests;
