import React, { useState } from 'react';
import { Navigate, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext'; // Adjust the path as needed
import Button from '../components/ui/Button';
import toast from "react-hot-toast";
import Logo from '../assets/logoBlack.svg';
import LogoV from '../assets/logover.svg';
import s3 from '../assets/s3.svg';
import s4 from '../assets/s4.svg';
import Input from '../components/ui/Input';

const Registration = () => {
  const { user, isAuthInitializing, signUpUser, signInWithGoogle } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();

  // If user is already authenticated, redirect to dashboard
  if (!isAuthInitializing && user) {
    return <Navigate to="/" replace />;
  }

  const handleRegistration = async () => {
    if (!validatePassword(password)) {
      toast.error('Password must meet the following criteria:');
      toast.error('- Minimum 8 characters');
      toast.error('- At least one uppercase letter (A-Z)');
      toast.error('- At least one lowercase letter (a-z)');
      toast.error('- At least one digit (0-9)');
      return;
    }

    if (!email || !password) {
      toast.error('Email and password are required.');
      return;
    }

    if (isLoading) return;

    setIsLoading(true);
    try {
      const { user, error } = await signUpUser(email, password);

      if (error) {
        // Handle specific error messages from backend
        if (error.includes('User already exists')) {
          toast.error('📧 This email is already registered. Redirecting to login page...', {
            duration: 5000,
            id: 'user-exists'
          });
          // Redirect to login after a delay
          setTimeout(() => {
            navigate('/login');
          }, 2500);
        } else if (error.includes('already registered with Google')) {
          toast.error('🔑 This email is registered with Google. Please use "Login with Google" instead. Redirecting...', {
            duration: 5000,
            id: 'google-user-exists'
          });
          setTimeout(() => {
            navigate('/login');
          }, 2500);
        } else {
          toast.error(error);
        }
        return;
      }

      if (user) {
        console.log('Registration success:', user);
        // Success toast is shown in AuthContext
        // Small delay to let the user see the success message
        setTimeout(() => {
          navigate('/', { replace: true });
        }, 1000);
      }
    } catch (error) {
      console.error('Registration error:', error);
      toast.error('Registration failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };


  // Google OAuth registration - uses the same flow as login since backend handles user creation
  const handleGoogleRegistration = async () => {
    if (isLoading) return;

    setIsLoading(true);
    try {
      await signInWithGoogle();
      // Note: This will redirect to Google, so we don't need to handle the response here
      // The backend will automatically create a new user if one doesn't exist
    } catch (error) {
      console.error('Google registration error:', error);
      toast.error('Google registration failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const validatePassword = (password) => {
    const minLength = 8;
    const uppercaseRegex = /[A-Z]/;
    const lowercaseRegex = /[a-z]/;
    const digitRegex = /\d/;

    if (password.length < minLength) {
      return false;
    }

    if (!uppercaseRegex.test(password)) {
      return false;
    }

    if (!lowercaseRegex.test(password)) {
      return false;
    }

    if (!digitRegex.test(password)) {
      return false;
    }

    return true;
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
                <Link to="/login" className="flex px-1 pb-2 border-b-white dark:border-b-gray-800 border-b-2 hover:border-b-blue-500 dark:hover:border-b-blue-500">
                  <p className="text-base text-gray-400">Log In</p>
                </Link>
                <div className="flex px-1 pb-2 border-b-blue-500 border-b-2 cursor-default">
                  <p className="text-base dark:text-white">Registration</p>
                </div>
              </div>
              <div className="flex flex-col">
                <div className="space-y-4 flex flex-col">
                  <Input label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" />
                  <div>
                    <Input label="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" />
                  </div>
                  <Button buttonType="primary" onClick={handleRegistration} className="bg-gray-900 rounded-full text-white" disabled={isLoading}>
                    {isLoading ? 'Registering...' : 'Register'}
                  </Button>
                  <Button buttonType="secondary" onClick={handleGoogleRegistration} disabled={isLoading}>
                    {isLoading ? 'Redirecting to Google...' : 'Register with Google'}
                  </Button>
                  <div className="text-xs text-gray-500 mt-2">
                    <ul>
                      <li>Password must be at least 8 characters long.</li>
                      <li>Password must contain at least one uppercase letter (A-Z).</li>
                      <li>Password must contain at least one lowercase letter (a-z).</li>
                      <li>Password must contain at least one digit (0-9).</li>
                    </ul>
                  </div>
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

export default Registration;
