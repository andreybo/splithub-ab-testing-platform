// routes/auth.ts
import { Env } from '../src/types';
import { AuthService } from '../src/services/authService';
import { errorResponse, successResponse } from '../src/utils/responseUtils';
import { StatusCodes, ErrorCodes } from '../src/constants/statusCodes';

interface LoginRequest {
  email: string;
  password: string;
}

interface RegisterRequest {
  email: string;
  password: string;
}

interface GoogleUserInfo {
  id: string;
  email: string;
  name: string;
  picture?: string;
}

/**
 * Handle user registration
 */
export async function handleRegister(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'POST') {
    return errorResponse(
      StatusCodes.METHOD_NOT_ALLOWED,
      ErrorCodes.METHOD_NOT_ALLOWED,
      'Method not allowed'
    );
  }

  try {
    const { email, password }: RegisterRequest = await request.json();

    if (!email || !password) {
      return errorResponse(
        StatusCodes.BAD_REQUEST,
        ErrorCodes.VALIDATION_ERROR,
        'Email and password are required'
      );
    }

    // Basic email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return errorResponse(
        StatusCodes.BAD_REQUEST,
        ErrorCodes.VALIDATION_ERROR,
        'Invalid email format'
      );
    }

    // Password validation
    if (password.length < 8) {
      return errorResponse(
        StatusCodes.BAD_REQUEST,
        ErrorCodes.VALIDATION_ERROR,
        'Password must be at least 8 characters long'
      );
    }

    const authService = new AuthService(env);
    const { user, token } = await authService.register(email, password);

    // Set auth cookie
    const cookie = authService.getAuthCookie(token);

    return new Response(JSON.stringify({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        created_at: user.created_at
      },
      token
    }), {
      status: StatusCodes.CREATED,
      headers: {
        'Content-Type': 'application/json',
        'Set-Cookie': cookie
      }
    });

  } catch (error: any) {
    console.error('Registration error:', error);

    if (error.message === 'User already exists') {
      return errorResponse(
        StatusCodes.CONFLICT,
        ErrorCodes.RESOURCE_CONFLICT,
        'User with this email already exists'
      );
    }

    return errorResponse(
      StatusCodes.INTERNAL_SERVER_ERROR,
      ErrorCodes.INTERNAL_ERROR,
      'Registration failed'
    );
  }
}

/**
 * Handle user login
 */
export async function handleLogin(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'POST') {
    return errorResponse(
      StatusCodes.METHOD_NOT_ALLOWED,
      ErrorCodes.METHOD_NOT_ALLOWED,
      'Method not allowed'
    );
  }

  try {
    const { email, password }: LoginRequest = await request.json();

    if (!email || !password) {
      return errorResponse(
        StatusCodes.BAD_REQUEST,
        ErrorCodes.VALIDATION_ERROR,
        'Email and password are required'
      );
    }

    const authService = new AuthService(env);
    const { user, token } = await authService.login(email, password);

    // Set auth cookie
    const cookie = authService.getAuthCookie(token);

    return new Response(JSON.stringify({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        created_at: user.created_at
      },
      token
    }), {
      status: StatusCodes.OK,
      headers: {
        'Content-Type': 'application/json',
        'Set-Cookie': cookie
      }
    });

  } catch (error: any) {
    console.error('Login error:', error);

    if (error.message === 'Invalid email or password') {
      return errorResponse(
        StatusCodes.UNAUTHORIZED,
        ErrorCodes.AUTHENTICATION_ERROR,
        'Invalid email or password'
      );
    }

    return errorResponse(
      StatusCodes.INTERNAL_SERVER_ERROR,
      ErrorCodes.INTERNAL_ERROR,
      'Login failed'
    );
  }
}

/**
 * Handle user logout
 */
export async function handleLogout(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'POST') {
    return errorResponse(
      StatusCodes.METHOD_NOT_ALLOWED,
      ErrorCodes.METHOD_NOT_ALLOWED,
      'Method not allowed'
    );
  }

  try {
    const authService = new AuthService(env);
    const token = authService.extractToken(request);

    if (token) {
      await authService.logout(token);
    }

    // Clear auth cookie
    const cookie = authService.clearAuthCookie();

    return new Response(JSON.stringify({
      success: true,
      message: 'Logged out successfully'
    }), {
      status: StatusCodes.OK,
      headers: {
        'Content-Type': 'application/json',
        'Set-Cookie': cookie
      }
    });

  } catch (error: any) {
    console.error('Logout error:', error);

    return errorResponse(
      StatusCodes.INTERNAL_SERVER_ERROR,
      ErrorCodes.INTERNAL_ERROR,
      'Logout failed'
    );
  }
}

/**
 * Handle user profile (get current user)
 */
