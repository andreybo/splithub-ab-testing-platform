import React, { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';

const OAuthCallback = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { authService } = useAuth();

  useEffect(() => {
    console.log('🔄 OAuthCallback: Starting callback handling');
    console.log('🔍 OAuthCallback: URL search params:', searchParams.toString());
    console.log('🔍 OAuthCallback: Current URL:', window.location.href);

    const handleCallback = async () => {
      const token = searchParams.get('token');
      const error = searchParams.get('error');

      console.log('🔑 OAuthCallback: Token from URL:', token ? 'RECEIVED' : 'NOT_FOUND');
      console.log('❌ OAuthCallback: Error from URL:', error);

      if (error) {
        console.error('❌ OAuthCallback: OAuth error received:', error);
        toast.error(`OAuth error: ${error}`);
        navigate('/login');
        return;
      }

      if (!token) {
        console.error('❌ OAuthCallback: No token received from OAuth provider');
        toast.error('No token received from OAuth provider');
        navigate('/login');
        return;
      }

      try {
        console.log('📡 OAuthCallback: Calling authService.handleOAuthCallback');
        const { user, error: callbackError } = await authService.handleOAuthCallback(token);

        console.log('📡 OAuthCallback: Callback result - user:', user, 'error:', callbackError);

        if (callbackError) {
          console.error('❌ OAuthCallback: Callback error:', callbackError);
          toast.error(callbackError);
          navigate('/login');
          return;
        }

        if (user) {
          console.log('✅ OAuthCallback: Login successful, user:', user);
          toast.success('Successfully logged in with Google!');
          navigate('/');
        } else {
          console.error('❌ OAuthCallback: No user returned');
          toast.error('Failed to get user information');
          navigate('/login');
        }
      } catch (error) {
        console.error('❌ OAuthCallback: Exception in callback:', error);
        toast.error('Authentication failed');
        navigate('/login');
      }
    };

    handleCallback();
  }, [searchParams, navigate, authService]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
        <p className="mt-4 text-gray-600">Completing authentication...</p>
      </div>
    </div>
  );
};

export default OAuthCallback;