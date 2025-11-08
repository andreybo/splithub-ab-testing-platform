// src/services/authService.ts
import { Env } from '../types';
import { DatabaseService, generateUUID, formatDateForD1 } from './databaseService';

interface User {
  id: string;
  email: string;
  password_hash: string;
  display_name?: string;
  created_at: string;
  updated_at: string;
  is_deleted: number;
  onboarding_completed?: boolean;
}

interface AuthSession {
  session_id: string;
  user_id: string;
  expires_at: string;
  created_at: string;
}

interface JWTPayload {
  sub: string; // user_id
  email: string;
  exp: number;
  iat: number;
}

export class AuthService extends DatabaseService {
  private kv: KVNamespace;
  private jwtSecret: string;
  private cookieName: string;
  private cookieDomain: string;

  constructor(env: Env) {
    super(env);
    this.kv = env.AUTH_KV;
    this.jwtSecret = env.JWT_SECRET;
    this.cookieName = env.AUTH_COOKIE_NAME || 'auth-token';
    this.cookieDomain = env.AUTH_COOKIE_DOMAIN || 'localhost';
  }

  /**
   * Hash password using Web Crypto API
   */
  private async hashPassword(password: string): Promise<string> {
    const encoder = new TextEncoder();
    const data = encoder.encode(password);
    const hash = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hash))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
  }

  /**
   * Verify password against hash
   */
  private async verifyPassword(password: string, hash: string): Promise<boolean> {
    const passwordHash = await this.hashPassword(password);
    return passwordHash === hash;
  }

  /**
   * Generate JWT token
   */
  private async generateJWT(payload: JWTPayload): Promise<string> {
    const header = {
      alg: 'HS256',
      typ: 'JWT'
    };

    const headerB64 = btoa(JSON.stringify(header));
    const payloadB64 = btoa(JSON.stringify(payload));

    const signatureInput = `${headerB64}.${payloadB64}`;
    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey(
      'raw',
      encoder.encode(this.jwtSecret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign']
    );

    const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(signatureInput));
    const signatureB64 = btoa(String.fromCharCode(...new Uint8Array(signature)));

    return `${signatureInput}.${signatureB64}`;
  }

  /**
   * Verify and decode JWT token
   */
  private async verifyJWT(token: string): Promise<JWTPayload | null> {
    try {
      // Fix URL-decoded spaces back to plus signs for base64 decoding
      const fixedToken = token.replace(/ /g, '+');
      const [headerB64, payloadB64, signatureB64] = fixedToken.split('.');

      if (!headerB64 || !payloadB64 || !signatureB64) {
        return null;
      }

      // Verify signature
      const signatureInput = `${headerB64}.${payloadB64}`;
      const encoder = new TextEncoder();
      const key = await crypto.subtle.importKey(
        'raw',
        encoder.encode(this.jwtSecret),
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['verify']
      );

      const signature = Uint8Array.from(atob(signatureB64), c => c.charCodeAt(0));
      const isValid = await crypto.subtle.verify('HMAC', key, signature, encoder.encode(signatureInput));

      if (!isValid) {
        return null;
      }

      // Decode payload
      const payload: JWTPayload = JSON.parse(atob(payloadB64));

      // Check expiration
      if (payload.exp < Date.now() / 1000) {
        return null;
      }

      return payload;
    } catch (error) {
      console.error('JWT verification error:', error);
      return null;
    }
  }

  /**
   * Register a new user
   */
  async register(email: string, password: string): Promise<{ user: User; token: string }> {
    // Check if user already exists
    const existingUser = await this.queryFirst<User>(
      'SELECT * FROM users WHERE email = ? AND (is_deleted = 0 OR is_deleted IS NULL)',
      [email]
    );

    if (existingUser) {
      // If it's a Google OAuth user (no password), allow adding password
      if (!existingUser.password_hash || existingUser.password_hash === '') {
        // Add password to existing Google account
        const passwordHash = await this.hashPassword(password);
        const now = formatDateForD1();

        await this.write(
          'UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?',
          [passwordHash, now, existingUser.id]
        );

        const updatedUser: User = {
          ...existingUser,
          password_hash: passwordHash,
          updated_at: now
        };

        const token = await this.createSession(updatedUser);
        return { user: updatedUser, token };
      } else {
        throw new Error('User already exists');
      }
    }

    // Create new user
    const userId = generateUUID();
    const passwordHash = await this.hashPassword(password);
    const now = formatDateForD1();

    await this.write(
      'INSERT INTO users (id, email, password_hash, created_at, onboarding_completed) VALUES (?, ?, ?, ?, ?)',
      [userId, email, passwordHash, now, 0]
    );

    const user: User = {
      id: userId,
      email,
      password_hash: passwordHash,
      created_at: now,
      updated_at: now,
      is_deleted: 0,
      onboarding_completed: false
    };

    // Create session
    const token = await this.createSession(user);

    return { user, token };
  }

  /**
   * Login user
   */
  async login(email: string, password: string): Promise<{ user: User; token: string }> {
    const user = await this.queryFirst<User>(
      'SELECT * FROM users WHERE email = ? AND (is_deleted = 0 OR is_deleted IS NULL)',
      [email]
    );

    if (!user) {
      throw new Error('Invalid email or password');
    }

    // If user has no password hash, they can only use Google login
    if (!user.password_hash || user.password_hash === '') {
      throw new Error('This account uses Google login. Please use "Login with Google" instead.');
    }

    if (!(await this.verifyPassword(password, user.password_hash))) {
      throw new Error('Invalid email or password');
    }

    const token = await this.createSession(user);

    return { user, token };
  }

  /**
   * Create authentication session
   */
  private async createSession(user: User): Promise<string> {
    const sessionId = generateUUID();
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days
    const now = formatDateForD1();

    // Store session in KV
    const sessionData = {
      user_id: user.id,
      email: user.email,
      expires_at: expiresAt.toISOString()
    };

    await this.kv.put(`session:${sessionId}`, JSON.stringify(sessionData), {
      expirationTtl: 7 * 24 * 60 * 60 // 7 days in seconds
    });

    // Also store in D1 for backup/reference
    await this.write(
      'INSERT INTO auth_sessions (session_id, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)',
      [sessionId, user.id, expiresAt.toISOString(), now]
    );

    // Generate JWT
    const jwtPayload: JWTPayload = {
      sub: user.id,
      email: user.email,
      exp: Math.floor(expiresAt.getTime() / 1000),
      iat: Math.floor(Date.now() / 1000)
    };

    return await this.generateJWT(jwtPayload);
  }

  /**
   * Verify authentication token
   */
  async verifyAuth(token: string): Promise<User | null> {
    console.log('[AuthService] verifyAuth: Starting token verification');
    console.log('[AuthService] verifyAuth: Token length:', token?.length || 0);

    const payload = await this.verifyJWT(token);
    if (!payload) {
      console.log('[AuthService] verifyAuth: JWT verification failed');
      return null;
    }

    console.log('[AuthService] verifyAuth: JWT payload:', { sub: payload.sub, email: payload.email, exp: payload.exp });

    // Get user from database
    const user = await this.queryFirst<User>(
      'SELECT * FROM users WHERE id = ? AND (is_deleted = 0 OR is_deleted IS NULL)',
      [payload.sub]
    );

    console.log('[AuthService] verifyAuth: Database query result:', user ? 'USER_FOUND' : 'USER_NOT_FOUND');
    if (user) {
      console.log('[AuthService] verifyAuth: User email:', user.email, 'is_deleted:', user.is_deleted);
    }

    return user;
  }

  /**
   * Logout user (invalidate session)
   */
  async logout(token: string): Promise<void> {
    const payload = await this.verifyJWT(token);
    if (!payload) {
      return;
    }

    // Remove from KV (we don't have direct session ID, so we'll rely on JWT expiry)
    // In a real implementation, you might want to maintain a blacklist

    // Clean up expired sessions from D1
    await this.write(
      'DELETE FROM auth_sessions WHERE expires_at < ?',
      [formatDateForD1()]
    );
  }

  /**
   * Get authentication cookie
   */
  getAuthCookie(token: string): string {
    const expires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    // In development, don't set domain to allow cross-port cookies
    if (this.cookieDomain === 'localhost') {
      return `${this.cookieName}=${token}; HttpOnly; SameSite=Lax; Path=/; Expires=${expires.toUTCString()}`;
    }

    return `${this.cookieName}=${token}; HttpOnly; Secure; SameSite=Strict; Path=/; Domain=${this.cookieDomain}; Expires=${expires.toUTCString()}`;
  }

  /**
   * Clear authentication cookie
   */
  clearAuthCookie(): string {
    // In development, don't set domain to allow cross-port cookies
    if (this.cookieDomain === 'localhost') {
      return `${this.cookieName}=; HttpOnly; SameSite=Lax; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT`;
    }

    return `${this.cookieName}=; HttpOnly; Secure; SameSite=Strict; Path=/; Domain=${this.cookieDomain}; Expires=Thu, 01 Jan 1970 00:00:00 GMT`;
  }

  /**
   * Extract token from request
   */
  extractToken(request: Request): string | null {
    console.log('[AuthService] Extracting token...');

    // Try Authorization header first
    const authHeader = request.headers.get('Authorization');
    console.log('[AuthService] Authorization header:', authHeader);

    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7);
      console.log('[AuthService] Found token in Authorization header');
      return token;
    }

    // Try cookie
    const cookieHeader = request.headers.get('Cookie');
    console.log('[AuthService] Cookie header:', cookieHeader);

    if (cookieHeader) {
      const cookies = Object.fromEntries(
        cookieHeader.split(';').map(cookie => {
          const parts = cookie.trim().split('=');
          return [parts[0], parts.slice(1).join('=')]; // Handle cookies with = in value
        })
      );

      console.log('[AuthService] Parsed cookies:', cookies);
      console.log('[AuthService] Looking for cookie:', this.cookieName);

      const token = cookies[this.cookieName] || null;
      if (token) {
        console.log('[AuthService] Found token in cookie');
        return token;
      } else {
        console.log('[AuthService] No token found in cookie');
      }
    }

    console.log('[AuthService] No token found');
    return null;
  }

  /**
   * Handle Google OAuth authentication
   */
  async googleAuth(googleUser: any): Promise<{ user: User; token: string }> {
    const { email, name, id: googleId } = googleUser;

    // Check if user already exists
    const existingUser = await this.queryFirst<User>(
      'SELECT * FROM users WHERE email = ? AND (is_deleted = 0 OR is_deleted IS NULL)',
      [email]
    );

    if (existingUser) {
      // User exists, just create a session
      const token = await this.createSession(existingUser);
      return { user: existingUser, token };
    } else {
      // Create new user with empty password_hash for OAuth
      const userId = generateUUID();
      const now = formatDateForD1();

      await this.write(
        'INSERT INTO users (id, email, password_hash, display_name, created_at, onboarding_completed) VALUES (?, ?, ?, ?, ?, ?)',
        [userId, email, '', name || '', now, 0]
      );

      const newUser: User = {
        id: userId,
        email,
        password_hash: '',
        display_name: name || '',
        created_at: now,
        updated_at: now,
        is_deleted: 0,
        onboarding_completed: false
      };

      const token = await this.createSession(newUser);
      return { user: newUser, token };
    }
  }

  /**
   * Complete onboarding for user
   */
  async completeOnboarding(userId: string): Promise<void> {
    await this.write(
      'UPDATE users SET onboarding_completed = ? WHERE id = ?',
      [1, userId]
    );
  }
}