export async function handleProfile(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'GET') {
    return errorResponse(
      StatusCodes.METHOD_NOT_ALLOWED,
      ErrorCodes.METHOD_NOT_ALLOWED,
      'Method not allowed'
    );
  }

  try {
    const authService = new AuthService(env);
    const token = authService.extractToken(request);

    console.log('[Profile] Extracting token from request...');
    console.log('[Profile] Token found:', token ? 'YES' : 'NO');
    console.log('[Profile] Cookie header:', request.headers.get('Cookie'));
    console.log('[Profile] Authorization header:', request.headers.get('Authorization'));

    if (!token) {
      console.log('[Profile] No token found in request');
      return errorResponse(
        StatusCodes.UNAUTHORIZED,
        ErrorCodes.AUTHENTICATION_ERROR,
        'Authentication required'
      );
    }

    console.log('[Profile] Verifying token...');
    const user = await authService.verifyAuth(token);

    if (!user) {
      console.log('[Profile] Token verification failed');
      return errorResponse(
        StatusCodes.UNAUTHORIZED,
        ErrorCodes.AUTHENTICATION_ERROR,
        'Invalid or expired token'
      );
    }

    console.log('[Profile] User authenticated successfully:', user.email);
    return successResponse({
      user: {
        id: user.id,
        email: user.email,
        created_at: user.created_at
      }
    });

  } catch (error: any) {
    console.error('Profile error:', error);

    return errorResponse(
      StatusCodes.INTERNAL_SERVER_ERROR,
      ErrorCodes.INTERNAL_ERROR,
      'Failed to get user profile'
    );
  }
}

/**
 * Authentication middleware
 */
export async function requireAuth(request: Request, env: Env): Promise<{ user: any; response?: Response }> {
  const authService = new AuthService(env);
  const token = authService.extractToken(request);

  if (!token) {
    return {
      user: null,
      response: errorResponse(
        StatusCodes.UNAUTHORIZED,
        ErrorCodes.AUTHENTICATION_ERROR,
        'Authentication required'
      )
    };
  }

  const user = await authService.verifyAuth(token);

  if (!user) {
    return {
      user: null,
      response: errorResponse(
        StatusCodes.UNAUTHORIZED,
        ErrorCodes.AUTHENTICATION_ERROR,
        'Invalid or expired token'
      )
    };
  }

  return { user };
}

/**
 * Debug endpoint to check environment variables
 */
export async function handleGoogleAuthDebug(request: Request, env: Env): Promise<Response> {
  return new Response(JSON.stringify({
    success: true,
    debug: {
      GOOGLE_CLIENT_ID: env.GOOGLE_CLIENT_ID ? 'SET' : 'NOT SET',
      GOOGLE_CLIENT_SECRET: env.GOOGLE_CLIENT_SECRET ? 'SET' : 'NOT SET',
      GOOGLE_REDIRECT_URI: env.GOOGLE_REDIRECT_URI ? 'SET' : 'NOT SET',
      FRONTEND_URL: env.FRONTEND_URL ? 'SET' : 'NOT SET',
      actual_values: {
        GOOGLE_CLIENT_ID: env.GOOGLE_CLIENT_ID || 'undefined',
        GOOGLE_REDIRECT_URI: env.GOOGLE_REDIRECT_URI || 'undefined'
      }
    }
  }), {
    status: 200,
    headers: {
      'Content-Type': 'application/json'
    }
  });
}

/**
 * Handle Google OAuth login initiation
 */
export async function handleGoogleAuth(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'GET') {
    return errorResponse(
      StatusCodes.METHOD_NOT_ALLOWED,
      ErrorCodes.METHOD_NOT_ALLOWED,
      'Method not allowed'
    );
  }

  try {
    console.log('[Google Auth] Environment variables check:');
    console.log('[Google Auth] GOOGLE_CLIENT_ID:', env.GOOGLE_CLIENT_ID ? 'SET' : 'NOT SET');
    console.log('[Google Auth] GOOGLE_REDIRECT_URI:', env.GOOGLE_REDIRECT_URI ? 'SET' : 'NOT SET');

    if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_REDIRECT_URI) {
      console.log('[Google Auth] Missing environment variables');
      return errorResponse(
        StatusCodes.INTERNAL_SERVER_ERROR,
        ErrorCodes.INTERNAL_ERROR,
        'Google OAuth not configured'
      );
    }

    const state = crypto.randomUUID();
    const authURL = new URL('https://accounts.google.com/o/oauth2/v2/auth');

    authURL.searchParams.set('client_id', env.GOOGLE_CLIENT_ID);
    authURL.searchParams.set('redirect_uri', env.GOOGLE_REDIRECT_URI);
    authURL.searchParams.set('response_type', 'code');
    authURL.searchParams.set('scope', 'openid email profile');
    authURL.searchParams.set('state', state);

    // Store state in KV for verification (expires in 10 minutes)
    await env.AUTH_KV.put(`oauth_state:${state}`, 'valid', { expirationTtl: 600 });

    return Response.redirect(authURL.toString(), 302);
  } catch (error: any) {
    console.error('Google auth initiation error:', error);
    return errorResponse(
      StatusCodes.INTERNAL_SERVER_ERROR,
      ErrorCodes.INTERNAL_ERROR,
      'Failed to initiate Google authentication'
    );
  }
}

