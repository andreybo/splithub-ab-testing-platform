import React, { useState } from 'react';
import { Navigate, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext'; // Adjust the path as needed
import Button from '../components/ui/Button';
import Logo from '../assets/logoBlack.svg';
import LogoV from '../assets/logover.svg';
import s3 from '../assets/s3.svg';
import s4 from '../assets/s4.svg';
import toast from "react-hot-toast";
import Input from '../components/ui/Input';

// Helper functions for conditional logging
const devLog = (...args) => {
  if (import.meta.env.DEV) {
    console.log(...args);
  }
};

const devError = (...args) => {
  if (import.meta.env.DEV) {
    console.error(...args);
  }
};

const Login = () => {

  const { user, isAuthInitializing, signInUser, signInWithGoogle } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();

  devLog('Login component: user:', user);
  devLog('Login component: isAuthInitializing:', isAuthInitializing);

  // If user is already authenticated, redirect to dashboard
  if (!isAuthInitializing && user) {
    devLog('Login: User already authenticated, redirecting to dashboard');
    return <Navigate to="/" replace />;
  }

  // Prevent rendering login form if we're in the middle of authentication
  if (isLoading && user) {
    devLog('Login: User authenticated during login process, redirecting');
    return <Navigate to="/" replace />;
  }

  const handleEmailLogin = async () => {
    if (isLoading) return;

    setIsLoading(true);
    try {
      devLog('📧 Login: Starting email login process');
      devLog('📧 Login: Email:', email);
      const { user, error } = await signInUser(email, password);

      devLog('📧 Login: signInUser response - user:', user, 'error:', error);

      if (error) {
        devLog('❌ Login: Error occurred:', error);
        // Error handling is done in AuthContext
        return;
      }

      if (user) {
        devLog('✅ Login: Login successful, user:', user);
        devLog('🚀 Login: Auth state will be updated automatically, React router will handle redirect');
        // Don't manually navigate - let the React router <Navigate> component handle the redirect
        // when the auth state updates
      } else {
        devLog('⚠️ Login: No user returned but no error');
      }
    } catch (error) {
      devError('❌ Login error in catch:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    if (isLoading) return;

    setIsLoading(true);
    try {
      await signInWithGoogle();
      // Note: This will redirect to Google, so we don't need to handle the response here
    } catch (error) {
      devError('Google login error:', error);
      setIsLoading(false);
    }
  };

  return (
    <div className="w-full min-h-screen bg-[url('/src/assets/login-bg.jpg')] bg-cover">
      <div className="grid mobile:grid-cols-1 grid-cols-[1fr_500px] gap-4 p-6 min-h-screen">
        <div className="flex justify-center items-center mobile:hidden">
          <div className='block w-[90%] h-full max-w-[440px] relative animate-pulse'>
            <img src={s3} className='absolute top-0 left-0 w-full h-full' />
            <img src={s4} className='absolute top-0 left-0 w-full h-full' />
          </div>
        </div>
        <div className="flex flex-col h-full justify-between w-full p-4 bg-white border border-gray-200 rounded-lg shadow pulse">

          <div className="flex flex-col gap-0">
            <div className="flex flex-col p-6">
              <div className="flex items-center justify-center pb-12 pt-6 flex-col">
                <img
                  src={LogoV}
                  alt="SplitHub"
                  className="w-[120px]"
                />
              </div>
              <div className="flex row items-center mb-8 gap-4">
                <div className="flex px-1 pb-2 border-b-blue-500 border-b-2 cursor-default">
                  <p className="text-base dark:text-white">Log in</p>
                </div>
                <Link to="/registration" className="flex px-1 pb-2 border-b-white dark:border-b-gray-800 border-b-2 hover:border-b-blue-500 dark:hover:border-b-blue-500">
                  <p className="text-base text-gray-400">Registration</p>
                </Link>
              </div>
              <div className="flex flex-col">
                <div className="space-y-4 flex flex-col">
                  <Input label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" />
                  <div>
                    <Input label="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" />
                  </div>
                  <Button buttonType="primary" onClick={handleEmailLogin} className="bg-gray-900 rounded-full text-white" disabled={isLoading}>
                    {isLoading ? 'Logging in...' : 'Login'}
                  </Button>
                  <Button buttonType="secondary" onClick={handleGoogleLogin} className="rounded-full">
                    Login with Google
                  </Button>
                </div>
              </div>
            </div>
          </div>
          <div className="px-6">
            <div className="flex flex-col gap-4 pt-10 pb-6 border-t-[1px] border-gray-200 dark:border-gray-700">
              <img src={Logo} alt="SplitHub" className="w-[120px] mx-auto mb-1 opacity-50" />
              <p className="text-l font-base text-gray-400 dark:text-gray-400 text-center">
                The Ultimate Tool for Split Testing
              </p>
              <div className="flex flex-row gap-2 justify-center items-center">
                <a href="https://splithub.io/terms" className="text-gray-300 dark:text-gray-600 underline hover:text-gray-950 dark:hover:text-white">Terms of Service</a>
                <span className="block w-[4px] h-[4px] bg-gray-300 dark:bg-gray-400 rounded-full"></span>
                <a href="https://splithub.io/privacy" className="text-gray-300 dark:text-gray-600 underline hover:text-gray-950 dark:hover:text-white">Privacy Policy</a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
