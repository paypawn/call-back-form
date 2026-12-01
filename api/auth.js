// API: Admin Authentication
const { createSessionToken, verifySessionToken, DEFAULT_ADMIN_PASSWORD } = require('./lib/auth-helper');
const { getClientIp, checkRateLimit } = require('./lib/security');

module.exports = async (req, res) => {
  // CORS & Methods
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  // GET: Verify existing token
  if (req.method === 'GET') {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.substring(7) : null;
    const session = verifySessionToken(token);

    if (session) {
      return res.status(200).json({ authenticated: true, user: session.user, exp: session.exp });
    }
    return res.status(401).json({ authenticated: false, message: 'Invalid or expired token' });
  }

  // POST: Admin Login
  if (req.method === 'POST') {
    const ip = getClientIp(req);

    // Brute-force protection: max 10 login attempts per 10 mins
    const rateCheck = checkRateLimit(`login_${ip}`, 10, 10 * 60 * 1000);
    if (rateCheck.blocked) {
      return res.status(429).json({
        error: 'Too Many Attempts',
        message: 'Too many login attempts. Please wait 10 minutes.'
      });
    }

    let body = req.body;
    if (typeof body === 'string') {
      try {
        body = JSON.parse(body);
      } catch (e) {
        body = {};
      }
    }
    body = body || {};

    const { password } = body;
    const expectedPassword = process.env.ADMIN_PASSWORD || DEFAULT_ADMIN_PASSWORD;

    if (!password || password !== expectedPassword) {
      return res.status(401).json({
        error: 'Invalid Credentials',
        message: 'Incorrect admin password. Please try again.'
      });
    }

    const token = createSessionToken('admin', 24 * 7); // 7-day token
    return res.status(200).json({
      success: true,
      message: 'Logged in successfully',
      token,
      user: 'admin'
    });
  }

  return res.status(405).json({ error: 'Method not allowed' });
};
