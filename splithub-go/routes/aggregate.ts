// routes/aggregate.ts

import { Env } from '../src/types';
import { DatabaseService } from '../src/services/databaseService';

interface AggregatedData {
    test_id: string;
    date: string;
    country: string;
    clicks: number;
    scrolls: number;
    views: number;
    utm_source: Record<string, number>;
    utm_medium: Record<string, number>;
    utm_campaign: Record<string, number>;
    // Enhanced engagement metrics
    engagement_score: number;
    click_count: number;
    focus_events: number;
    page_views: number;
    mouse_movements: number;
    key_strokes: number;
    page_load_time: number;
    // Milestone tracking
    scroll_25_percent: number;
    scroll_50_percent: number;
    scroll_75_percent: number;
    scroll_100_percent: number;
    session_1_min: number;
    session_5_min: number;
    session_10_min: number;
    session_20_min: number;
    // Element interactions
    button_clicks: number;
    link_clicks: number;
    input_interactions: number;
    form_interactions: number;
}

interface MappedEvent {
    key: string;
    data: Partial<AggregatedData>;
    _objectKey: string;
}

interface AggregationStats {
    total: number;
    success: number;
    errors: number;
    processedKeys: string[];
}

/**
 * Main handler for the aggregation request
 */
export async function handleAggregateRequest(request: Request, env: Env): Promise<Response> {
    // API key validation
    const authHeader = request.headers.get('Authorization');
    const apiKey = env.AGGREGATION_API_KEY;

    if (!authHeader || authHeader !== `Bearer ${apiKey}`) {
        return new Response(JSON.stringify({ detail: "Unauthorized" }), { status: 401 });
    }

    try {
        // Run the aggregation process
        const result = await runAggregationProcess(env);
        return new Response(JSON.stringify(result), { status: 200 });
    } catch (error) {
        console.error("Error during aggregation:", error);
        return new Response(JSON.stringify({ detail: "Internal Server Error" }), { status: 500 });
    }
}

/**
 * Orchestrates the entire aggregation process
 */
async function runAggregationProcess(env: Env): Promise<{ message: string, stats?: any }> {
    const dbService = new DatabaseService(env);

    // 1. Get events to process (with batching)
    const events = await fetchEventsInBatches(env.LOGS_BUCKET);

    if (events.length === 0) {
        return { message: "No events to aggregate." };
    }

    // 2. Process events using map-reduce pattern
    const mappedEvents = events.map(mapEventToAggregate);
    const { data: aggregatedData, processedKeys } = reduceAggregatedEvents(mappedEvents);

    // 3. Store aggregated data in database
    const stats = await storeAggregatedData(dbService, aggregatedData);
    stats.processedKeys = processedKeys; // Add the processed keys to stats

    // 4. Clean up processed events
    if (stats.success > 0) {
        await deleteProcessedEvents(env.LOGS_BUCKET, stats.processedKeys);
    }

    return {
        message: `Aggregation completed. Processed ${stats.total} records: ${stats.success} successful, ${stats.errors} errors.`,
        stats
    };
}

/**
 * Fetch events from the bucket in batches to avoid memory issues
 */
async function fetchEventsInBatches(bucket: any, batchSize = 200): Promise<any[]> {
    let cursor = '';
    const allEvents: any[] = [];

    do {
        // Get a batch of objects
        const listOptions: any = { prefix: '', limit: batchSize };
        if (cursor) listOptions.cursor = cursor;

        const objects = await bucket.list(listOptions);

        if (objects.objects.length === 0) break;

        // Process this batch
        const batchEvents = await Promise.all(
            objects.objects.map(async (object: any) => {
                try {
                    const obj = await bucket.get(object.key);
                    if (!obj) return null;

                    const content = await obj.text();
                    const event = JSON.parse(content);
                    // Store the key for deletion later
                    event._objectKey = object.key;
                    return event;
                } catch (err) {
                    console.error(`Error processing object ${object.key}:`, err);
                    return null;
                }
            })
        );

        // Add valid events to our collection
        allEvents.push(...batchEvents.filter(Boolean));

        // Update cursor for next batch if available
        cursor = objects.cursor || '';
    } while (cursor);

    return allEvents;
}

