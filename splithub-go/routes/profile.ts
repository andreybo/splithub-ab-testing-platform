// routes/profile.ts
import { Env } from '../src/types';
import { AuthService } from '../src/services/authService';
import { errorResponse, successResponse } from '../src/utils/responseUtils';
import { StatusCodes, ErrorCodes } from '../src/constants/statusCodes';
import { formatDateForD1 } from '../src/services/databaseService';

/**
 * Extended AuthService with profile-specific methods
 */
class ProfileService extends AuthService {
  // Make hash and verify methods public for profile operations
  public async hashUserPassword(password: string): Promise<string> {
    const encoder = new TextEncoder();
    const data = encoder.encode(password);
    const hash = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hash))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
  }

  public async verifyUserPassword(password: string, hash: string): Promise<boolean> {
    const passwordHash = await this.hashUserPassword(password);
    return passwordHash === hash;
  }
}

/**
 * Extract and verify auth token from request
 */
async function authenticateRequest(request: Request, authService: AuthService): Promise<any> {
  const authHeader = request.headers.get('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return null;
  }

  const token = authHeader.substring(7);
  return await authService.verifyAuth(token);
}

/**
 * Get user profile information
 */
export async function handleGetProfile(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'GET') {
    return errorResponse(
      StatusCodes.METHOD_NOT_ALLOWED,
      ErrorCodes.METHOD_NOT_ALLOWED,
      'Method not allowed'
    );
  }

  try {
    const authService = new AuthService(env);
    const user = await authenticateRequest(request, authService);

    if (!user) {
      return errorResponse(
        StatusCodes.UNAUTHORIZED,
        ErrorCodes.AUTHENTICATION_ERROR,
        'Authentication required'
      );
    }

    // Get user profile data
    const profile = await env.DB.prepare(
      'SELECT id, email, display_name, company, phone, subscription_status, plan_name, subscription_amount, subscription_interval, next_billing_date, created_at FROM users WHERE id = ?'
    ).bind(user.id).first();

    if (!profile) {
      return errorResponse(
        StatusCodes.NOT_FOUND,
        ErrorCodes.RESOURCE_NOT_FOUND,
        'User not found'
      );
    }

    return successResponse(profile);
  } catch (error) {
    console.error('Error getting profile:', error);
    return errorResponse(
      StatusCodes.INTERNAL_SERVER_ERROR,
      ErrorCodes.INTERNAL_ERROR,
      'Failed to get profile'
    );
  }
}

/**
 * Update user profile information
 */
export async function handleUpdateProfile(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'PUT') {
    return errorResponse(
      StatusCodes.METHOD_NOT_ALLOWED,
      ErrorCodes.METHOD_NOT_ALLOWED,
      'Method not allowed'
    );
  }

  try {
    const authService = new AuthService(env);
    const user = await authenticateRequest(request, authService);

    if (!user) {
      return errorResponse(
        StatusCodes.UNAUTHORIZED,
        ErrorCodes.AUTHENTICATION_ERROR,
        'Authentication required'
      );
    }

    const updateData: any = await request.json();

    // Build dynamic update query
    const updateFields: string[] = [];
    const updateValues: any[] = [];

    if (updateData.displayName !== undefined) {
      updateFields.push('display_name = ?');
      updateValues.push(updateData.displayName);
    }

    if (updateData.company !== undefined) {
      updateFields.push('company = ?');
      updateValues.push(updateData.company);
    }

    if (updateData.phone !== undefined) {
      updateFields.push('phone = ?');
      updateValues.push(updateData.phone);
    }

    if (updateFields.length === 0) {
      return errorResponse(
        StatusCodes.BAD_REQUEST,
        ErrorCodes.VALIDATION_ERROR,
        'No fields to update'
      );
    }

    updateFields.push('updated_at = ?');
    updateValues.push(formatDateForD1(new Date()));
    updateValues.push(user.id);

    const query = `UPDATE users SET ${updateFields.join(', ')} WHERE id = ?`;

    await env.DB.prepare(query).bind(...updateValues).run();

    return successResponse({ message: 'Profile updated successfully' });
  } catch (error) {
    console.error('Error updating profile:', error);
    return errorResponse(
      StatusCodes.INTERNAL_SERVER_ERROR,
      ErrorCodes.INTERNAL_ERROR,
      'Failed to update profile'
    );
  }
}

