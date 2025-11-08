import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import AdminLayout from '../layout/AdminLayout';
import Loading from './ui/Loading';

// Helper functions for conditional logging
const devLog = (...args) => {
    if (import.meta.env.DEV) {
        console.log(...args);
    }
};

const ProtectedRoute = ({ layout: Builder }) => {
    const { user, isAuthInitializing } = useAuth();

    devLog('🛡️ ProtectedRoute: Rendering, user:', user ? { id: user.id, email: user.email } : 'null');
    devLog('🛡️ ProtectedRoute: isAuthInitializing:', isAuthInitializing);
    devLog('🛡️ ProtectedRoute: Current location:', window.location.pathname);
    devLog('🛡️ ProtectedRoute: Will redirect?', !isAuthInitializing && !user);

    if (isAuthInitializing) {
        devLog('⏳ ProtectedRoute: Still initializing, showing loading');
        return (
            <Loading />
        );
    }

    if (!user) {
        devLog('🚪 ProtectedRoute: No user, redirecting to login');
        return <Navigate to="/login" replace />;
    }

    devLog('✅ ProtectedRoute: User authenticated, rendering content');
    if (Builder) {
        return <Outlet />;
    }

    return <AdminLayout><Outlet /></AdminLayout>;
};

export default ProtectedRoute;
