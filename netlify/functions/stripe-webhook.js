const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY || '');
const { grantAccess } = require('./_grant');

function response(statusCode, body) {
  return {
    statusCode,
    body: typeof body === 'string' ? body : JSON.stringify(body)
  };
}

exports.handler = async function handler(event) {
  if (event.httpMethod !== 'POST') {
    return response(405, 'Method not allowed');
  }

  if (!process.env.STRIPE_SECRET_KEY || !process.env.STRIPE_WEBHOOK_SECRET) {
    return response(500, 'Stripe webhook env is missing');
  }

  const signature = event.headers['stripe-signature'];
  let stripeEvent;

  try {
    stripeEvent = stripe.webhooks.constructEvent(
      event.body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET
    );
  } catch (error) {
    console.error('Webhook signature verification failed:', error.message);
    return response(400, `Webhook Error: ${error.message}`);
  }

  try {
    if (stripeEvent.type === 'checkout.session.completed') {
      await grantAccess(stripeEvent.data.object, 'webhook');
    }
  } catch (error) {
    console.error('Webhook handling failed:', error);
    return response(500, 'Webhook handler failed');
  }

  return response(200, 'ok');
};
