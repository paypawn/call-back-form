// API: Email & SMTP Notification Dispatcher / Test Endpoint
const { getSettings, getLeads } = require('./lib/db');
const { requireAdminAuth } = require('./lib/auth-helper');
const { sendTestNotification, sendLeadNotification } = require('./lib/email');

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // Admin authentication required for sending test emails or manual dispatches
  const session = requireAdminAuth(req, res);
  if (!session) return;

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch (e) {
      body = {};
    }
  }
  body = body || {};

  const settings = await getSettings();

  // Mode 1: Send Test Email
  if (body.test === true) {
    const targetEmail = body.targetEmail || settings.notificationRecipientEmail;
    if (!targetEmail) {
      return res.status(400).json({
        error: 'Missing Recipient',
        message: 'Please provide a recipient email address to send the test notification.'
      });
    }

    // Merge transient test config if provided in the body
    const testConfig = { ...settings, ...body.config };

    try {
      const result = await sendTestNotification(targetEmail, testConfig);
      return res.status(200).json({
        success: true,
        message: `Test email sent successfully via ${result.provider} to ${targetEmail}!`,
        result
      });
    } catch (err) {
      console.error('[TEST EMAIL ERROR]:', err);
      return res.status(500).json({
        error: 'Email Dispatch Failed',
        message: err.message || 'Failed to send test email. Please check your credentials.'
      });
    }
  }

  // Mode 2: Re-send Notification for an existing lead
  if (body.leadId) {
    const leads = await getLeads();
    const lead = leads.find((l) => l.id === body.leadId);
    if (!lead) {
      return res.status(404).json({ error: 'Lead not found' });
    }

    try {
      const hostHeader = req.headers['host'];
      const protocol = req.headers['x-forwarded-proto'] || 'https';
      const baseUrl = hostHeader ? `${protocol}://${hostHeader}` : '';

      const result = await sendLeadNotification(lead, settings, baseUrl);
      return res.status(200).json({
        success: true,
        message: `Notification sent for lead #${lead.id}`,
        result
      });
    } catch (err) {
      return res.status(500).json({
        error: 'Email Dispatch Failed',
        message: err.message
      });
    }
  }

  return res.status(400).json({
    error: 'Invalid Request',
    message: 'Specify { test: true, targetEmail: "..." } or { leadId: "..." }'
  });
};
