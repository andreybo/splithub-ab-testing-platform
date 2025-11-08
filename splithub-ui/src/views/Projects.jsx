import React from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useData } from '../contexts/DataContext';
import { useDrawer } from '../contexts/DrawerContext';
import Button from '../components/ui/Button';
import ProjectCard from '../components/ui/ProjectCard';
import CreateProject from '../components/forms/CreateProject';
import Loading from '../components/ui/Loading';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';

const Accounts = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { openDrawer } = useDrawer();
  const { fetchProjectsAndWebsites, deleteProject } = useData();

  const [sortType, setSortType] = React.useState('date_descending'); // Default sort

  const { data: accounts, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['accounts', user?.id, sortType],
    queryFn: () => fetchProjectsAndWebsites(user.id),
    enabled: !!user?.id,
    select: (data) => sortAccounts(data, sortType),
    onSuccess: () => toast.success('Accounts loaded successfully!'),
    onError: (error) => console.log(`Failed to fetch accounts: ${error.message}`)
  });

  const deleteMutation = useMutation({
    mutationFn: (project_id) => deleteProject(project_id),
    onSuccess: () => {
      queryClient.invalidateQueries(['accounts', user?.id]);
      toast.success('Account deleted successfully');
    },
    onError: (error) => console.log(`Error deleting account: ${error.message}`)
  });

  const handleDeleteAccount = (project_id) => {
    deleteMutation.mutate(project_id);
  };

  const handleAccountUpdated = () => {
    refetch();
  };

  const handleCreateAccount = () => {
    openDrawer({
      title: "Create Project",
      children: <CreateProject onProjectCreated={handleAccountUpdated} />
    });
  };

  const handleSortChange = (event) => {
    setSortType(event.target.value);
    refetch();
  };

  function sortAccounts(accounts, sortType) {
    switch (sortType) {
      case 'name_ascending':
        return accounts.slice().sort((a, b) => a.name.localeCompare(b.name));
      case 'name_descending':
        return accounts.slice().sort((a, b) => b.name.localeCompare(a.name));
      case 'date_ascending':
        return accounts.slice().sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
      case 'date_descending':
        return accounts.slice().sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
      default:
        return accounts; // Fallback if no sort type is matched
    }
  }

  if (isLoading) return <Loading />;
  if (isError) return <div>Error: {error.message}</div>;

  return (
    <>
      <div className="w-[94rem] max-w-full pt-2 mx-auto flex md:items-center md:justify-between flex-col md:flex-row gap-4 mb-4">
        <div className='flex gap-4 items-center'>
          <h1 className="text-xl font-semibold">Projects</h1>
          <Button onClick={handleCreateAccount} className="text-sm bg-gradient-to-r from-pink-500 to-purple-500 background-animate text-white py-1 px-2 rounded">
            Add Project +
          </Button>
        </div>
        <div className="flex">
          <div className="relative dropdown-container flex items-center">
            <select onChange={handleSortChange} value={sortType}
              className="appearance-none border-none bg-transparent text-gray-900 py-1 px-4 rounded text-sm w-full">
              <option value="date_descending">Newest First</option>
              <option value="date_ascending">Oldest First</option>
              <option value="name_ascending">A-Z</option>
              <option value="name_descending">Z-A</option>
            </select>
          </div>

        </div>
      </div>
      {accounts && accounts.length > 0 ? (
        <div className="flex flex-col gap-0 w-[94rem] max-w-full pb-2 mx-auto">
          {accounts.map((account) => (
            <ProjectCard
              key={account.project_id}
              project_id={account.project_id}
              title={account.name}
              websites={account.websites}
              impressions={account.max_impressions - account.reserved_impressions - account.spent_impressions}
              userId={user.id}
              role={account.access_level}
              onProjectUpdated={handleAccountUpdated}
              onDeleteProject={handleDeleteAccount}
            />
          ))}
        </div>
      ) : (
        <div className='w-[94rem] max-w-full py-2 mx-auto flex flex-col text-center items-center justify-center gap-4'>
          <div className="text-center text-gray-500">No accounts found</div>

          <Button onClick={handleCreateAccount} className="text-white bg-gradient-to-r from-purple-500 to-pink-500 hover:bg-gradient-to-l focus:ring-4 focus:outline-none focus:ring-purple-200 dark:focus:ring-purple-800 font-medium rounded-lg text-sm px-5 py-2.5 text-center">
            Add new Project +
          </Button>
        </div>
      )}
    </>
  );
};

export default Accounts;
