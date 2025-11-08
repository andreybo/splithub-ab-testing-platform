// routes/createCheckoutSession.ts

import { Env, StripeCheckoutSession } from '../src/types';

interface CreateCheckoutSessionRequest {
    project_id: string;
    impressions: number;
}

export async function handleCreateCheckoutSession(request: Request, env: Env): Promise<Response> {
    try {
        const { project_id, impressions }: CreateCheckoutSessionRequest = await request.json();

        console.log('Received request data:', { project_id, impressions });

        // Validate input data
        if (!project_id || !impressions || impressions <= 0) {
            return new Response(JSON.stringify({ error: 'Invalid input' }), {
                status: 400,
                headers: { 'Content-Type': 'application/json' },
            });
        }

        const product_id = env.STRIPE_PRODUCT_ID || "prod_QD5LnUr9nqMtLB"; // Use env var or fallback to example
        const unit_amount = 100; // 100 cents = $1.00 per 20000 impressions
        const packages = Math.floor(impressions / 20000);

        if (packages < 1 || packages > 1000) {
            return new Response(JSON.stringify({ error: 'Number of impressions must be between 20000 and 20,000,000' }), {
                status: 400,
                headers: { 'Content-Type': 'application/json' },
            });
        }

        // Create Stripe Checkout session
        const stripeResponse = await fetch('https://api.stripe.com/v1/checkout/sessions', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${env.STRIPE_SECRET_KEY}`,
                'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: new URLSearchParams({
                payment_method_types: 'card',
                line_items: JSON.stringify([
                    {
                        price_data: {
                            currency: 'usd',
                            product: product_id,
                            unit_amount: unit_amount,
                        },
                        quantity: packages,
                    },
                ]),
                mode: 'payment',
                success_url: 'https://app.splithub.io/success?session_id={CHECKOUT_SESSION_ID}',
                cancel_url: 'https://app.splithub.io/cancel',
                metadata: JSON.stringify({ project_id }),
            }),
        });

        // Parse response with explicit type specification
        const session: StripeCheckoutSession = await stripeResponse.json() as StripeCheckoutSession;

        if (!stripeResponse.ok) {
            console.error('Stripe API Error:', session);
            return new Response(JSON.stringify({ error: session.error?.message || 'Stripe API Error' }), {
                status: 400,
                headers: { 'Content-Type': 'application/json' },
            });
        }

        console.log(`Checkout session created: ${session.id}, URL: ${session.url}`);

        return new Response(JSON.stringify({ id: session.id, url: session.url }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
        });
    } catch (error: any) {
        console.error('Error creating checkout session:', error);
        return new Response(JSON.stringify({ error: error.message || 'Internal Server Error' }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' },
        });
    }
}
