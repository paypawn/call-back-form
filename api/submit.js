// API: Callback Request Form Submission Handler
// Armed with Multi-Layer Anti-Bot Security

const {
  getClientIp,
  checkHoneypot,
  checkSubmissionSpeed,
  checkRateLimit,
  verifyCloudflareTurnstile,
  sanitizeInput,
  isValidEmail,
  isValidPhone
} = require('./lib/security');
const { getSettings, addLead } = require('./lib/db');
const { sendLeadNotification } = require('./lib/email');

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const clientIp = getClientIp(req);

  // Parse Body
  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch (e) {
      body = {};
    }
  }
  body = body || {};

  // Fetch current form settings
  const settings = await getSettings();

  /**
   * -----------------------------------------------------------
   * ANTI-BOT DEFENSE LAYER 1: IP Rate Limiting
   * -----------------------------------------------------------
   */
  const rateResult = checkRateLimit(clientIp, 6, 10 * 60 * 1000); // 6 submissions per 10 mins
  if (rateResult.blocked) {
    return res.status(429).json({
      error: 'Rate Limit Exceeded',
      message: rateResult.reason
    });
  }

  /**
   * -----------------------------------------------------------
   * ANTI-BOT DEFENSE LAYER 2: Honeypot Trap
   * -----------------------------------------------------------
   */
  if (settings.honeypotEnabled !== false) {
    const honeypot = checkHoneypot(body);
    if (honeypot.isBot) {
      console.warn(`[SECURITY] Bot blocked via honeypot from IP ${clientIp}:`, honeypot.reason);
      // Return 400 Bad Request
      return res.status(400).json({
        error: 'Spam Detected',
        message: 'Security validation failed. Automated submission detected.'
      });
    }
  }

  /**
   * -----------------------------------------------------------
   * ANTI-BOT DEFENSE LAYER 3: Time-Gate Speed Check
   * -----------------------------------------------------------
   */
  const minSeconds = settings.minSubmissionSeconds || 2.5;
  const speedCheck = checkSubmissionSpeed(body._ts, minSeconds);
  if (speedCheck.isBot) {
    console.warn(`[SECURITY] Bot blocked via time-gate from IP ${clientIp}:`, speedCheck.reason);
    return res.status(400).json({
      error: 'Submission Rejected',
      message: 'You submitted the form too quickly. Please take a moment to review before submitting.'
    });
  }

  /**
   * -----------------------------------------------------------
   * ANTI-BOT DEFENSE LAYER 4: Cloudflare Turnstile (if enabled)
   * -----------------------------------------------------------
   */
  const turnstileSecret = process.env.TURNSTILE_SECRET_KEY || settings.turnstileSecretKey;
  if (turnstileSecret) {
    const turnstileResult = await verifyCloudflareTurnstile(body['cf-turnstile-response'], turnstileSecret, clientIp);
    if (!turnstileResult.valid) {
      return res.status(400).json({
        error: 'Verification Failed',
        message: 'Bot verification challenge failed. Please refresh and try again.'
      });
    }
  }

  /**
   * -----------------------------------------------------------
   * DATA VALIDATION & SANITIZATION
   * -----------------------------------------------------------
   */
  const name = sanitizeInput(body.name, 100);
  const email = sanitizeInput(body.email, 150);
  const country = sanitizeInput(body.country, 10) || '+1';
  const phone = sanitizeInput(body.phone, 30);
  const reference = sanitizeInput(body.reference, 80);
  const transactionType = sanitizeInput(body.transactionType, 60);
  const message = sanitizeInput(body.message, 2000);

  const rules = settings.fieldRules || {
    nameRequired: true,
    emailRequired: true,
    phoneRequired: true,
    referenceRequired: false,
    transactionTypeRequired: true,
    messageRequired: false
  };

  if (rules.nameRequired !== false) {
    if (!name || name.length < 2) {
      return res.status(400).json({ error: 'Validation Error', message: 'Please enter a valid full name.' });
    }
  }

  if (rules.emailRequired !== false) {
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Validation Error', message: 'Please provide a valid email address.' });
    }
  } else if (email && !isValidEmail(email)) {
    return res.status(400).json({ error: 'Validation Error', message: 'Please provide a valid email address format.' });
  }

  if (rules.phoneRequired !== false) {
    if (!isValidPhone(phone)) {
      return res.status(400).json({ error: 'Validation Error', message: 'Please enter a valid phone number (digits only).' });
    }
  } else if (phone && !isValidPhone(phone)) {
    return res.status(400).json({ error: 'Validation Error', message: 'Please enter a valid phone number.' });
  }

  if (rules.referenceRequired === true) {
    if (!reference || reference.length < 1) {
      return res.status(400).json({ error: 'Validation Error', message: 'Transaction reference is required.' });
    }
  }

  if (rules.transactionTypeRequired !== false) {
    if (!transactionType) {
      return res.status(400).json({ error: 'Validation Error', message: 'Please select a transaction type.' });
    }
  }

  if (rules.messageRequired === true) {
    if (!message || message.length < 3) {
      return res.status(400).json({ error: 'Validation Error', message: 'Please provide additional information in the message box.' });
    }
  }

  /**
   * -----------------------------------------------------------
   * PERSISTENCE: Save Lead into Database
   * -----------------------------------------------------------
   */
  try {
    const leadRecord = await addLead({
      name,
      email,
      country,
      phone,
      reference,
      transaction_type: transactionType,
      message,
      client_ip: clientIp,
      duration_seconds: speedCheck.elapsedSeconds ? parseFloat(speedCheck.elapsedSeconds.toFixed(1)) : null,
      user_agent: req.headers['user-agent'] || ''
    });

    // Send email notification (Mailtrap API or Standard SMTP)
    const hostHeader = req.headers['host'];
    const protocol = req.headers['x-forwarded-proto'] || 'https';
    const baseUrl = hostHeader ? `${protocol}://${hostHeader}` : '';

    try {
      await sendLeadNotification(leadRecord, settings, baseUrl);
    } catch (emailErr) {
      console.error('[EMAIL NOTIFICATION FAILED]:', emailErr.message);
    }

    return res.status(200).json({
      success: true,
      message: settings.successMessage || 'Thank you! Your callback request has been received.',
      leadId: leadRecord.id
    });
  } catch (err) {
    console.error('Error saving callback lead:', err);
    return res.status(500).json({
      error: 'Server Error',
      message: 'An unexpected error occurred while saving your request. Please try again later.'
    });
  }
};
