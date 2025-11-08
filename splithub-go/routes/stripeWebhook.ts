// routes/stripeWebhook.ts

import { Env, StripeEvent, StripeCheckoutSession } from '../src/types';
import { DatabaseService } from '../src/services/databaseService';

export async function handleStripeWebhook(request: Request, env: Env): Promise<Response> {
    const payload = await request.text();
    const sig_header = request.headers.get('stripe-signature');

    console.log('Webhook payload:', payload);
    console.log('Signature header:', sig_header);

    const endpointSecret = env.STRIPE_WEBHOOK_SECRET;

    let event: StripeEvent;

    try {
        event = await verifyStripeSignature(payload, sig_header, endpointSecret);
    } catch (err: any) {
        console.error('Webhook signature verification failed:', err.message);
        return new Response(`Webhook Error: ${err.message}`, { status: 400 });
    }

    console.log('Processing event:', event.type);

    if (event.type === 'checkout.session.completed') {
        const session: StripeCheckoutSession = event.data.object;
        const project_id = session.metadata.project_id;
        const quantity = Math.floor(session.amount_total / 100) * 20000; // assumes amount_total is in cents

        try {
            const dbService = new DatabaseService(env);

            // Get current max_impressions value
            const project = await dbService.queryFirst<any>(
                'SELECT max_impressions FROM projects WHERE project_id = ?',
                [project_id]
            );

            if (!project) {
                console.error('Project not found');
                throw new Error('Project not found');
            }

            const current_max_impressions = project.max_impressions;
            const new_max_impressions = current_max_impressions + quantity;

            // Update record in D1
            await dbService.write(
                'UPDATE projects SET max_impressions = ? WHERE project_id = ?',
                [new_max_impressions, project_id]
            );

            console.log(`Updated project ${project_id} max_impressions to ${new_max_impressions}`);
        } catch (error: any) {
            console.error('Error updating project max_impressions:', error);
            return new Response(`Internal Server Error: ${error.message}`, { status: 500 });
        }
    }

    return new Response(JSON.stringify({ status: 'success' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
    });
}

async function verifyStripeSignature(payload: string, sig_header: string | null, endpointSecret: string): Promise<StripeEvent> {
    if (!sig_header) {
        throw new Error('Missing Stripe signature');
    }

    const elements = sig_header.split(',');
    const signature: { [key: string]: string } = {};
    elements.forEach(element => {
        const [key, value] = element.split('=');
        signature[key] = value;
    });

    const timestamp = signature.t;
    const receivedSignature = signature.v1;

    if (!timestamp || !receivedSignature) {
        throw new Error('Invalid Stripe signature format');
    }

    const signedPayload = `${timestamp}.${payload}`;

    const encoder = new TextEncoder();
    const keyData = encoder.encode(endpointSecret);
    const data = encoder.encode(signedPayload);

    const key = await crypto.subtle.importKey(
        'raw',
        keyData,
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['sign']
    );

    const signatureArrayBuffer = await crypto.subtle.sign('HMAC', key, data);
    const signatureUint8 = new Uint8Array(signatureArrayBuffer);
    const expectedSignature = Array.from(signatureUint8)
        .map(b => b.toString(16).padStart(2, '0'))
        .join('');

    if (expectedSignature !== receivedSignature) {
        throw new Error('Invalid signature');
    }

    // Parse event
    return JSON.parse(payload) as StripeEvent;
}