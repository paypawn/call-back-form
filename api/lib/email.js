// Email Notification Engine
// Supports both Mailtrap API (HTTP REST) and Standard SMTP (Nodemailer / Mailtrap SMTP)

let nodemailer = null;
try {
  nodemailer = require('nodemailer');
} catch (e) {
  // Nodemailer will be installed in production via Vercel build
}

/**
 * Generate formatted HTML email template for new callback requests
 */
function generateLeadEmailHtml(lead, brandName = 'Your Company', adminUrl = '') {
  const dateFormatted = lead.created_at ? new Date(lead.created_at).toLocaleString() : new Date().toLocaleString();
  const phoneFormatted = (lead.country || '') + ' ' + (lead.phone || '');

  return `
<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f5f7fa; margin: 0; padding: 24px; color: #1f2937; }
  .email-container { max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 10px; border: 1px solid #e5e7eb; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.05); }
  .header { background: #003087; color: #ffffff; padding: 24px; text-align: center; }
  .header h1 { margin: 0; font-size: 22px; font-weight: 700; }
  .header p { margin: 6px 0 0; font-size: 14px; opacity: 0.9; }
  .content { padding: 24px; }
  .lead-table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
  .lead-table th { text-align: left; padding: 10px 12px; background: #f8fafc; color: #64748b; font-size: 13px; text-transform: uppercase; border-bottom: 1px solid #e2e8f0; width: 35%; }
  .lead-table td { padding: 10px 12px; border-bottom: 1px solid #e2e8f0; font-size: 14px; color: #1e293b; }
  .message-box { background: #f1f8fd; border: 1px solid #d7edf9; border-radius: 8px; padding: 16px; margin-bottom: 24px; }
  .message-title { font-weight: 600; color: #003087; margin-bottom: 6px; font-size: 14px; }
  .message-text { font-size: 14px; line-height: 1.6; color: #334155; white-space: pre-wrap; margin: 0; }
  .actions { text-align: center; margin-top: 24px; }
  .btn { display: inline-block; padding: 11px 22px; background: #0070ba; color: #ffffff !important; text-decoration: none; border-radius: 20px; font-weight: 600; font-size: 14px; margin: 0 6px; }
  .btn-call { background: #059669; }
  .footer { background: #f8fafc; padding: 16px; text-align: center; font-size: 12px; color: #8a94a6; border-top: 1px solid #e2e8f0; }
</style>
</head>
<body>

<div class="email-container">
  <div class="header">
    <h1>🔔 New Callback Request</h1>
    <p>${brandName} &bull; Received on ${dateFormatted}</p>
  </div>

  <div class="content">
    <table class="lead-table">
      <tr>
        <th>Customer Name</th>
        <td><strong>${escapeHtml(lead.name)}</strong></td>
      </tr>
      <tr>
        <th>Email Address</th>
        <td><a href="mailto:${encodeURIComponent(lead.email)}" style="color:#0070ba; text-decoration:none;">${escapeHtml(lead.email)}</a></td>
      </tr>
      <tr>
        <th>Phone Number</th>
        <td><a href="tel:${encodeURIComponent(phoneFormatted)}" style="color:#0070ba; font-weight:600; text-decoration:none;">${escapeHtml(phoneFormatted)}</a></td>
      </tr>
      <tr>
        <th>Transaction Type</th>
        <td>${escapeHtml(lead.transaction_type || 'N/A')}</td>
      </tr>
      <tr>
        <th>Reference Code</th>
        <td><code>${escapeHtml(lead.reference || 'None provided')}</code></td>
      </tr>
      <tr>
        <th>Visitor IP</th>
        <td>${escapeHtml(lead.client_ip || 'N/A')}</td>
      </tr>
    </table>

    ${lead.message ? `
    <div class="message-box">
      <div class="message-title">Customer Message:</div>
      <p class="message-text">${escapeHtml(lead.message)}</p>
    </div>` : ''}

    <div class="actions">
      <a href="tel:${encodeURIComponent(phoneFormatted)}" class="btn btn-call">📞 Call Now</a>
      <a href="mailto:${encodeURIComponent(lead.email)}" class="btn">✉️ Reply by Email</a>
      ${adminUrl ? `<a href="${adminUrl}" class="btn" style="background:#475569;">⚙️ View in Dashboard</a>` : ''}
    </div>
  </div>

  <div class="footer">
    This is an automated notification from your ${brandName} Callback Request system.
  </div>
</div>

</body>
</html>
  `;
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * 1. SEND VIA MAILTRAP HTTP API (REST)
 * Official endpoint: https://send.api.mailtrap.io/api/send
 */
async function sendViaMailtrapApi(options, config) {
  const token = config.mailtrapApiToken || process.env.MAILTRAP_API_TOKEN;
  if (!token) {
    throw new Error('Mailtrap API Token is not configured');
  }

  const fromEmail = config.mailtrapFromEmail || process.env.MAILTRAP_FROM_EMAIL || 'notifications@mailtrap.club';
  const fromName = config.mailtrapFromName || config.brandName || 'Callback Support';

  const payload = {
    from: {
      email: fromEmail,
      name: fromName
    },
    to: [
      {
        email: options.to
      }
    ],
    subject: options.subject,
    text: options.text || '',
    html: options.html || '',
    category: 'Callback Form Submission'
  };

  const response = await fetch('https://send.api.mailtrap.io/api/send', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const errorMsg = data.errors ? data.errors.join(', ') : (data.message || response.statusText);
    throw new Error(`Mailtrap API Error (${response.status}): ${errorMsg}`);
  }

  return { success: true, provider: 'mailtrap_api', data };
}

/**
 * 2. SEND VIA STANDARD SMTP (Using Nodemailer)
 * Works with any standard SMTP server (Gmail, Outlook, Amazon SES, Brevo, Mailtrap SMTP)
 */
async function sendViaSmtp(options, config) {
  if (!nodemailer) {
    try {
      nodemailer = require('nodemailer');
    } catch (e) {
      throw new Error('Nodemailer package is not loaded. Please ensure npm packages are installed.');
    }
  }

  const host = config.smtpHost || process.env.SMTP_HOST;
  const port = parseInt(config.smtpPort || process.env.SMTP_PORT || '587', 10);
  const secure = config.smtpSecure !== undefined ? Boolean(config.smtpSecure) : (port === 465);
  const user = config.smtpUser || process.env.SMTP_USER;
  const pass = config.smtpPass || process.env.SMTP_PASS;
  const fromEmail = config.smtpFromEmail || config.smtpUser || process.env.SMTP_FROM_EMAIL || 'support@yourdomain.com';
  const fromName = config.smtpFromName || config.brandName || 'Callback Notification';

  if (!host || !user || !pass) {
    throw new Error('SMTP Host, Username, and Password are required');
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure,
    auth: {
      user,
      pass
    },
    tls: {
      rejectUnauthorized: false // Helps avoid SSL handshake failures on shared hosting
    }
  });

  const mailOptions = {
    from: `"${fromName}" <${fromEmail}>`,
    to: options.to,
    subject: options.subject,
    text: options.text || '',
    html: options.html || ''
  };

  const info = await transporter.sendMail(mailOptions);
  return { success: true, provider: 'smtp', messageId: info.messageId };
}

