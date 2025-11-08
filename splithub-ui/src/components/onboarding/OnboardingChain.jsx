import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import Button from '../ui/Button';
import Input from '../ui/Input';
import toast from 'react-hot-toast';
import { onboardingApi } from '../../api/onboardingApi';

const OnboardingChain = ({ onComplete }) => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [currentStep, setCurrentStep] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [projectData, setProjectData] = useState(null);
  const [websiteData, setWebsiteData] = useState(null);
  const [testData, setTestData] = useState(null);
  const [formData, setFormData] = useState({
    howDidYouHear: '',
    companyRole: '',
    experienceWithABTesting: '',
    companySize: '',
    primaryGoal: '',
    websiteUrl: '',
    testName: '',
    testPageUrl: '',
    testDescription: ''
  });

  // Debug effect to track state changes
  useEffect(() => {
    console.log('OnboardingChain state update:', {
      currentStep,
      projectData,
      websiteData,
      formDataUrl: formData.websiteUrl
    });
  }, [currentStep, projectData, websiteData, formData.websiteUrl]);

  const totalSteps = 6; // Updated to include test creation step

  const howDidYouHearOptions = [
    { value: 'google', label: 'Google Search' },
    { value: 'referral', label: 'Friend/Colleague Referral' },
    { value: 'social_media', label: 'Social Media' },
    { value: 'blog', label: 'Blog/Article' },
    { value: 'conference', label: 'Conference/Event' },
    { value: 'advertisement', label: 'Advertisement' },
    { value: 'other', label: 'Other' }
  ];

  const companyRoleOptions = [
    { value: 'founder', label: 'Founder/CEO' },
    { value: 'marketing', label: 'Marketing Manager' },
    { value: 'product', label: 'Product Manager' },
    { value: 'developer', label: 'Developer' },
    { value: 'designer', label: 'Designer' },
    { value: 'analyst', label: 'Data Analyst' },
    { value: 'other', label: 'Other' }
  ];

  const experienceOptions = [
    { value: 'none', label: 'No experience' },
    { value: 'basic', label: 'Basic knowledge' },
    { value: 'intermediate', label: 'Some experience' },
    { value: 'advanced', label: 'Very experienced' }
  ];

  const companySizeOptions = [
    { value: 'solo', label: 'Solo/Freelancer' },
    { value: 'small', label: '2-10 employees' },
    { value: 'medium', label: '11-50 employees' },
    { value: 'large', label: '51-200 employees' },
    { value: 'enterprise', label: '200+ employees' }
  ];

  const handleNext = async () => {
    if (currentStep === 1) {
      // Validate first step
      if (!formData.howDidYouHear || !formData.companyRole || !formData.experienceWithABTesting) {
        toast.error('Please fill in all required fields');
        return;
      }
    }

    if (currentStep === 2) {
      // Submit survey and create project
      await handleSurveySubmit();
    } else if (currentStep === 4 && formData.websiteUrl) {
      // Add domain - check if project data exists
      if (!projectData || !projectData.project_id) {
        toast.error('Project data is missing. Please restart the onboarding process.');
        setCurrentStep(1); // Go back to start
        return;
      }
      await handleAddDomain();
    } else if (currentStep === 5) {
      // Show loading state first, then create test
      if (!formData.testName || !formData.testPageUrl) {
        toast.error('Please fill in test name and page URL');
        return;
      }

      // Move to loading step first
      setCurrentStep(currentStep + 0.5); // Use 5.5 as loading step

      // Then create test after a delay
      setTimeout(() => {
        handleCreateTest();
      }, 500);
    } else {
      setCurrentStep(prev => Math.min(prev + 1, totalSteps));
    }
  };

  const handleSurveySubmit = async () => {
    setIsLoading(true);
    try {
      const data = await onboardingApi.submitSurvey({
        howDidYouHear: formData.howDidYouHear,
        companyRole: formData.companyRole,
        experienceWithABTesting: formData.experienceWithABTesting,
        companySize: formData.companySize,
        primaryGoal: formData.primaryGoal
      });

      console.log('Survey response data:', data);
      console.log('Project from response:', data.project);

      if (!data.project) {
        throw new Error('No project data received from survey submission');
      }

      setProjectData(data.project);
      setCurrentStep(3); // Move to project creation step
      toast.success('Survey completed!');

      // Note: Don't call onComplete yet - we have more steps
    } catch (error) {
      console.error('Survey submit error:', error);
      toast.error(error.message || error.response?.data?.detail || 'Failed to submit survey');
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddDomain = async () => {
    setIsLoading(true);
    try {
      // Debug logging
      console.log('handleAddDomain called');
      console.log('projectData:', projectData);
      console.log('formData.websiteUrl:', formData.websiteUrl);

      if (!projectData || !projectData.project_id) {
        throw new Error('Project data is missing. Please complete the survey first.');
      }

      if (!formData.websiteUrl) {
        throw new Error('Website URL is required.');
      }

      const data = await onboardingApi.addDomain(projectData.project_id, formData.websiteUrl);

      setWebsiteData(data.website);
      toast.success('Domain added successfully!');
      setCurrentStep(5); // Move to test creation step
    } catch (error) {
      console.error('Add domain error:', error);
      toast.error(error.message || error.response?.data?.detail || 'Failed to add domain');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateTest = async () => {
    setIsLoading(true);
    try {
      // Validate test data
      if (!formData.testName || !formData.testPageUrl) {
        toast.error('Please fill in test name and page URL');
        return;
      }

      const testData = {
        name: formData.testName,
        page_path: formData.testPageUrl,
        description: formData.testDescription
      };

      // Show fake loading for better UX
      await new Promise(resolve => setTimeout(resolve, 1500));

      const data = await onboardingApi.createTest(websiteData.website_id, testData);

      setTestData(data.test);
      toast.success('Test created successfully!');

      // Complete the onboarding process
      await handleCompleteOnboarding();

      setCurrentStep(6); // Move to completion step
    } catch (error) {
      console.error('Create test error:', error);
      toast.error(error.response?.data?.detail || 'Failed to create test');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCompleteOnboarding = async () => {
    try {
      await onboardingApi.completeOnboarding();

      // Now call onComplete since onboarding is fully done
      if (onComplete) {
        onComplete();
      }

      // Don't auto-redirect anymore, let user choose
    } catch (error) {
      console.error('Complete onboarding error:', error);
      toast.error('Failed to complete onboarding');
    }
  };


  const handleSkip = async () => {
    if (currentStep === 4) {
      // Skip adding domain, go to completion
      await handleCompleteOnboarding();
      setTimeout(() => {
        navigate(`/dashboard/${projectData.project_id}`);
      }, 2000);
    } else if (currentStep === 5) {
      // Skip test creation, go to completion
      await handleCompleteOnboarding();
      setCurrentStep(6);
    } else {
      setCurrentStep(prev => Math.min(prev + 1, totalSteps));
    }
  };

  const renderStep = () => {
    switch (currentStep) {
      case 1:
        return (
          <div className="space-y-6">
            <div className="text-center">
              <h2 className="text-2xl font-bold text-gray-900">Welcome to SplitHub! 🎉</h2>
              <p className="mt-2 text-gray-600">Let's get to know you better to provide the best experience</p>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  How did you hear about us? *
                </label>
                <select
                  value={formData.howDidYouHear}
                  onChange={(e) => setFormData(prev => ({ ...prev, howDidYouHear: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
                  required
                >
                  <option value="">Select an option</option>
                  {howDidYouHearOptions.map(option => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  What's your role in the company? *
                </label>
                <select
                  value={formData.companyRole}
                  onChange={(e) => setFormData(prev => ({ ...prev, companyRole: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
                  required
                >
                  <option value="">Select your role</option>
                  {companyRoleOptions.map(option => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  How much experience do you have with A/B testing? *
                </label>
                <select
                  value={formData.experienceWithABTesting}
                  onChange={(e) => setFormData(prev => ({ ...prev, experienceWithABTesting: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
                  required
                >
                  <option value="">Select experience level</option>
                  {experienceOptions.map(option => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Company size (optional)
                </label>
                <select
                  value={formData.companySize}
                  onChange={(e) => setFormData(prev => ({ ...prev, companySize: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="">Select company size</option>
                  {companySizeOptions.map(option => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        );

      case 2:
        return (
          <div className="space-y-6">
            <div className="text-center">
              <h2 className="text-2xl font-bold text-gray-900">Tell us about A/B testing 🧪</h2>
              <p className="mt-2 text-gray-600">This helps us customize your experience</p>
            </div>

            <div className="bg-blue-50 p-4 rounded-lg">
              <h3 className="font-semibold text-blue-900">What are impressions?</h3>
              <p className="text-blue-700 text-sm mt-1">
                Impressions are the number of times your A/B test is shown to visitors.
                Each visitor counts as one impression when they see your test.
              </p>
            </div>

            <div className="bg-green-50 p-4 rounded-lg">
              <h3 className="font-semibold text-green-900">What is A/B testing?</h3>
              <p className="text-green-700 text-sm mt-1">
                A/B testing lets you show different versions of your website to different visitors
                to see which version performs better (more clicks, sales, etc.).
              </p>
            </div>

            <div className="text-center">
              <p className="text-gray-600">Ready to create your personal project with 500,000 free impressions?</p>
            </div>
          </div>
        );

      case 3:
        return (
          <div className="space-y-6">
            <div className="text-center">
              <h2 className="text-2xl font-bold text-gray-900">Creating Your Account... ⚙️</h2>
              <p className="mt-2 text-gray-600">Setting up your personal project with 500,000 impressions</p>
            </div>

            <div className="flex items-center justify-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center text-green-600">
                <svg className="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                </svg>
                Creating personal project
              </div>
              <div className="flex items-center text-green-600">
                <svg className="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                </svg>
                Adding 500,000 impressions
              </div>
              <div className="flex items-center text-gray-400">
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-gray-400 mr-2"></div>
                Finalizing setup...
              </div>
            </div>
          </div>
        );

      case 4:
        return (
          <div className="space-y-6">
            <div className="text-center">
              <h2 className="text-2xl font-bold text-gray-900">Add Your Domain 🌐</h2>
              <p className="mt-2 text-gray-600">Add the domain that will trigger test impressions</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Domain
              </label>
              <Input
                type="text"
                value={formData.websiteUrl}
                onChange={(e) => setFormData(prev => ({ ...prev, websiteUrl: e.target.value }))}
                placeholder="example.com"
                className="w-full"
              />
              <p className="text-sm text-gray-500 mt-1">
                Enter your website domain (without protocol). This domain will be allowed to trigger test impressions.
              </p>
            </div>

            <div className="bg-blue-50 p-4 rounded-lg">
              <h3 className="font-semibold text-blue-900">ℹ️ About Domains</h3>
              <p className="text-blue-700 text-sm mt-1">
                This is the domain where your SplitHub script will be installed. Only requests from this domain will count as impressions for your tests.
              </p>
            </div>

            <div className="bg-yellow-50 p-4 rounded-lg">
              <h3 className="font-semibold text-yellow-900">💡 Pro Tip</h3>
              <p className="text-yellow-700 text-sm mt-1">
                You can skip this step and add your domain later from the dashboard if you prefer.
              </p>
            </div>
          </div>
        );

      case 5:
        return (
          <div className="space-y-6">
            <div className="text-center">
              <h2 className="text-2xl font-bold text-gray-900">Create Your First Test 🧪</h2>
              <p className="mt-2 text-gray-600">Let's set up an A/B test for your website</p>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Test Name *
                </label>
                <Input
                  type="text"
                  value={formData.testName}
                  onChange={(e) => setFormData(prev => ({ ...prev, testName: e.target.value }))}
                  placeholder="e.g., Button Color Test"
                  className="w-full"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Page URL *
                </label>
                <Input
                  type="text"
                  value={formData.testPageUrl}
                  onChange={(e) => setFormData(prev => ({ ...prev, testPageUrl: e.target.value }))}
                  placeholder="e.g., / or /landing-page"
                  className="w-full"
                />
                <p className="text-sm text-gray-500 mt-1">
                  The page path where this test will run (e.g., "/" for homepage)
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Notes (optional)
                </label>
                <textarea
                  value={formData.testDescription}
                  onChange={(e) => setFormData(prev => ({ ...prev, testDescription: e.target.value }))}
                  placeholder="e.g., Testing different button colors to improve click-through rates"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
                  rows="3"
                />
              </div>
            </div>

            <div className="bg-blue-50 p-4 rounded-lg">
              <h3 className="font-semibold text-blue-900">💡 What happens next?</h3>
              <p className="text-blue-700 text-sm mt-1">
                After creating your test, you'll be able to add different variants (versions) to compare performance.
              </p>
            </div>
          </div>
        );

      case 5.5:
        return (
          <div className="space-y-6">
            <div className="text-center">
              <h2 className="text-2xl font-bold text-gray-900">Creating Your Test... 🧪</h2>
              <p className="mt-2 text-gray-600">Setting up "{formData.testName}" for {websiteData?.domain}</p>
            </div>

            <div className="flex items-center justify-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center text-green-600">
                <svg className="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                </svg>
                Validating test configuration
              </div>
              <div className="flex items-center text-green-600">
                <svg className="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                </svg>
                Creating test database entry
              </div>
              <div className="flex items-center text-gray-400">
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-gray-400 mr-2"></div>
                Finalizing test setup...
              </div>
            </div>
          </div>
        );

      case 6:
        return (
          <div className="space-y-6">
            <div className="text-center">
              <h2 className="text-2xl font-bold text-gray-900">🎉 Congratulations!</h2>
              <p className="mt-2 text-gray-600">
                {testData ? 'Your test has been created successfully!' : 'Your account setup is complete!'}
              </p>
            </div>

            <div className="bg-green-50 p-6 rounded-lg">
              <h3 className="font-semibold text-green-900 text-center">What you accomplished:</h3>
              <div className="mt-4 space-y-2">
                <div className="flex items-center justify-center text-green-700">
                  <svg className="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                  </svg>
                  Personal project with 500,000 free impressions
                </div>
                {websiteData && (
                  <div className="flex items-center justify-center text-green-700">
                    <svg className="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                    Website {websiteData.domain} added
                  </div>
                )}
                {testData && (
                  <div className="flex items-center justify-center text-green-700">
                    <svg className="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                    Test "{testData.name}" created
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-3">
              <div className="text-center">
                <h3 className="font-semibold text-gray-900">What's next?</h3>
                <p className="text-gray-600 text-sm mt-1">Choose where you'd like to go:</p>
              </div>

              <div className="flex flex-col space-y-2">
                {testData && websiteData && (
                  <Button
                    onClick={() => {
                      navigate(`/websites/${websiteData.website_id}/test/${testData.test_id}`);
                    }}
                    className="w-full"
                  >
                    Configure Test Variants
                  </Button>
                )}

                <Button
                  variant={testData ? "outline" : "default"}
                  onClick={() => {
                    if (projectData) {
                      navigate(`/dashboard/${projectData.project_id}`);
                    }
                  }}
                  className="w-full"
                >
                  Open Dashboard
                </Button>
              </div>
            </div>
          </div>
        );


      default:
        return null;
    }
  };

  // Auto-advance some steps
  useEffect(() => {
    if (currentStep === 3) {
      // Auto-advance from loading step after project is created
      setTimeout(() => {
        setCurrentStep(4);
      }, 3000);
    }
  }, [currentStep]);

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        {/* Progress bar */}
        <div className="w-full bg-gray-200 rounded-full h-2">
          <div
            className="bg-blue-600 h-2 rounded-full transition-all duration-300"
            style={{ width: `${(currentStep / totalSteps) * 100}%` }}
          ></div>
        </div>

        <div className="bg-white p-8 rounded-lg shadow-md">
          {renderStep()}

          <div className="mt-8 flex justify-between">
            {currentStep > 1 && currentStep !== 3 && currentStep !== 5.5 && currentStep !== 6 && (
              <button
                onClick={() => setCurrentStep(prev => Math.max(prev - 1, 1))}
                className="px-4 py-2 text-gray-600 hover:text-gray-800"
              >
                Back
              </button>
            )}

            <div className="flex space-x-2 ml-auto">
              {(currentStep === 4 || currentStep === 5) && (
                <Button
                  variant="outline"
                  onClick={handleSkip}
                  disabled={isLoading}
                >
                  Skip for now
                </Button>
              )}

              {currentStep < totalSteps && currentStep !== 3 && currentStep !== 5.5 && currentStep !== 6 && (
                <Button
                  onClick={handleNext}
                  disabled={isLoading}
                  className="min-w-[100px]"
                >
                  {isLoading ? 'Loading...' :
                    currentStep === 2 ? 'Create Project' :
                      currentStep === 4 && formData.websiteUrl ? 'Add Domain' :
                        currentStep === 5 ? 'Create Test' :
                          'Next'}
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default OnboardingChain;
