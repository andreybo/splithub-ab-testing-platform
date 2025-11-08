import React, { createContext, useContext, useState, useEffect } from 'react';
import toast from "react-hot-toast";
import authService from '../services/authService';

export const AuthContext = createContext();

export const useAuth = () => useContext(AuthContext);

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

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [isAuthInitializing, setIsAuthInitializing] = useState(true);

    useEffect(() => {
        setIsAuthInitializing(true);

        // Listen to auth state changes
        const unsubscribe = authService.onAuthStateChange((user) => {
            setUser(user);
            setIsAuthInitializing(false);
        });

        // Ensure initialization is complete
        authService.initialize().then(() => {
            devLog('✅ AuthContext: AuthService initialization complete');
        }).catch((error) => {
            devLog('❌ AuthContext: AuthService initialization error:', error);
            setIsAuthInitializing(false);
        });

        // Cleanup the subscription when the component unmounts
        return unsubscribe;
    }, []);

    const signOutUser = async () => {
        try {
            await authService.signOut();
            toast.success('You have been signed out');
        } catch (error) {
            toast.error('Error signing out');
            devError('Error signing out:', error);
        }
    };

    const signInUser = async (email, password) => {
        try {
            devLog('AuthContext: Starting signIn');
            const { user, error } = await authService.signIn(email, password);
            devLog('AuthContext: signIn response - user:', user, 'error:', error);

            if (error) {
                toast.error(error);
                return { user: null, error };
            }

            devLog('AuthContext: Login successful, showing success toast');
            toast.success('Welcome back!');
            return { user, error: null };
        } catch (error) {
            devError('AuthContext: Login error in catch:', error);
            toast.error('Login failed');
            return { user: null, error: error.message };
        }
    };

    const signUpUser = async (email, password) => {
        try {
            const { user, error } = await authService.register(email, password);
            if (error) {
                // Don't show toast here - let components handle the error message
                return { user: null, error };
            }
            toast.success('Account created successfully!');
            return { user, error: null };
        } catch (error) {
            devError('Registration error:', error);
            return { user: null, error: error.message };
        }
    };

    const signInWithGoogle = async () => {
        try {
            await authService.signInWithGoogle();
            // Note: This will redirect to Google, so no return value needed
        } catch (error) {
            toast.error('Google login failed');
            devError('Google login error:', error);
            return { user: null, error: error.message };
        }
    };

    return (
        <AuthContext.Provider value={{
            user,
            isAuthInitializing,
            signOutUser,
            signInUser,
            signUpUser,
            signInWithGoogle,
            authService
        }}>
            {children}
        </AuthContext.Provider>
    );
};
