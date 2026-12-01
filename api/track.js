// API: Visitor Pageview Tracking Endpoint (Public, High-Performance)
const { getClientIp } = require('./lib/security');
const { recordVisitor } = require('./lib/db');

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST,GET,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  try {
    const clientIp = getClientIp(req);
    const userAgent = req.headers['user-agent'] || '';

    let body = {};
    if (req.method === 'POST') {
      if (typeof req.body === 'string') {
        try {
          body = JSON.parse(req.body);
        } catch (e) {
          body = {};
        }
      } else if (typeof req.body === 'object' && req.body !== null) {
        body = req.body;
      }
    } else if (req.query) {
      body = req.query;
    }

    const path = (body.path || req.headers['x-invoke-path'] || req.url || '/').substring(0, 200);
    const referrer = (body.referrer || req.headers['referer'] || 'Direct').substring(0, 250);
    const screen = (body.screen || '').substring(0, 30);

    // Filter out obvious search engine crawlers/ping bots from polluting visitor numbers
    const isSearchBot = /googlebot|bingbot|yandex|baiduspider|slurp|duckduckbot/i.test(userAgent);

    if (!isSearchBot) {
      await recordVisitor({
        client_ip: clientIp,
        user_agent: userAgent,
        path,
        referrer,
        screen
      });
    }

    return res.status(200).json({ success: true });
  } catch (err) {
    console.error('Error tracking visitor pageview:', err);
    // Don't fail the user page load even if tracking errors
    return res.status(200).json({ success: false });
  }
};