/**
 * Update user password
 */
export async function handleUpdatePassword(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'PUT') {
    return errorResponse(
      StatusCodes.METHOD_NOT_ALLOWED,
      ErrorCodes.METHOD_NOT_ALLOWED,
      'Method not allowed'
    );
  }

  try {
    const profileService = new ProfileService(env);
    const user = await authenticateRequest(request, profileService);

    if (!user) {
      return errorResponse(
        StatusCodes.UNAUTHORIZED,
        ErrorCodes.AUTHENTICATION_ERROR,
        'Authentication required'
      );
    }

    const requestData: any = await request.json();
    const { currentPassword, newPassword } = requestData;

    if (!currentPassword || !newPassword) {
      return errorResponse(
        StatusCodes.BAD_REQUEST,
        ErrorCodes.VALIDATION_ERROR,
        'Current password and new password are required'
      );
    }

    if (newPassword.length < 8) {
      return errorResponse(
        StatusCodes.BAD_REQUEST,
        ErrorCodes.VALIDATION_ERROR,
        'New password must be at least 8 characters long'
      );
    }

    // Get current user data to verify password
    const currentUser = await env.DB.prepare(
      'SELECT password_hash FROM users WHERE id = ?'
    ).bind(user.id).first();

    if (!currentUser) {
      return errorResponse(
        StatusCodes.NOT_FOUND,
        ErrorCodes.RESOURCE_NOT_FOUND,
        'User not found'
      );
    }

    // Verify current password
    const isCurrentPasswordValid = await profileService.verifyUserPassword(currentPassword as string, currentUser.password_hash as string);
    if (!isCurrentPasswordValid) {
      return errorResponse(
        StatusCodes.UNAUTHORIZED,
        ErrorCodes.AUTHENTICATION_ERROR,
        'Current password is incorrect'
      );
    }

    // Hash new password
    const newPasswordHash = await profileService.hashUserPassword(newPassword as string);

    // Update password
    await env.DB.prepare(
      'UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?'
    ).bind(newPasswordHash, formatDateForD1(new Date()), user.id).run();

    return successResponse({ message: 'Password updated successfully' });
  } catch (error) {
    console.error('Error updating password:', error);
    return errorResponse(
      StatusCodes.INTERNAL_SERVER_ERROR,
      ErrorCodes.INTERNAL_ERROR,
      'Failed to update password'
    );
  }
}

/**
 * Get user subscription information
 */
export async function handleGetSubscription(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'GET') {
    return errorResponse(
      StatusCodes.METHOD_NOT_ALLOWED,
      ErrorCodes.METHOD_NOT_ALLOWED,
      'Method not allowed'
    );
  }

  try {
    const authService = new AuthService(env);
    const user = await authenticateRequest(request, authService);

    if (!user) {
      return errorResponse(
        StatusCodes.UNAUTHORIZED,
        ErrorCodes.AUTHENTICATION_ERROR,
        'Authentication required'
      );
    }

    // Get subscription data
    const subscription = await env.DB.prepare(
      'SELECT subscription_status, plan_name, subscription_amount, subscription_interval, next_billing_date FROM users WHERE id = ?'
    ).bind(user.id).first();

    if (!subscription) {
      return errorResponse(
        StatusCodes.NOT_FOUND,
        ErrorCodes.RESOURCE_NOT_FOUND,
        'User not found'
      );
    }

    return successResponse(subscription);
  } catch (error) {
    console.error('Error getting subscription:', error);
    return errorResponse(
      StatusCodes.INTERNAL_SERVER_ERROR,
      ErrorCodes.INTERNAL_ERROR,
      'Failed to get subscription information'
    );
  }
}

