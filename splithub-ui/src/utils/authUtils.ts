import authService from '../services/authService';

interface User {
  id: string;
  email: string;
  created_at?: string;
  updated_at?: string;
}

interface Session {
  access_token: string;
  user: User;
}

/**
 * Retrieves the current session (token-based)
 */
export const getSession = async (): Promise<Session | null> => {
  try {
    const user = authService.getCurrentUser();
    const token = localStorage.getItem('auth_token');

    if (user && token) {
      return {
        access_token: token,
        user
      };
    }

    return null;
  } catch (error) {
    console.error('Error getting session:', error);
    return null;
  }
};

/**
 * Retrieves the current user
 */
export const getCurrentUser = async (): Promise<User | null> => {
  try {
    const user = authService.getCurrentUser();
    return user;
  } catch (error) {
    console.error('Error getting current user:', error);
    return null;
  }
};

/**
 * Sign in with email and password
 */
export const signInWithEmail = async (
  email: string,
  password: string
): Promise<{ user: User | null; error: Error | null }> => {
  try {
    const { user, error } = await authService.signIn(email, password);

    if (error) {
      return { user: null, error: new Error(error) };
    }

    return { user, error: null };
  } catch (error) {
    console.error('Error signing in:', error);
    return { user: null, error: error as Error };
  }
};

/**
 * Sign up with email and password
 */
export const signUpWithEmail = async (
  email: string,
  password: string
): Promise<{ user: User | null; error: Error | null }> => {
  try {
    const { user, error } = await authService.register(email, password);

    if (error) {
      return { user: null, error: new Error(error) };
    }

    return { user, error: null };
  } catch (error) {
    console.error('Error signing up:', error);
    return { user: null, error: error as Error };
  }
};

/**
 * Sign out the current user
 */
export const signOut = async (): Promise<{ error: Error | null }> => {
  try {
    await authService.signOut();
    return { error: null };
  } catch (error) {
    console.error('Error signing out:', error);
    return { error: error as Error };
  }
};

/**
 * Reset password
 */
export const resetPassword = async (email: string): Promise<{ error: Error | null }> => {
  try {
    const { error } = await authService.resetPassword(email);

    if (error) {
      return { error: new Error(error) };
    }

    return { error: null };
  } catch (error) {
    console.error('Error resetting password:', error);
    return { error: error as Error };
  }
};

/**
 * Update user password
 */
export const updatePassword = async (password: string): Promise<{ error: Error | null }> => {
  try {
    const { error } = await authService.updatePassword(password);

    if (error) {
      return { error: new Error(error) };
    }

    return { error: null };
  } catch (error) {
    console.error('Error updating password:', error);
    return { error: error as Error };
  }
};