/**
 * Handle Google OAuth callback
 */
export async function handleGoogleCallback(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'GET') {
    return errorResponse(
      StatusCodes.METHOD_NOT_ALLOWED,
      ErrorCodes.METHOD_NOT_ALLOWED,
      'Method not allowed'
    );
  }

  try {
    const url = new URL(request.url);
    const code = url.searchParams.get('code');
    const state = url.searchParams.get('state');
    const error = url.searchParams.get('error');

    if (error) {
      return errorResponse(
        StatusCodes.BAD_REQUEST,
        ErrorCodes.AUTHENTICATION_ERROR,
        `Google OAuth error: ${error}`
      );
    }

    if (!code || !state) {
      return errorResponse(
        StatusCodes.BAD_REQUEST,
        ErrorCodes.VALIDATION_ERROR,
        'Missing authorization code or state'
      );
    }

    // Verify state
    const storedState = await env.AUTH_KV.get(`oauth_state:${state}`);
    if (!storedState) {
      return errorResponse(
        StatusCodes.BAD_REQUEST,
        ErrorCodes.AUTHENTICATION_ERROR,
        'Invalid or expired state parameter'
      );
    }

    // Clean up state
    await env.AUTH_KV.delete(`oauth_state:${state}`);

    console.log('[Google Callback] Environment variables check:');
    console.log('[Google Callback] GOOGLE_CLIENT_ID:', env.GOOGLE_CLIENT_ID ? 'SET' : 'NOT SET');
    console.log('[Google Callback] GOOGLE_CLIENT_SECRET:', env.GOOGLE_CLIENT_SECRET ? 'SET' : 'NOT SET');
    console.log('[Google Callback] GOOGLE_REDIRECT_URI:', env.GOOGLE_REDIRECT_URI ? 'SET' : 'NOT SET');

    if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET || !env.GOOGLE_REDIRECT_URI) {
      console.log('[Google Callback] Missing environment variables');
      return errorResponse(
        StatusCodes.INTERNAL_SERVER_ERROR,
        ErrorCodes.INTERNAL_ERROR,
        'Google OAuth not configured'
      );
    }

    // Exchange code for access token
    const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        code,
        grant_type: 'authorization_code',
        redirect_uri: env.GOOGLE_REDIRECT_URI,
      }),
    });

    const tokenData: any = await tokenResponse.json();

    if (!tokenResponse.ok) {
      console.error('Google token exchange error:', tokenData);
      return errorResponse(
        StatusCodes.BAD_REQUEST,
        ErrorCodes.AUTHENTICATION_ERROR,
        'Failed to exchange authorization code'
      );
    }

    // Get user info from Google
    const userResponse = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
      },
    });

    const googleUser: GoogleUserInfo = await userResponse.json();

    if (!userResponse.ok) {
      console.error('Google user info error:', googleUser);
      return errorResponse(
        StatusCodes.BAD_REQUEST,
        ErrorCodes.AUTHENTICATION_ERROR,
        'Failed to get user information from Google'
      );
    }

    // Create or login user
    const authService = new AuthService(env);
    const { user, token } = await authService.googleAuth(googleUser);

    console.log('[Google Callback] User authenticated:', user.email);
    console.log('[Google Callback] Token generated:', token ? 'YES' : 'NO');

    // Set auth cookie
    const cookie = authService.getAuthCookie(token);

    console.log('[Google Callback] Setting cookie:', cookie);

    // Return HTML page that redirects to frontend callback with token
    const html = `
    <!DOCTYPE html>
    <html>
    <head>
        <title>Authentication Success</title>
    </head>
    <body>
        <script>
            // Redirect to frontend callback with token in URL
            window.location.replace('${env.FRONTEND_URL}/auth/callback?token=${token}');
        </script>
        <p>Authentication successful. Redirecting...</p>
    </body>
    </html>
    `;

    return new Response(html, {
      status: 200,
      headers: {
        'Content-Type': 'text/html',
        'Set-Cookie': cookie
      }
    });

  } catch (error: any) {
    console.error('Google callback error:', error);
    return errorResponse(
      StatusCodes.INTERNAL_SERVER_ERROR,
      ErrorCodes.INTERNAL_ERROR,
      'Google authentication failed'
    );
  }
}