/**
 * Get billing history
 */
export async function handleGetBillingHistory(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'GET') {
    return errorResponse(
      StatusCodes.METHOD_NOT_ALLOWED,
      ErrorCodes.METHOD_NOT_ALLOWED,
      'Method not allowed'
    );
  }

  try {
    const authService = new AuthService(env);
    const user = await authenticateRequest(request, authService);

    if (!user) {
      return errorResponse(
        StatusCodes.UNAUTHORIZED,
        ErrorCodes.AUTHENTICATION_ERROR,
        'Authentication required'
      );
    }

    // Get billing history
    const billingHistory = await env.DB.prepare(
      'SELECT id, description, amount, status, date, invoice_url FROM billing_history WHERE user_id = ? ORDER BY date DESC LIMIT 50'
    ).bind(user.id).all();

    return successResponse(billingHistory.results || []);
  } catch (error) {
    console.error('Error getting billing history:', error);
    return errorResponse(
      StatusCodes.INTERNAL_SERVER_ERROR,
      ErrorCodes.INTERNAL_ERROR,
      'Failed to get billing history'
    );
  }
}

/**
 * Export user data
 */
export async function handleExportData(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'GET') {
    return errorResponse(
      StatusCodes.METHOD_NOT_ALLOWED,
      ErrorCodes.METHOD_NOT_ALLOWED,
      'Method not allowed'
    );
  }

  try {
    const authService = new AuthService(env);
    const user = await authenticateRequest(request, authService);

    if (!user) {
      return errorResponse(
        StatusCodes.UNAUTHORIZED,
        ErrorCodes.AUTHENTICATION_ERROR,
        'Authentication required'
      );
    }

    // Get all user data
    const userData = await env.DB.prepare(
      'SELECT id, email, display_name, company, phone, created_at FROM users WHERE id = ?'
    ).bind(user.id).first();

    const projects = await env.DB.prepare(
      'SELECT * FROM projects WHERE user_id = ? AND is_deleted = 0'
    ).bind(user.id).all();

    const billingHistory = await env.DB.prepare(
      'SELECT * FROM billing_history WHERE user_id = ?'
    ).bind(user.id).all();

    const exportData = {
      user: userData,
      projects: projects.results || [],
      billing_history: billingHistory.results || [],
      exported_at: new Date().toISOString()
    };

    return new Response(JSON.stringify(exportData, null, 2), {
      headers: {
        'Content-Type': 'application/json',
        'Content-Disposition': `attachment; filename="splithub-data-${user.id}-${new Date().toISOString().split('T')[0]}.json"`
      }
    });
  } catch (error) {
    console.error('Error exporting data:', error);
    return errorResponse(
      StatusCodes.INTERNAL_SERVER_ERROR,
      ErrorCodes.INTERNAL_ERROR,
      'Failed to export data'
    );
  }
}

/**
 * Delete user account
 */
