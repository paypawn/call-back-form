// Anti-Bot Security and Request Validation Engine
const crypto = require('crypto');

// In-memory sliding window rate-limiter (per serverless instance)
const ipRateLimitStore = new Map();

/**
 * Extract real client IP behind Vercel / Netlify / Cloudflare proxies
 */
function getClientIp(req) {
  const headers = req.headers || {};
  const nfIp = headers['x-nf-client-connection-ip'];
  if (nfIp) return String(nfIp).trim();

  const cfIp = headers['cf-connecting-ip'];
  if (cfIp) return String(cfIp).trim();

  const forwarded = headers['x-forwarded-for'];
  if (forwarded) {
    return String(forwarded).split(',')[0].trim();
  }
  return headers['x-real-ip'] || req.socket?.remoteAddress || '127.0.0.1';
}

/**
 * 1. HONEYPOT DEFENSE:
 * Detect automated form scrapers that populate hidden fields.
 */
function checkHoneypot(body) {
  const traps = ['_hp_company', '_hp_website', 'website_url_hp', 'fax_number'];
  for (const trap of traps) {
    if (body[trap] && String(body[trap]).trim().length > 0) {
      return { isBot: true, reason: `Honeypot field triggered (${trap})` };
    }
  }
  return { isBot: false };
}

/**
 * 2. TIME-GATE DEFENSE:
 * Rejects submissions made faster than humanly possible (e.g. < 2.5 seconds),
 * or from stale sessions (> 24 hours old).
 */
function checkSubmissionSpeed(clientTimestamp, minSeconds = 2.5) {
  if (!clientTimestamp) {
    return { isBot: true, reason: 'Missing submission time token' };
  }

  const now = Date.now();
  const startTime = parseInt(clientTimestamp, 10);

  if (isNaN(startTime)) {
    return { isBot: true, reason: 'Invalid submission timestamp format' };
  }

  const elapsedSeconds = (now - startTime) / 1000;

  // Too fast - human cannot read and fill form in < 2.5s
  if (elapsedSeconds < minSeconds) {
    return {
      isBot: true,
      reason: `Form submitted in ${elapsedSeconds.toFixed(2)}s (faster than human threshold: ${minSeconds}s)`
    };
  }

  // Too old (> 24 hours) - likely a replayed bot payload
  if (elapsedSeconds > 86400) {
    return { isBot: true, reason: 'Form session expired (older than 24 hours)' };
  }

  return { isBot: false, elapsedSeconds };
}

/**
 * 3. RATE LIMITING:
 * Blocks aggressive multi-submission scripts from single IP address.
 */
function checkRateLimit(ip, maxRequests = 5, windowMs = 10 * 60 * 1000) {
  const now = Date.now();
  const entry = ipRateLimitStore.get(ip) || { timestamps: [] };

  // Remove timestamps outside window
  entry.timestamps = entry.timestamps.filter((t) => now - t < windowMs);

  if (entry.timestamps.length >= maxRequests) {
    const oldest = entry.timestamps[0];
    const retryAfter = Math.ceil((windowMs - (now - oldest)) / 1000);
    return {
      blocked: true,
      reason: `Rate limit exceeded. Try again in ${retryAfter} seconds.`,
      retryAfter
    };
  }

  entry.timestamps.push(now);
  ipRateLimitStore.set(ip, entry);
  return { blocked: false };
}

/**
 * 4. CLOUDFLARE TURNSTILE VERIFICATION:
 * Privacy-preserving, non-intrusive CAPTCHA alternative.
 */
async function verifyCloudflareTurnstile(token, secretKey, remoteIp) {
  if (!secretKey) {
    // If turnstile secret is not set up, skip
    return { valid: true, skipped: true };
  }

  if (!token) {
    return { valid: false, reason: 'Missing Cloudflare Turnstile token' };
  }

  try {
    const formData = new URLSearchParams();
    formData.append('secret', secretKey);
    formData.append('response', token);
    if (remoteIp) formData.append('remoteip', remoteIp);

    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: formData.toString()
    });

    const result = await res.json();
    if (!result.success) {
      return {
        valid: false,
        reason: 'Turnstile verification failed: ' + (result['error-codes']?.join(', ') || 'Unknown error')
      };
    }

    return { valid: true };
  } catch (err) {
    console.error('Turnstile verification error:', err);
    return { valid: false, reason: 'Error contacting verification service' };
  }
}

/**
 * 5. SANITIZATION & ESCAPING:
 * Strips dangerous HTML to prevent stored Cross-Site Scripting (XSS).
 */
function sanitizeInput(str, maxLength = 2000) {
  if (typeof str !== 'string') return '';
  return str
    .trim()
    .slice(0, maxLength)
    .replace(/[&<>"']/g, (m) => {
      switch (m) {
        case '&': return '&amp;';
        case '<': return '&lt;';
        case '>': return '&gt;';
        case '"': return '&quot;';
        case "'": return '&#39;';
        default: return m;
      }
    });
}

function isValidEmail(email) {
  if (!email || typeof email !== 'string') return false;
  const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return regex.test(email.trim()) && email.length <= 150;
}

function isValidPhone(phone) {
  if (!phone || typeof phone !== 'string') return false;
  // Allows digits, spaces, parentheses, hyphens, plus sign
  const cleaned = phone.replace(/[\s\-\(\)\+]/g, '');
  return cleaned.length >= 6 && cleaned.length <= 20 && /^\d+$/.test(cleaned);
}

module.exports = {
  getClientIp,
  checkHoneypot,
  checkSubmissionSpeed,
  checkRateLimit,
  verifyCloudflareTurnstile,
  sanitizeInput,
  isValidEmail,
  isValidPhone
};