/**
 * MAP: Transform each event into a structured format for aggregation
 */
function mapEventToAggregate(event: any): MappedEvent {
    const testId = event.test_id;
    const date = event.timestamp.split('T')[0];
    const country = event.event_details?.country || 'Unknown';
    const eventType = event.event_type;

    // Create a unique key for this aggregation group
    const key = `${testId}:${date}:${country}`;

    // Initialize data structure with zeroed metrics
    const data: Partial<AggregatedData> = {
        test_id: testId,
        date,
        country,
        clicks: eventType === 'click' ? 1 : 0,
        scrolls: eventType === 'scroll' ? 1 : 0,
        views: eventType === 'view' ? 1 : 0,
        utm_source: {},
        utm_medium: {},
        utm_campaign: {},
        // Enhanced engagement metrics (extract from event_details if available)
        engagement_score: event.event_details?.engagement_score || 0,
        click_count: event.event_details?.click_count || 0,
        focus_events: event.event_details?.focus_events || 0,
        page_views: event.event_details?.page_views || 0,
        mouse_movements: event.event_details?.mouse_movements || 0,
        key_strokes: event.event_details?.key_strokes || 0,
        page_load_time: event.event_details?.page_load_time || 0,
        // Milestone tracking
        scroll_25_percent: event.event_details?.scroll_25_percent || 0,
        scroll_50_percent: event.event_details?.scroll_50_percent || 0,
        scroll_75_percent: event.event_details?.scroll_75_percent || 0,
        scroll_100_percent: event.event_details?.scroll_100_percent || 0,
        session_1_min: event.event_details?.session_1_min || 0,
        session_5_min: event.event_details?.session_5_min || 0,
        session_10_min: event.event_details?.session_10_min || 0,
        session_20_min: event.event_details?.session_20_min || 0,
        // Element interactions
        button_clicks: event.event_details?.button_clicks || 0,
        link_clicks: event.event_details?.link_clicks || 0,
        input_interactions: event.event_details?.input_interactions || 0,
        form_interactions: event.event_details?.form_interactions || 0,
    };

    // Add UTM parameters if present
    const utmSource = event.event_details?.utm_source;
    if (utmSource) {
        data.utm_source = { [utmSource]: 1 };
    }

    const utmMedium = event.event_details?.utm_medium;
    if (utmMedium) {
        data.utm_medium = { [utmMedium]: 1 };
    }

    const utmCampaign = event.event_details?.utm_campaign;
    if (utmCampaign) {
        data.utm_campaign = { [utmCampaign]: 1 };
    }

    return { key, data, _objectKey: event._objectKey };
}

/**
 * REDUCE: Combine mapped events with the same key
 */