export async function handleDeleteAccount(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'DELETE') {
    return errorResponse(
      StatusCodes.METHOD_NOT_ALLOWED,
      ErrorCodes.METHOD_NOT_ALLOWED,
      'Method not allowed'
    );
  }

  try {
    const authService = new AuthService(env);
    const user = await authenticateRequest(request, authService);

    if (!user) {
      return errorResponse(
        StatusCodes.UNAUTHORIZED,
        ErrorCodes.AUTHENTICATION_ERROR,
        'Authentication required'
      );
    }    // Permanently delete user account and related data
    console.log(`[DeleteAccount] Starting account deletion for user: ${user.id}`);

    try {
      // Temporarily disable foreign key constraints for the deletion process
      await env.DB.prepare('PRAGMA foreign_keys = OFF').run();

      // Delete user session and authentication data first
      console.log(`[DeleteAccount] Deleting authentication data for user: ${user.id}`);
      await env.DB.prepare('DELETE FROM auth_sessions WHERE user_id = ?').bind(user.id).run();
      await env.DB.prepare('DELETE FROM user_sessions WHERE user_id = ?').bind(user.id).run();
      await env.DB.prepare('DELETE FROM password_reset_tokens WHERE user_id = ?').bind(user.id).run();
      await env.DB.prepare('DELETE FROM user_preferences WHERE user_id = ?').bind(user.id).run();
      await env.DB.prepare('DELETE FROM billing_history WHERE user_id = ?').bind(user.id).run();

      // Delete conversions with this user_id (from drizzle schema)
      console.log(`[DeleteAccount] Deleting conversions for user: ${user.id}`);
      try {
        await env.DB.prepare('DELETE FROM conversions WHERE user_id = ?').bind(user.id).run();
      } catch (e) {
        console.log(`[DeleteAccount] Conversions table might not exist or have user_id column:`, e);
      }

      // Delete onboarding data
      console.log(`[DeleteAccount] Deleting onboarding data for user: ${user.id}`);
      try {
        await env.DB.prepare('DELETE FROM user_onboarding_data WHERE user_id = ?').bind(user.id).run();
      } catch (e) {
        console.log(`[DeleteAccount] Onboarding table might not exist:`, e);
      }

      // Delete onboarding progress data
      console.log(`[DeleteAccount] Deleting onboarding progress for user: ${user.id}`);
      try {
        await env.DB.prepare('DELETE FROM onboarding_progress WHERE user_id = ?').bind(user.id).run();
      } catch (e) {
        console.log(`[DeleteAccount] Onboarding progress table might not exist:`, e);
      }

      // Remove user's access to shared projects (but don't delete the projects themselves)
      console.log(`[DeleteAccount] Removing project access for user: ${user.id}`);
      await env.DB.prepare('DELETE FROM project_access WHERE user_id = ?').bind(user.id).run();

      // Get only the projects that this user created (owns)
      console.log(`[DeleteAccount] Finding owned projects for user: ${user.id}`);
      const ownedProjects = await env.DB.prepare(
        'SELECT project_id FROM projects WHERE user_id = ?'
      ).bind(user.id).all();

      const ownedProjectIds = ownedProjects.results.map((p: any) => p.project_id);
      console.log(`[DeleteAccount] Found ${ownedProjectIds.length} owned projects for user: ${user.id}`);

      // Delete data only for projects that the user owned
      if (ownedProjectIds.length > 0) {
        console.log(`[DeleteAccount] Deleting data for ${ownedProjectIds.length} owned projects`);

        // Get all website IDs for user's owned projects
        const ownedWebsites = await env.DB.prepare(
          `SELECT website_id FROM websites WHERE project_id IN (${ownedProjectIds.map(() => '?').join(', ')})`
        ).bind(...ownedProjectIds).all();
        const ownedWebsiteIds = ownedWebsites.results.map((w: any) => w.website_id);
        console.log(`[DeleteAccount] Found ${ownedWebsiteIds.length} owned websites`);

        // Get all test IDs for user's owned websites
        let ownedTestIds: string[] = [];
        if (ownedWebsiteIds.length > 0) {
          const ownedTests = await env.DB.prepare(
            `SELECT test_id FROM tests WHERE website_id IN (${ownedWebsiteIds.map(() => '?').join(', ')})`
          ).bind(...ownedWebsiteIds).all();
          ownedTestIds = ownedTests.results.map((t: any) => t.test_id);
        }
        console.log(`[DeleteAccount] Found ${ownedTestIds.length} owned tests`);

        // Get all variant IDs for user's owned tests
        let ownedVariantIds: string[] = [];
        if (ownedTestIds.length > 0) {
          const ownedVariants = await env.DB.prepare(
            `SELECT variant_id FROM test_variants WHERE test_id IN (${ownedTestIds.map(() => '?').join(', ')})`
          ).bind(...ownedTestIds).all();
          ownedVariantIds = ownedVariants.results.map((v: any) => v.variant_id);
        }
        console.log(`[DeleteAccount] Found ${ownedVariantIds.length} owned test variants`);

        // Delete in correct order to respect foreign key constraints

        // 1. Delete impressions and conversions first (they reference variants and tests)
        console.log(`[DeleteAccount] Deleting impressions and conversions`);
        if (ownedTestIds.length > 0) {
          const testPlaceholders = ownedTestIds.map(() => '?').join(', ');
          await env.DB.prepare(`DELETE FROM impressions WHERE test_id IN (${testPlaceholders})`).bind(...ownedTestIds).run();
          await env.DB.prepare(`DELETE FROM conversions WHERE test_id IN (${testPlaceholders})`).bind(...ownedTestIds).run();
        }

        // Also delete by variant_id if impressions/conversions reference variants directly
        if (ownedVariantIds.length > 0) {
          const variantPlaceholders = ownedVariantIds.map(() => '?').join(', ');
          await env.DB.prepare(`DELETE FROM impressions WHERE variant_id IN (${variantPlaceholders})`).bind(...ownedVariantIds).run();
          await env.DB.prepare(`DELETE FROM conversions WHERE variant_id IN (${variantPlaceholders})`).bind(...ownedVariantIds).run();
        }

        // 2. Delete test targeting rules (they reference tests)
        console.log(`[DeleteAccount] Deleting test targeting rules`);
        if (ownedTestIds.length > 0) {
          const testPlaceholders = ownedTestIds.map(() => '?').join(', ');
          await env.DB.prepare(`DELETE FROM test_targeting_rules WHERE test_id IN (${testPlaceholders})`).bind(...ownedTestIds).run();
        }

        // 3. Delete test variants (they reference tests)
        console.log(`[DeleteAccount] Deleting test variants`);
        if (ownedTestIds.length > 0) {
          const testPlaceholders = ownedTestIds.map(() => '?').join(', ');
          await env.DB.prepare(`DELETE FROM test_variants WHERE test_id IN (${testPlaceholders})`).bind(...ownedTestIds).run();
        }

        // 4. Delete tests (they reference websites)
        console.log(`[DeleteAccount] Deleting tests`);
        if (ownedWebsiteIds.length > 0) {
          const websitePlaceholders = ownedWebsiteIds.map(() => '?').join(', ');
          await env.DB.prepare(`DELETE FROM tests WHERE website_id IN (${websitePlaceholders})`).bind(...ownedWebsiteIds).run();
        }

        // 5. Delete websites (they reference projects)
        console.log(`[DeleteAccount] Deleting websites`);
        const projectPlaceholders = ownedProjectIds.map(() => '?').join(', ');
        await env.DB.prepare(`DELETE FROM websites WHERE project_id IN (${projectPlaceholders})`).bind(...ownedProjectIds).run();

        // 6. Delete any other project-related data for owned projects (check if tables exist)
        console.log(`[DeleteAccount] Deleting other project-related data`);
        try {
          // Get all test IDs from tests that belong to websites that belong to owned projects
          const testIdsResult = await env.DB.prepare(`
            SELECT t.test_id 
            FROM tests t 
            JOIN websites w ON t.website_id = w.website_id 
            WHERE w.project_id IN (${projectPlaceholders})
          `).bind(...ownedProjectIds).all();

          if (testIdsResult.results && testIdsResult.results.length > 0) {
            const testIds = testIdsResult.results.map((row: any) => row.test_id);
            const testPlaceholders = testIds.map(() => '?').join(', ');
            await env.DB.prepare(`DELETE FROM test_results WHERE test_id IN (${testPlaceholders})`).bind(...testIds).run();
          }
        } catch (e) {
          console.log(`[DeleteAccount] Error deleting test_results:`, e);
        }

        try {
          await env.DB.prepare(`DELETE FROM aggregated_variant_data WHERE project_id IN (${projectPlaceholders})`).bind(...ownedProjectIds).run();
        } catch (e) { /* Table might not exist */ }

        try {
          await env.DB.prepare(`DELETE FROM conversion_events WHERE project_id IN (${projectPlaceholders})`).bind(...ownedProjectIds).run();
        } catch (e) { /* Table might not exist */ }

        try {
          await env.DB.prepare(`DELETE FROM website_snapshots WHERE project_id IN (${projectPlaceholders})`).bind(...ownedProjectIds).run();
        } catch (e) { /* Table might not exist */ }

        // 7. Finally, delete the projects that the user owned
        console.log(`[DeleteAccount] Deleting owned projects`);
        await env.DB.prepare(`DELETE FROM projects WHERE project_id IN (${projectPlaceholders})`).bind(...ownedProjectIds).run();
      }

      // Finally, delete the user account
      console.log(`[DeleteAccount] Deleting user account: ${user.id}`);
      await env.DB.prepare('DELETE FROM users WHERE id = ?').bind(user.id).run();

      // Re-enable foreign key constraints
      await env.DB.prepare('PRAGMA foreign_keys = ON').run();

      console.log(`[DeleteAccount] Successfully deleted account: ${user.id}`);

    } catch (deleteError) {
      // Re-enable foreign key constraints even on error
      try {
        await env.DB.prepare('PRAGMA foreign_keys = ON').run();
      } catch (pragmaError) {
        console.error('[DeleteAccount] Error re-enabling foreign keys:', pragmaError);
      }

      console.error('[DeleteAccount] Error during account deletion:', deleteError);
      console.error('[DeleteAccount] Error details:', {
        message: deleteError instanceof Error ? deleteError.message : String(deleteError),
        stack: deleteError instanceof Error ? deleteError.stack : undefined
      });
      console.error('[DeleteAccount] Top-level error deleting account:', deleteError);
      throw deleteError;
    }

    return successResponse({ message: 'Account deleted successfully' });
  } catch (error) {
    console.error('Error deleting account:', error);
    return errorResponse(
      StatusCodes.INTERNAL_SERVER_ERROR,
      ErrorCodes.INTERNAL_ERROR,
      'Failed to delete account'
    );
  }
}

