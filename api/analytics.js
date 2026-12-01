// API: Visitor Analytics & Traffic Insights (Admin Only)
const { getAnalyticsSummary, getDbStatus } = require('./lib/db');
const { requireAdminAuth } = require('./lib/auth-helper');

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  // Admin authorization required
  const session = requireAdminAuth(req, res);
  if (!session) return;

  if (req.method === 'GET') {
    try {
      const analytics = await getAnalyticsSummary();
      const dbStatus = getDbStatus();

      return res.status(200).json({
        success: true,
        analytics,
        dbStatus
      });
    } catch (err) {
      console.error('Error fetching analytics:', err);
      return res.status(500).json({ error: 'Failed to fetch analytics summary' });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
};
