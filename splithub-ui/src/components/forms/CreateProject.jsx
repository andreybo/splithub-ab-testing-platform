import React, { useState, useEffect } from "react";
import Input from "../ui/Input";
import Button from "../ui/Button";
import { useData } from '../../contexts/DataContext';
import { useDrawer } from '../../contexts/DrawerContext';
import toast from "react-hot-toast";
import { useAuth } from "../../contexts/AuthContext";

const ProjectForm = ({ project_id = '', initialProjectName = '', onProjectSaved }) => {
  const [projectName, setProjectName] = useState(initialProjectName);
  const [loading, setLoading] = useState(false);
  const { createProject, updateProject, deleteProject } = useData();
  const { closeDrawer } = useDrawer();
  const { user } = useAuth();
  const isEditMode = !!project_id;

  useEffect(() => {
    setProjectName(initialProjectName);
  }, [initialProjectName, project_id]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!projectName.trim()) return;

    setLoading(true);

    try {
      if (isEditMode) {
        console.log(`Updating project with ID: ${project_id}`);
        await updateProject({ project_id, newProjectData: { name: projectName, user_id: user.id } });
      } else {
        console.log(`Creating new project`);
        await createProject({ name: projectName, user_id: user.id });
        setProjectName('');
      }
      toast.success('Project saved successfully');
      onProjectSaved && onProjectSaved();
      closeDrawer();
    } catch (error) {
      console.error("Error saving project:", error);
      toast.error('Error saving project. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteProject = async () => {
    if (!isEditMode || !window.confirm("Are you sure you want to delete this project?")) return;

    setLoading(true);

    try {
      console.log(`Deleting project with ID: ${project_id}`);
      await deleteProject(project_id);
      onProjectSaved && onProjectSaved();
      toast.success('Project deleted successfully');
      closeDrawer();
    } catch (error) {
      toast.error('Error deleting the project. Please try again.');
      console.error("Error deleting project:", error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <Input
        label="Project Name"
        value={projectName}
        onChange={(e) => setProjectName(e.target.value)}
        required
      />
      <div className="flex flex-col gap-2 justify-start items-start">
        <div className="flex flex-row justify-between gap-2 w-full">
          <Button type="submit" disabled={loading} className="bg-blue-500 border-blue-500 text-white hover:bg-blue-700">
            {loading ? (isEditMode ? 'Updating...' : 'Creating...') : (isEditMode ? 'Update Project' : 'Create Project')}
          </Button>
          <Button onClick={closeDrawer} buttonType="submit">
            Close
          </Button>
        </div>

          {isEditMode && (
            <button onClick={handleDeleteProject} className="text-sm text-red-500 border-none mt-6 px-0 flex flex-row items-center gap-1">
              <span className="material-symbols-outlined text-[18px] text-red-500">
                delete
              </span>
              Delete Project
            </button>
          )}
      </div>
    </form>
  );
};

export default ProjectForm;
