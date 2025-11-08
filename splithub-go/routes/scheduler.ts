// routes/scheduler.ts
import { Env } from '../src/types';
import { SchedulerService } from '../src/services/schedulerService';

/**
 * Handle scheduled cron trigger requests
 */
export async function handleScheduledTrigger(event: ScheduledEvent, env: Env): Promise<void> {
  console.log('[Scheduler] Cron trigger fired at:', new Date(event.scheduledTime).toISOString());

  const schedulerService = new SchedulerService(env);

  try {
    const results = await schedulerService.runScheduledTasks();

    console.log('[Scheduler] Scheduled tasks completed successfully:', {
      timestamp: new Date().toISOString(),
      aggregated: results.aggregated,
      started: results.started,
      stopped: results.stopped,
      errors: results.errors
    });


  } catch (error) {
    console.error('[Scheduler] Critical error in scheduled tasks:', error);

  }
}

/**
 * Handle manual scheduler trigger via API (for testing/debugging)
 */
export async function handleManualSchedulerTrigger(request: Request, env: Env): Promise<Response> {
  // Check authorization
  const authHeader = request.headers.get('Authorization');
  const apiKey = env.AGGREGATION_API_KEY; // Reuse existing API key

  if (!authHeader || authHeader !== `Bearer ${apiKey}`) {
    return new Response(JSON.stringify({ detail: "Unauthorized" }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  console.log('[Scheduler] Manual trigger requested');

  const schedulerService = new SchedulerService(env);

  try {
    const results = await schedulerService.runScheduledTasks();

    return new Response(JSON.stringify({
      success: true,
      timestamp: new Date().toISOString(),
      results
    }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error('[Scheduler] Error in manual trigger:', error);

    return new Response(JSON.stringify({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
      timestamp: new Date().toISOString()
    }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}

/**
 * Handle scheduler health check
 */
export async function handleSchedulerHealthCheck(request: Request, env: Env): Promise<Response> {
  // Check authorization
  const authHeader = request.headers.get('Authorization');
  const apiKey = env.AGGREGATION_API_KEY;

  if (!authHeader || authHeader !== `Bearer ${apiKey}`) {
    return new Response(JSON.stringify({ detail: "Unauthorized" }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  const schedulerService = new SchedulerService(env);

  try {
    const health = await schedulerService.healthCheck();

    const statusCode = health.status === 'healthy' ? 200 :
      health.status === 'degraded' ? 206 : 500;

    return new Response(JSON.stringify({
      ...health,
      timestamp: new Date().toISOString()
    }), {
      status: statusCode,
      headers: { 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error('[Scheduler] Error in health check:', error);

    return new Response(JSON.stringify({
      status: 'unhealthy',
      error: error instanceof Error ? error.message : 'Unknown error',
      timestamp: new Date().toISOString()
    }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}