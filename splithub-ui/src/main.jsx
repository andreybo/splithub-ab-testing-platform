import React from 'react';
import ReactDOM from 'react-dom/client';
import {
  BrowserRouter as Router,
  Routes,
  Route,
} from 'react-router-dom';
import './index.css';
import Projects from './views/Projects';
import AllProjects from './views/AllProjects';
import Profile from './views/Profile';
import Login from './views/Login';
import Registration from './views/Registration';
import OAuthCallback from './components/auth/OAuthCallback';
import WebsiteDetail from './views/WebsiteDetails';
import TestDetails from './views/TestDetails';
import TestBuilder from './views/TestBuilder';
import Reports from './views/Reports';
import SuccessPage from './views/SuccessPage';
import CancelPage from './views/CancelPage';
import BuyImpressions from './views/BuyImpressions';
import ProtectedRoute from './components/ProtectedRoute';
import RedirectToDashboard from './components/RedirectToDashboard';
import OnboardingWrapper from './components/onboarding/OnboardingWrapper';
import { AuthProvider } from './contexts/AuthContext';
import { DataProvider } from './contexts/DataContext';
import { DrawerProvider } from './contexts/DrawerContext';
import { WebsiteProvider } from './contexts/WebsiteContext';
import { TestProvider } from './contexts/TestContext';
import { CurrentProjectProvider } from './contexts/CurrentProjectContext';
import { Toaster } from 'react-hot-toast';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 5 * 60 * 1000, // 5 minutes
      cacheTime: 10 * 60 * 1000, // 10 minutes
      refetchOnWindowFocus: false,
      refetchOnMount: false,
    },
  },
});

const App = () => {
  return (
    <AuthProvider>
      <QueryClientProvider client={queryClient}>
        <WebsiteProvider>
          <TestProvider>
            <DataProvider>
              <DrawerProvider>
                <Router>
                  <CurrentProjectProvider>
                    <Toaster />
                    <OnboardingWrapper>
                      <Routes>
                        <Route path="/" element={<ProtectedRoute />}>
                          <Route index element={<RedirectToDashboard />} />
                          <Route path="dashboard" element={<RedirectToDashboard />} />
                          <Route path="dashboard/:project_id" element={<AllProjects />} />
                          <Route path="projects" element={<Projects />} />
                          <Route path="profile" element={<Profile />} />
                          <Route path="reports" element={<Reports />} />
                          <Route path="buy-impressions" element={<BuyImpressions />} />
                          <Route path="success" element={<SuccessPage />} />
                          <Route path="cancel" element={<CancelPage />} />
                          <Route path="websites/:website_id" element={<WebsiteDetail />} />
                          <Route path="websites/:website_id/test/:test_id" element={<TestDetails />} />
                          <Route path="websites/:website_id/test/:test_id/builder/:uuid" element={<ProtectedRoute layout={React.Fragment} />}>
                            <Route index element={<TestBuilder />} />
                          </Route>
                        </Route>
                        <Route path="/login" element={<Login />} />
                        <Route path="/registration" element={<Registration />} />
                        <Route path="/auth/callback" element={<OAuthCallback />} />
                      </Routes>
                    </OnboardingWrapper>
                  </CurrentProjectProvider>
                </Router>
              </DrawerProvider>
            </DataProvider>
          </TestProvider>
        </WebsiteProvider>
        <ReactQueryDevtools initialIsOpen={false} />
      </QueryClientProvider>
    </AuthProvider>
  );
};

ReactDOM.createRoot(document.getElementById('root')).render(<App />);
