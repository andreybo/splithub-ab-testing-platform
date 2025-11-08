import React, { useState, useEffect } from 'react';
import Button from '../Button';
import Input from '../Input';
import { useData } from '../../../contexts/DataContext';
import { useAuth } from '../../../contexts/AuthContext';
import { useDrawer } from '../../../contexts/DrawerContext';
import toast from 'react-hot-toast';
import ImpressionsForm from '../../forms/ImpressionsForm';
import Card from '../Card';

const SettingsTab = ({ project, handleAccountUpdated, role }) => {
  const [projectName, setProjectName] = useState(project.name);
  const [loading, setLoading] = useState(false);
  const { updateProject, deleteProject } = useData();
  const { user } = useAuth();
  const { openDrawer } = useDrawer();

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!projectName.trim()) return;

    setLoading(true);

    try {
      await updateProject({ project_id: project.project_id, newProjectData: { name: projectName, user_id: user.id } });
      toast.success('Account updated successfully');
      handleAccountUpdated();
    } catch (error) {
      console.error("Error updating account:", error);
      console.log('Error updating account. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteProject = async () => {
    if (!window.confirm("Are you sure you want to delete this account?")) return;

    setLoading(true);

    try {
      await deleteProject(project.project_id);
      toast.success('Project deleted successfully');
      handleAccountUpdated();
    } catch (error) {
      toast.error('Error deleting the project. Please try again.');
      console.error("Error deleting project:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleBuyImpressions = () => {
    openDrawer({
      title: "Buy Impressions",
      children: (
        <ImpressionsForm
          project_id={project.project_id}
          onImpressionsPurchased={(impressions) => {
            console.log(`Purchased ${impressions} impressions`);
            handleAccountUpdated();
          }}
        />
      ),
    });
  };

  return (
    <Card title="Settings">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Input
          label="Project Name"
          value={projectName}
          disabled={role!=='admin'}
          onChange={(e) => setProjectName(e.target.value)}
          required
        />
        {role === 'admin' && (
        <div className="flex flex-col gap-2 justify-start items-start">
          <div className="flex flex-row justify-between gap-2 w-full">
            <Button type="submit" disabled={loading} className="bg-blue-500 border-blue-500 text-white hover:bg-blue-700">
              {loading ? 'Updating...' : 'Update Project'}
            </Button>
            <button onClick={handleDeleteProject} className="text-sm text-red-500 border-none px-0 flex flex-row items-center gap-1">
              <span className="material-symbols-outlined text-[18px] text-red-500">
                delete
              </span>
              Delete Project
            </button>
          </div>
        </div>
        )}
      </form>
    </Card>
  );
};

export default SettingsTab;