/**
 * Get user impression usage across all projects
 */
export async function handleGetImpressionUsage(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'GET') {
    return errorResponse(
      StatusCodes.METHOD_NOT_ALLOWED,
      ErrorCodes.METHOD_NOT_ALLOWED,
      'Method not allowed'
    );
  }

  try {
    const authService = new ProfileService(env);
    const user = await authenticateRequest(request, authService);

    if (!user) {
      return errorResponse(
        StatusCodes.UNAUTHORIZED,
        ErrorCodes.AUTHORIZATION_ERROR,
        'Not authenticated'
      );
    }

    // Get aggregated impression usage from all user's projects
    const usageData = await env.DB.prepare(`
      SELECT 
        COALESCE(SUM(max_impressions), 0) as total_max_impressions,
        COALESCE(SUM(spent_impressions), 0) as total_spent_impressions,
        COALESCE(SUM(reserved_impressions), 0) as total_reserved_impressions,
        COALESCE(SUM(deleted_impressions), 0) as total_deleted_impressions,
        COUNT(*) as total_projects
      FROM projects 
      WHERE user_id = ? AND is_deleted = 0
    `).bind(user.id).first();

    const responseData = {
      spent_impressions: usageData?.total_spent_impressions || 0,
      reserved_impressions: usageData?.total_reserved_impressions || 0,
      deleted_impressions: usageData?.total_deleted_impressions || 0,
      total_projects: usageData?.total_projects || 0
    };

    return successResponse(responseData);
  } catch (error) {
    console.error('Error getting impression usage:', error);
    return errorResponse(
      StatusCodes.INTERNAL_SERVER_ERROR,
      ErrorCodes.INTERNAL_ERROR,
      'Failed to get impression usage'
    );
  }
}
