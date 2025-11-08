// log-event.ts

import { Env } from '../src/types'; // Make sure the path is correct

// Interface for event payload
interface EventPayload {
    unique_id: string;
    event_type: string;
    event_details?: Record<string, any>;
    timestamp?: string;
}

// Event handler function
export async function handleEventRequest(request: Request, env: Env): Promise<Response> {
    if (request.method !== 'POST') {
        return new Response(JSON.stringify({ detail: "Method Not Allowed" }), { status: 405 });
    }

    try {
        const body: EventPayload = await request.json();
        const { unique_id, event_type, event_details, timestamp } = body;

        // Validate required fields
        if (!unique_id || !event_type) {
            return new Response(JSON.stringify({ detail: "Missing required fields" }), { status: 400 });
        }

        // Format data for storage
        const logEntry = {
            unique_id,
            event_type,
            event_details: event_details || {},
            timestamp: timestamp || new Date().toISOString()
        };

        // Generate unique file name
        const date = new Date().toISOString().split('T')[0]; // Year-month-day
        const fileName = `${date}/${unique_id}/${Date.now()}.json`;

        // Save to Analytics Engine instead of R2
        if (env.ANALYTICS_ENGINE) {
            try {
                env.ANALYTICS_ENGINE.writeDataPoint({
                    blobs: [
                        'log_event',                        // event_type
                        event_type,                         // specific_event_type
                        unique_id,                          // unique_id
                        JSON.stringify(event_details || {}), // event_details_json
                        timestamp || new Date().toISOString() // timestamp
                    ],
                    doubles: [1],                           // event_count
                    indexes: [crypto.randomUUID()]          // unique_event_id
                });
                console.log('Analytics Engine: Log event written successfully');
            } catch (analyticsError) {
                console.error('Analytics Engine log error:', analyticsError);
                throw analyticsError;
            }
        } else {
            console.error('Analytics Engine not available for logging');
            throw new Error('Analytics Engine not available');
        }

        return new Response(JSON.stringify({ message: "Event logged successfully." }), { status: 200 });

    } catch (error) {
        console.error("Error logging event:", error);
        return new Response(JSON.stringify({ detail: "Internal Server Error" }), { status: 500 });
    }
}
