// order-controller.mjs

import 'dotenv/config';
import Stripe from 'stripe';
import express from 'express';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

// You can keep these hard-coded OR override with env vars (optional)
const SUCCESS_URL = process.env.STRIPE_SUCCESS_URL || 'https://chansesyres.com/order/success';
const CANCEL_URL  = process.env.STRIPE_CANCEL_URL  || 'https://chansesyres.com/order/cancel';

// --- helpers -------------------------------------------------

function escapeHtml(str = '') {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

// Sends with the Brevo SMTP nodemailer transport you already use
async function sendMail(mailer, { to, subject, text, html, replyTo }) {
  const msg = {
    from: process.env.FROM_EMAIL,
    to,
    subject,
    text,
    html,
  };
  if (replyTo) msg.replyTo = replyTo;

  const info = await mailer.sendMail(msg);
  return info;
}

// Your product catalog MUST live on the server (don’t trust frontend prices)
const PRODUCT_CATALOG = {
  'Spinning Cat Scratcher Ball': { unit_amount: 5299, currency: 'usd' },
  'Foldable Dog Pool':          { unit_amount: 2725, currency: 'usd' },
  'Dog Fence Window':           { unit_amount: 3050, currency: 'usd' },
  'Capsule Pet Travel Backpack': { unit_amount: 5900, currency: 'usd' },
  'Cat Hamster Wheel':          { unit_amount: 34975, currency: 'usd' },
};

// --- exports -------------------------------------------------

export function registerOrderRoutes(app, mailer) {
  // Accept both routes (so your frontend can call /order/checkout OR /order/create-checkout-session)
  app.post(['/order/checkout', '/order/create-checkout-session'], async (req, res) => {
    try {
      // Accept BOTH naming styles (your current frontend + the earlier backend naming)
      const user_name = req.body.user_name || '';
      const user_email = req.body.user_email || '';

      const street = req.body.street || req.body.user_street || '';
      const city   = req.body.city   || req.body.user_city   || '';
      const state  = req.body.state  || req.body.user_state  || '';
      const zip    = req.body.zip    || req.body.user_zip    || '';

      const product_choice = req.body.product_choice || '';
      const product_quantity = req.body.product_quantity || '1';

      const delivery_instructions =
        req.body.delivery_instructions ||
        req.body.delivery_notes || '';

      if (!user_name || !user_email || !street || !city || !state || !zip) {
        return res.status(400).json({ error: 'Missing required fields.' });
      }

      const qty = Math.max(1, Number(product_quantity || 1));

      const item = PRODUCT_CATALOG[product_choice];
      if (!item) {
        return res.status(400).json({ error: 'Invalid product selection.' });
      }

      const session = await stripe.checkout.sessions.create({
        mode: 'payment',
        customer_email: user_email,

        line_items: [
          {
            price_data: {
              currency: item.currency,
              unit_amount: item.unit_amount,
              product_data: { name: product_choice },
            },
            quantity: qty,
          },
        ],

        success_url: `${SUCCESS_URL}?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: CANCEL_URL,

        metadata: {
          user_name,
          user_email,
          street,
          city,
          state,
          zip,
          product_choice,
          product_quantity: String(qty),
          delivery_instructions,
        },
      });

      return res.status(200).json({ url: session.url });
    } catch (err) {
      console.error('checkout error:', err);
      return res.status(500).json({ error: 'Server error creating checkout session.' });
    }
  });
}

export function registerOrderWebhookRoute(app, mailer) {
  // Stripe webhook MUST be raw
  app.post('/order/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
    const sig = req.headers['stripe-signature'];
    const whSecret = process.env.STRIPE_WEBHOOK_SECRET;

    // ✅ A) Guard: if webhook secret missing, fail clearly
    if (!whSecret) {
      console.error('Webhook secret not configured (STRIPE_WEBHOOK_SECRET missing).');
      return res.status(500).send('Webhook secret not configured.');
    }

    let event;
    try {
      event = stripe.webhooks.constructEvent(req.body, sig, whSecret);
    } catch (err) {
      console.error('Webhook signature verification failed:', err.message);
      return res.status(400).send(`Webhook Error: ${err.message}`);
    }

    try {
      if (event.type === 'checkout.session.completed') {
        const session = event.data.object;

        // ✅ B) Guard: only act if actually paid
        if (session.payment_status !== 'paid') {
          console.log('checkout.session.completed received but payment_status != paid:', session.id, session.payment_status);
          return res.json({ received: true });
        }

        const m = session.metadata || {};

        // Pull fields from metadata (reliable)
        const buyerName = m.user_name || '';
        const buyerEmail = session.customer_email || m.user_email || '';
        const street = m.street || '';
        const city = m.city || '';
        const state = m.state || '';
        const zip = m.zip || '';
        const productChoice = m.product_choice || '';
        const qty = m.product_quantity || '1';
        const notes = m.delivery_instructions || '';

        // Build email bodies
        const orderText = `
New PAID order received:

Name: ${buyerName}
Email: ${buyerEmail}

Shipping:
${street}
${city}, ${state} ${zip}

Product: ${productChoice}
Quantity: ${qty}

Notes:
${notes || 'N/A'}

Stripe Session ID: ${session.id}
Amount Total (cents): ${session.amount_total ?? 'N/A'}
        `.trim();

        const orderHtml = `
          <h2>New PAID order received</h2>
          <ul>
            <li><b>Name:</b> ${escapeHtml(buyerName)}</li>
            <li><b>Email:</b> ${escapeHtml(buyerEmail)}</li>
          </ul>
          <h3>Shipping</h3>
          <p>
            ${escapeHtml(street)}<br/>
            ${escapeHtml(city)}, ${escapeHtml(state)} ${escapeHtml(zip)}
          </p>
          <h3>Order</h3>
          <ul>
            <li><b>Product:</b> ${escapeHtml(productChoice)}</li>
            <li><b>Quantity:</b> ${escapeHtml(qty)}</li>
            <li><b>Notes:</b> ${notes ? `<pre style="white-space:pre-wrap;">${escapeHtml(notes)}</pre>` : 'N/A'}</li>
          </ul>
          <p><b>Stripe Session ID:</b> ${escapeHtml(session.id)}</p>
        `;

        // 1) email YOU
        await sendMail(mailer, {
          to: process.env.TO_EMAIL,
          subject: `✅ Paid order: ${productChoice} (x${qty}) from ${buyerName}`,
          text: orderText,
          html: orderHtml,
          replyTo: buyerEmail,
        });

        // 2) email BUYER confirmation
        const buyerText = `
Hi ${buyerName},

Thanks for your order! Your payment was received successfully.

Order:
- ${productChoice} (x${qty})

Shipping:
${street}
${city}, ${state} ${zip}

Notes:
${notes || 'N/A'}

– Chanse
        `.trim();

        const buyerHtml = `
          <p>Hi ${escapeHtml(buyerName)},</p>
          <p>Thanks for your order! Your payment was received successfully.</p>
          <p><b>Order:</b> ${escapeHtml(productChoice)} (x${escapeHtml(qty)})</p>
          <p><b>Shipping:</b><br/>${escapeHtml(street)}<br/>${escapeHtml(city)}, ${escapeHtml(state)} ${escapeHtml(zip)}</p>
          <p><b>Notes:</b> ${notes ? `<pre style="white-space:pre-wrap;">${escapeHtml(notes)}</pre>` : 'N/A'}</p>
          <p>– Chanse</p>
        `;

        if (buyerEmail) {
          await sendMail(mailer, {
            to: buyerEmail,
            subject: '✅ Order confirmed (payment received)',
            text: buyerText,
            html: buyerHtml,
          });
        }

        console.log('✅ Order webhook handled:', session.id);
      }

      return res.json({ received: true });
    } catch (err) {
      console.error('Webhook handler failed:', err);
      return res.status(500).send('Webhook handler failed.');
    }
  });
}