/**
 * Unified Email Dispatcher:
 * Automatically selects between Mailtrap API and Standard SMTP based on config
 */
async function sendEmailNotification(options, config) {
  const provider = config.emailProvider || 'smtp'; // 'mailtrap_api' or 'smtp'

  if (provider === 'mailtrap_api') {
    return await sendViaMailtrapApi(options, config);
  } else {
    return await sendViaSmtp(options, config);
  }
}

/**
 * High-level handler to send submission notification when a form is submitted
 */
async function sendLeadNotification(lead, config, baseUrl = '') {
  if (config.emailNotificationsEnabled === false) {
    return { skipped: true, reason: 'Email notifications disabled in settings' };
  }

  const recipient = config.notificationRecipientEmail || process.env.NOTIFICATION_EMAIL;
  if (!recipient) {
    return { skipped: true, reason: 'No recipient notification email configured' };
  }

  const brand = config.brandName || 'Your Company';
  const subject = `[New Callback] ${lead.name} (${lead.transaction_type || 'Callback'}) - ${lead.phone}`;
  const adminUrl = baseUrl ? `${baseUrl}/admin` : '';

  const html = generateLeadEmailHtml(lead, brand, adminUrl);
  const text = `
New Callback Request:
Name: ${lead.name}
Email: ${lead.email}
Phone: ${lead.country || ''} ${lead.phone}
Type: ${lead.transaction_type}
Reference: ${lead.reference || 'None'}
Message: ${lead.message || 'None'}
Time: ${new Date().toLocaleString()}
  `.trim();

  try {
    const result = await sendEmailNotification(
      {
        to: recipient,
        subject,
        html,
        text
      },
      config
    );
    console.log(`[EMAIL] Notification sent via ${result.provider} to ${recipient}`);
    return result;
  } catch (err) {
    console.error('[EMAIL ERROR] Failed to send lead notification:', err.message);
    return { success: false, error: err.message };
  }
}

/**
 * Test email sender for Admin dashboard verification
 */
async function sendTestNotification(targetEmail, config) {
  const brand = config.brandName || 'Your Company';
  const subject = `[Test Notification] Email configuration verified for ${brand}`;

  const dummyLead = {
    name: 'Test Customer',
    email: targetEmail,
    country: '+1',
    phone: '5550199',
    transaction_type: 'Order',
    reference: 'TEST-REF-1234',
    message: 'This is a test notification confirming your email and SMTP settings are functioning correctly.',
    client_ip: '127.0.0.1',
    created_at: new Date().toISOString()
  };

  const html = generateLeadEmailHtml(dummyLead, brand);
  const text = 'This is a test notification confirming your email configuration is working.';

  return await sendEmailNotification(
    {
      to: targetEmail,
      subject,
      html,
      text
    },
    config
  );
}

module.exports = {
  sendEmailNotification,
  sendLeadNotification,
  sendTestNotification,
  generateLeadEmailHtml
};
