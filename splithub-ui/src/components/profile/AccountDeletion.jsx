import React, { useState } from 'react';
import Card from '../ui/Card';
import Button from '../ui/Button';
import Input from '../ui/Input';
import axios from '/axiosConfig';
import toast from 'react-hot-toast';
import { useAuth } from '../../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';

const AccountDeletion = ({ user }) => {
  const [showDeleteForm, setShowDeleteForm] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState('');
  const [loading, setLoading] = useState(false);
  const { signOutUser } = useAuth();
  const navigate = useNavigate();

  const handleDeleteAccount = async (e) => {
    e.preventDefault();

    if (deleteConfirmation !== 'DELETE') {
      toast.error('Please type "DELETE" to confirm account deletion');
      return;
    }

    if (!window.confirm('Are you absolutely sure you want to delete your account? This action cannot be undone and all your data will be permanently lost.')) {
      return;
    }

    setLoading(true);

    try {
      await axios.delete('/api/profile/delete');
      toast.success('Account deleted successfully');
      await signOutUser();
      navigate('/login');
    } catch (error) {
      console.error('Error deleting account:', error);
      toast.error('Failed to delete account. Please contact support.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Account Deletion */}
      <Card>
        <div className="mb-6">
          <h2 className="text-xl font-bold text-red-600 mb-2">Delete Account</h2>
          <p className="text-gray-600">Permanently delete your account and all associated data</p>
        </div>

        <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
          <div className="flex items-start">
            <span className="material-symbols-outlined text-red-500 text-[20px] mr-3 mt-0.5">
              warning
            </span>
            <div>
              <h3 className="font-medium text-red-800 mb-2">Warning: This action permanently deletes everything</h3>
              <ul className="text-sm text-red-700 space-y-1">
                <li>• All your projects and tests will be permanently deleted</li>
                <li>• All analytics data will be completely removed</li>
                <li>• Your subscription will be cancelled</li>
                <li>• All data will be permanently erased from our servers</li>
                <li>• You can create a new account with the same email later</li>
              </ul>
            </div>
          </div>
        </div>

        {!showDeleteForm ? (
          <Button
            onClick={() => setShowDeleteForm(true)}
            className="bg-red-500 text-white px-4 py-2 rounded-md hover:bg-red-600"
          >
            Delete My Account
          </Button>
        ) : (
          <form onSubmit={handleDeleteAccount} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Type "DELETE" to confirm account deletion
              </label>
              <Input
                type="text"
                value={deleteConfirmation}
                onChange={(e) => setDeleteConfirmation(e.target.value)}
                placeholder="Type DELETE here"
                required
                className="border-red-300 focus:border-red-500 focus:ring-red-500"
              />
            </div>

            <div className="flex gap-3">
              <Button
                type="submit"
                isLoading={loading}
                disabled={deleteConfirmation !== 'DELETE'}
                className="bg-red-600 text-white px-4 py-2 rounded-md hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Delete Account Permanently
              </Button>
              <Button
                type="button"
                onClick={() => {
                  setShowDeleteForm(false);
                  setDeleteConfirmation('');
                }}
                className="bg-gray-300 text-gray-700 px-4 py-2 rounded-md hover:bg-gray-400"
              >
                Cancel
              </Button>
            </div>
          </form>
        )}
      </Card>

      {/* Contact Support */}
      <Card>
        <div className="mb-6">
          <h2 className="text-xl font-bold text-gray-800 mb-2">Need Help?</h2>
          <p className="text-gray-600">Contact our support team if you have any questions</p>
        </div>

        <div className="bg-gray-50 rounded-lg p-4">
          <div className="flex items-center gap-3">
            <span className="material-symbols-outlined text-gray-500">
              support_agent
            </span>
            <div>
              <h3 className="font-medium text-gray-800">Support Team</h3>
              <p className="text-sm text-gray-600">
                Email us at{' '}
                <a href="mailto:hello@splithub.io" className="text-blue-500 hover:text-blue-700">
                  hello@splithub.io
                </a>
              </p>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
};

export default AccountDeletion;
