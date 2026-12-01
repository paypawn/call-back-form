// Admin Authentication and Stateless JWT/HMAC Session Helper
const crypto = require('crypto');

const JWT_SECRET = process.env.ADMIN_JWT_SECRET || process.env.SECRET_KEY || 'default-callback-secret-change-in-prod';
const DEFAULT_ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin123456';

/**
 * Sign session payload with HMAC-SHA256
 */
function createSessionToken(username = 'admin', expiresInHours = 24 * 7) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(
    JSON.stringify({
      user: username,
      exp: Date.now() + expiresInHours * 60 * 60 * 1000
    })
  ).toString('base64url');

  const signature = crypto
    .createHmac('sha256', JWT_SECRET)
    .update(`${header}.${payload}`)
    .digest('base64url');

  return `${header}.${payload}.${signature}`;
}

/**
 * Verify session token
 */
function verifySessionToken(token) {
  if (!token || typeof token !== 'string') return null;

  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const [header, payload, signature] = parts;
  const expectedSignature = crypto
    .createHmac('sha256', JWT_SECRET)
    .update(`${header}.${payload}`)
    .digest('base64url');

  if (signature !== expectedSignature) {
    return null; // Invalid signature
  }

  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (Date.now() > data.exp) {
      return null; // Expired
    }
    return data;
  } catch (err) {
    return null;
  }
}

/**
 * Express / Vercel Serverless middleware to protect Admin endpoints
 */
function requireAdminAuth(req, res) {
  const authHeader = req.headers['authorization'];
  let token = null;

  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.substring(7);
  } else if (req.cookies && req.cookies.admin_token) {
    token = req.cookies.admin_token;
  }

  const session = verifySessionToken(token);
  if (!session) {
    res.status(401).json({
      error: 'Unauthorized',
      message: 'Admin authentication required or session expired. Please log in.'
    });
    return null;
  }

  return session;
}

module.exports = {
  createSessionToken,
  verifySessionToken,
  requireAdminAuth,
  DEFAULT_ADMIN_PASSWORD
};
