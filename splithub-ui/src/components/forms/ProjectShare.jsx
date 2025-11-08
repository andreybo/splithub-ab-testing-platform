import React, { useState, useEffect } from "react";
import { useQuery } from '@tanstack/react-query';
import Input from "../ui/Input";
import Button from "../ui/Button";
import { useData } from '../../contexts/DataContext';
import { useAuth } from '../../contexts/AuthContext';
import { useDrawer } from '../../contexts/DrawerContext';
import toast from "react-hot-toast";
import Select from "../ui/Select";
import axios from "/axiosConfig";

const ProjectShare = ({ project_id }) => {
  const [loading, setLoading] = useState(false);
  const { shareProject, fetchAccessList, removeAccess } = useData();
  const { closeDrawer } = useDrawer();
  const [email, setEmail] = useState('');
  const [accessList, setAccessList] = useState([]);
  const { user } = useAuth();
  const [accessLevel, setAccessLevel] = useState('viewer');

  const { data: accessData, error, refetch } = useQuery({
    queryKey: ['accessList', project_id],
    queryFn: () => fetchAccessList(project_id),
    enabled: !!project_id,
    onError: (error) => {
      console.error("Error fetching access list:", error);
      console.log("Failed to fetch access list");
    }
  });

  useEffect(() => {
    if (accessData) {
      setAccessList(accessData);
    }
  }, [accessData]);

  const fetchUserIdByEmail = async (email) => {
    try {
      const response = await axios.get(`/api/users/email/${email}`);
      return response.data.id;
    } catch (error) {
      console.error("Error fetching user ID:", error);
      console.log("Users email not found");
      toast.error('Users email not found');
      throw error;
    }
  };

  const handleShare = async (event) => {
    event.preventDefault();
    if (!email.trim()) return;

    setLoading(true);
    try {
      const user_id = await fetchUserIdByEmail(email);
      const response = await shareProject({ project_id, user_id, access_level: accessLevel });
      setAccessList([...accessList, { ...response, email }]);
      setEmail('');
      toast.success('Account shared successfully');
      refetch();
    } catch (error) {
      console.error("Error sharing account:", error);
      console.log("Error sharing account: " + error.message);
    } finally {
      setLoading(false);
      closeDrawer();
    }
  };


  const handleUnshare = async (userIdToRemove) => {
    setLoading(true);
    try {
      await removeAccess({ project_id, user_id: userIdToRemove });
      setAccessList(accessList.filter(item => item.user_id !== userIdToRemove));
      toast.success('Access revoked successfully');
      refetch();
    } catch (error) {
      console.error("Error revoking access:", error);
      console.log('Failed to revoke access');
    } finally {
      setLoading(false);
    }
  };

  const defaultLevels = [
    { label: "Viewer", value: "viewer" },
    { label: "Editor", value: "editor" },
  ];

  return (
    <>
      <form onSubmit={handleShare} className="flex flex-col gap-4 justify-start items-start">
        <Input
          label="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          className="w-full"
        />
        <Select
          value={accessLevel}
          onChange={(e) => setAccessLevel(e.target.value)}
          options={defaultLevels}
          className="mt-2 w-full"
        />
        <Button type="submit" disabled={loading} className="bg-blue-500 text-white hover:bg-blue-700">
          Share Access
        </Button>
      </form>
      <div className='border-t border-gray-200 mt-6 mb-6'></div>
      <h2 className='font-xl text-gray-700 font-bold'>Access list</h2>
      <div className="flex flex-col gap-4 mt-2">
        <table>
          <thead>
            <tr className="border-b bg-gray-100">
              <th className="text-left font-normal text-gray-500 text-sm p-2">Email</th>
              <th className="text-left font-normal text-gray-500 text-sm p-2">Access Level</th>
              <th className="text-right font-normal text-gray-500 text-sm p-2">Actions</th>
            </tr>
          </thead>
          <tbody>
            {accessList.map((item) => (
              <tr key={item.user_id}>
                <td className="px-2 py-2">
                  <p className="text-sm">{item.email}</p>
                </td>
                <td className="px-2 py-2">
                  <p className="text-gray-300 text-sm">{item.access_level}</p>
                </td>
                <td className="flex justify-end py-2">
                  {item.user_id !== user.id && (
                    <Button onClick={() => handleUnshare(item.user_id)} className="bg-red-500 hover:bg-red-700 text-white">
                      Unshare
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
};

export default ProjectShare;
