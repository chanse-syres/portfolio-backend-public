// contact-controller.mjs
// Registers the /contact route and uses the given mailer (nodemailer transport)

const BREVO_API_URL = 'https://api.brevo.com/v3/smtp/email'; // ######################################################## Added 11/16/2025
const BREVO_API_KEY = process.env.BREVO_API_KEY; // ######################################################## Added 11/16/2025

// Function to send email via Brevo API ######################################################## Added 11/16/2025
async function sendBrevoEmail({ to, subject, text, html, replyTo }) {
  const res = await fetch(BREVO_API_URL, {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
      'api-key': BREVO_API_KEY,
    },
    body: JSON.stringify({
      sender: { email: process.env.FROM_EMAIL, name: 'Chanse Syres' },
      to: [{ email: to }],
      replyTo: replyTo ? { email: replyTo } : undefined,
      subject,
      textContent: text,
      htmlContent: html,
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    console.error('Brevo API error', res.status, body);
    throw new Error(`Brevo API ${res.status}`);
  }
}
// End of Brevo email function ######################################################## Added 11/16/2025 ()END)

// HTML escape function to prevent XSS attacks
function escapeHtml(str = '') {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function registerContactRoutes(app, mailer) {
  app.post('/contact', async (req, res) => {
    try {
      // Pull everything out of the form body
      const {
        user_name = '',
        user_email = '',
        user_phone_number = '',
        user_message = '',
        country = '',
        user_company = '',
        subject = '',
        contact_time = '',
        contact_preference = '',
        subscribe = ''
      } = req.body;

      // interests can be one value or an array like interest[]
      let interests = req.body['interest[]'];
      if (!Array.isArray(interests)) {
        interests = interests ? [interests] : [];
      }

      // Basic required field check
      if (!user_name || !user_email || !user_message) {
        return res.status(400).send('Missing required fields.');
      }

      const subscribeText = subscribe === 'on' ? 'Yes' : 'No';

      // Build text and HTML versions with all 11 fields
      const textBody = `
New contact form submission from your portfolio site:

1. Name: ${user_name}
2. Email: ${user_email}
3. Phone number: ${user_phone_number || 'N/A'}
4. Message:
${user_message}

5. Country: ${country || 'N/A'}
6. Company: ${user_company || 'N/A'}
7. Subject: ${subject || 'N/A'}
8. Contact time preference: ${contact_time || 'N/A'}
9. Contact method preference: ${contact_preference || 'N/A'}
10. Interests: ${interests.length ? interests.join(', ') : 'None selected'}
11. Subscribe to newsletter: ${subscribeText}
      `.trim();

      const htmlBody = `
        <h2>New contact form submission</h2>
        <ol>
          <li><b>Name:</b> ${escapeHtml(user_name)}</li>
          <li><b>Email:</b> ${escapeHtml(user_email)}</li>
          <li><b>Phone number:</b> ${escapeHtml(user_phone_number) || 'N/A'}</li>
          <li><b>Message:</b><br/>
            <pre style="white-space:pre-wrap;font-family:inherit;">${escapeHtml(user_message)}</pre>
          </li>
          <li><b>Country:</b> ${escapeHtml(country) || 'N/A'}</li>
          <li><b>Company:</b> ${escapeHtml(user_company) || 'N/A'}</li>
          <li><b>Subject:</b> ${escapeHtml(subject) || 'N/A'}</li>
          <li><b>Contact time preference:</b> ${escapeHtml(contact_time) || 'N/A'}</li>
          <li><b>Contact method preference:</b> ${escapeHtml(contact_preference) || 'N/A'}</li>
          <li><b>Interests:</b> ${interests.length ? interests.map(escapeHtml).join(', ') : 'None selected'}</li>
          <li><b>Subscribe to newsletter:</b> ${subscribeText}</li>
        </ol>
      `;

      // Send emails using Brevo API ######################################################## MODIFIED ON 11/16/2025 START
      // 1) Email to you
      await sendBrevoEmail({
        to: process.env.TO_EMAIL,
        subject: `New contact form: ${subject || 'No subject'} from ${user_name}`,
        text: textBody,
        html: htmlBody,
        replyTo: user_email,
      });

      // 2) Optional auto-reply to sender
      await sendBrevoEmail({
        to: user_email,
        subject: 'Thanks for your message',
        text: `Hi ${user_name},

Thanks for reaching out via my portfolio site. I received your message and will get back to you as soon as I can.

– Chanse`,
        html: `<p>Hi ${escapeHtml(user_name)},</p>
              <p>Thanks for reaching out via my portfolio site. I received your message and will get back to you as soon as I can.</p>
              <p>– Chanse</p>`,
      });

      // End of Brevo email sending ######################################################## MODIFIED ON 11/16/2025 end

      // Simple browser-friendly response (since this is a plain <form>, not fetch)
      res.status(200).send(`
        <html>
          <head><title>Thank you</title></head>
          <body style="font-family:sans-serif;background:#080e1a;color:#e0ffe0;">
            <h1>Thank you!</h1>
            <p>Your message has been sent successfully.</p>
            <p><a href="https://chansesyres.online" style="color:#90ee90;">Return to site</a></p>
          </body>
        </html>
      `);
    } catch (err) {
      console.error('Error in /contact:', err);
      res.status(500).send(`
        <html>
          <head><title>Error</title></head>
          <body style="font-family:sans-serif;background:#080e1a;color:#ffb3b3;">
            <h1>Oops, something went wrong.</h1>
            <p>There was a problem sending your message. Please try again later.</p>
            <p><a href="https://chansesyres.online/contact" style="color:#ff8080;">Back to contact form</a></p>
          </body>
        </html>
      `);
    }
  });
}
