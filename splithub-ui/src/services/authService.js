// src/services/authService.js
import api from '../../axiosConfig';

class AuthService {
  constructor() {
    this.user = null;
    this.token = localStorage.getItem('auth_token');
    this.listeners = [];
  }

  /**
   * Add auth state change listener
   */
  onAuthStateChange(callback) {
    this.listeners.push(callback);
    // Call immediately with current state
    callback(this.user);

    // Return unsubscribe function
    return () => {
      this.listeners = this.listeners.filter(listener => listener !== callback);
    };
  }

  /**
   * Notify all listeners of auth state change
   */
  notifyListeners() {
    this.listeners.forEach(callback => callback(this.user));
  }

  /**
   * Set authentication token
   */
  setToken(token) {
    this.token = token;
    if (token) {
      localStorage.setItem('auth_token', token);
      // Set Authorization header for future requests
      api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    } else {
      localStorage.removeItem('auth_token');
      delete api.defaults.headers.common['Authorization'];
    }
  }


  /**
   * Get current user
   */
  getCurrentUser() {
    return this.user;
  }

  /**
   * Check if user is authenticated
   */
  isAuthenticated() {
    return !!this.user;
  }

  /**
   * Initialize auth service - check if user is already logged in
   */
  async initialize() {

    if (this.token) {
      try {
        // Set token in axios headers
        api.defaults.headers.common['Authorization'] = `Bearer ${this.token}`;

        // Try to get user profile to verify token is still valid
        const result = await this.getProfile(true);

        // Check if profile fetch was successful
        if (result.error || !result.user) {
          this.setToken(null);
          this.user = null;
        } else {
          // User is already set in getProfile method
        }
      } catch (error) {
        this.setToken(null);
        this.user = null;
      }
    } else {
    }

    this.notifyListeners();
    this.debug(); // Show debug info after initialization
  }

  /**
   * Register a new user
   */
  async register(email, password) {
    try {
      const response = await api.post('/api/auth/register', {
        email,
        password
      });

      const { user, token } = response.data;

      this.user = user;
      this.setToken(token);
      this.notifyListeners();

      return { user, error: null };
    } catch (error) {
      console.error('Registration error:', error);
      return {
        user: null,
        error: error.response?.data?.message || 'Registration failed'
      };
    }
  }

  /**
   * Sign in with email and password
   */
  async signIn(email, password) {
    try {
      const response = await api.post('/api/auth/login', {
        email,
        password
      });


      const { user, token } = response.data;

      this.user = user;
      this.setToken(token);
      this.notifyListeners();

      return { user, error: null };
    } catch (error) {
      return {
        user: null,
        error: error.response?.data?.message || 'Login failed'
      };
    }
  }

  /**
   * Sign out
   */
  async signOut() {
    try {
      await api.post('/api/auth/logout');
    } catch (error) {
      console.error('Logout error:', error);
      // Continue with logout even if API call fails
    }

    this.user = null;
    this.setToken(null);
    this.notifyListeners();
  }

  /**
   * Get user profile
   */
  async getProfile(skipNotify = false) {
    try {
      const response = await api.get('/api/auth/profile');

      // Handle both response formats: direct user and wrapped in data
      this.user = response.data.data?.user || response.data.user;

      if (!skipNotify) {
        this.notifyListeners();
      }
      return { user: this.user, error: null };
    } catch (error) {

      // If token is invalid, clear auth state
      if (error.response?.status === 401) {
        this.user = null;
        this.setToken(null);
        if (!skipNotify) {
          this.notifyListeners();
        }
      }

      return {
        user: null,
        error: error.response?.data?.message || 'Failed to get profile'
      };
    }
  }

  /**
   * Update user password
   */
  async updatePassword(newPassword) {
    try {
      const response = await api.put('/api/auth/password', {
        password: newPassword
      });

      return { error: null };
    } catch (error) {
      console.error('Update password error:', error);
      return {
        error: error.response?.data?.message || 'Failed to update password'
      };
    }
  }

  /**
   * Request password reset
   */
  async resetPassword(email) {
    try {
      const response = await api.post('/api/auth/reset-password', {
        email
      });

      return { error: null };
    } catch (error) {
      console.error('Reset password error:', error);
      return {
        error: error.response?.data?.message || 'Failed to send reset email'
      };
    }
  }

  /**
   * Initiate Google OAuth login
   */
  async signInWithGoogle() {
    try {
      // For Google OAuth, we need to redirect directly to the backend
      // Use environment variable for base URL, fallback to production URL
      const backendUrl = import.meta.env.VITE_baseURL || 'https://go.splithub.io';

      window.location.href = `${backendUrl}/api/auth/google`;
    } catch (error) {
      console.error('Google login error:', error);
      return {
        user: null,
        error: error.message || 'Google login failed'
      };
    }
  }

  /**
   * Handle OAuth callback with token
   */
  async handleOAuthCallback(token) {
    try {
      this.setToken(token);

      // Get user profile to populate user data
      const { user, error } = await this.getProfile();


      if (error) {
        this.setToken(null);
        return { user: null, error };
      }

      return { user, error: null };
    } catch (error) {
      this.setToken(null);
      return {
        user: null,
        error: error.message || 'OAuth callback failed'
      };
    }
  }
}

// Create and export a singleton instance
const authService = new AuthService();

// For debugging - expose to window in development
if (import.meta.env.DEV) {
  window.authDebug = () => authService.debug();
  window.authService = authService;
  console.log('🔧 Debug: authDebug() and authService available on window object');
}

export default authService;