function reduceAggregatedEvents(mappedEvents: MappedEvent[]): {
    data: Record<string, AggregatedData>;
    processedKeys: string[];
} {
    const result: Record<string, AggregatedData> = {};
    const processedKeys: string[] = [];

    // Group and combine events
    for (const { key, data, _objectKey } of mappedEvents) {
        // Track the object key for deletion later
        if (_objectKey) {
            processedKeys.push(_objectKey);
        }

        if (!result[key]) {
            // First time seeing this key, initialize the aggregation object
            result[key] = {
                test_id: data.test_id!,
                date: data.date!,
                country: data.country!,
                clicks: 0,
                scrolls: 0,
                views: 0,
                utm_source: {},
                utm_medium: {},
                utm_campaign: {},
                // Enhanced engagement metrics
                engagement_score: 0,
                click_count: 0,
                focus_events: 0,
                page_views: 0,
                mouse_movements: 0,
                key_strokes: 0,
                page_load_time: 0,
                // Milestone tracking
                scroll_25_percent: 0,
                scroll_50_percent: 0,
                scroll_75_percent: 0,
                scroll_100_percent: 0,
                session_1_min: 0,
                session_5_min: 0,
                session_10_min: 0,
                session_20_min: 0,
                // Element interactions
                button_clicks: 0,
                link_clicks: 0,
                input_interactions: 0,
                form_interactions: 0,
            };
        }

        // Aggregate the metrics
        const agg = result[key];
        agg.clicks += data.clicks || 0;
        agg.scrolls += data.scrolls || 0;
        agg.views += data.views || 0;
        
        // Aggregate enhanced metrics (using averages/sums as appropriate)
        agg.engagement_score += data.engagement_score || 0;
        agg.click_count += data.click_count || 0;
        agg.focus_events += data.focus_events || 0;
        agg.page_views += data.page_views || 0;
        agg.mouse_movements += data.mouse_movements || 0;
        agg.key_strokes += data.key_strokes || 0;
        agg.page_load_time += data.page_load_time || 0;
        
        // Aggregate milestone tracking (sum of flags)
        agg.scroll_25_percent += data.scroll_25_percent || 0;
        agg.scroll_50_percent += data.scroll_50_percent || 0;
        agg.scroll_75_percent += data.scroll_75_percent || 0;
        agg.scroll_100_percent += data.scroll_100_percent || 0;
        agg.session_1_min += data.session_1_min || 0;
        agg.session_5_min += data.session_5_min || 0;
        agg.session_10_min += data.session_10_min || 0;
        agg.session_20_min += data.session_20_min || 0;
        
        // Aggregate element interactions
        agg.button_clicks += data.button_clicks || 0;
        agg.link_clicks += data.link_clicks || 0;
        agg.input_interactions += data.input_interactions || 0;
        agg.form_interactions += data.form_interactions || 0;

        // Aggregate UTM parameters
        mergeCountMap(agg.utm_source, data.utm_source || {});
        mergeCountMap(agg.utm_medium, data.utm_medium || {});
        mergeCountMap(agg.utm_campaign, data.utm_campaign || {});
    }

    return { data: result, processedKeys };
}

/**
 * Helper to merge count maps (used for UTM parameters)
 */
function mergeCountMap(target: Record<string, number>, source: Record<string, number>): void {
    for (const [key, count] of Object.entries(source)) {
        target[key] = (target[key] || 0) + count;
    }
}

/**
 * Store aggregated data in the database
 */
async function storeAggregatedData(dbService: DatabaseService, aggregatedData: Record<string, AggregatedData>): Promise<AggregationStats> {
    const records = Object.values(aggregatedData);
    const stats: AggregationStats = {
        total: records.length,
        success: 0,
        errors: 0,
        processedKeys: []
    };

    if (records.length === 0) {
        return stats;
    }

    // Insert in smaller batches to avoid payload size limits
    const batchSize = 50;
    for (let i = 0; i < records.length; i += batchSize) {
        const batch = records.slice(i, i + batchSize);
        try {
            const stmt = dbService.getD1Instance().prepare(
                `INSERT INTO aggregated_events (test_id, date, country, clicks, scrolls, views, utm_source, utm_medium, utm_campaign) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
            );
            const inserts = batch.map(record => stmt.bind(
                record.test_id,
                record.date,
                record.country,
                record.clicks,
                record.scrolls,
                record.views,
                JSON.stringify(record.utm_source),
                JSON.stringify(record.utm_medium),
                JSON.stringify(record.utm_campaign)
            ));
            await dbService.getD1Instance().batch(inserts);
            stats.success += batch.length;
        } catch (error) {
            console.error("Error inserting aggregated data batch:", error);
            stats.errors += batch.length;
        }
    }

    return stats;
}

/**
 * Delete events that have been processed
 */
async function deleteProcessedEvents(bucket: any, keys: string[]): Promise<void> {
    if (!keys || keys.length === 0) {
        return;
    }

    // Delete in batches
    const batchSize = 100;
    for (let i = 0; i < keys.length; i += batchSize) {
        const batchKeys = keys.slice(i, i + batchSize);

        await Promise.all(
            batchKeys.map(key => bucket.delete(key))
        );
    }
}
