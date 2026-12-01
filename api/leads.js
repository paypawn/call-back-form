// API: Manage Callback Submissions / Leads (Admin Only)
const { getLeads, updateLead, deleteLead, getDbStatus } = require('./lib/db');
const { requireAdminAuth } = require('./lib/auth-helper');

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,PATCH,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  // All methods require admin authorization
  const session = requireAdminAuth(req, res);
  if (!session) return;

  // GET: Fetch all leads with optional filtering
  if (req.method === 'GET') {
    const status = req.query?.status || null;
    const search = req.query?.search || '';

    const leads = await getLeads(status, search);
    return res.status(200).json({
      success: true,
      count: leads.length,
      leads,
      dbStatus: getDbStatus()
    });
  }

  // PATCH: Update lead status or notes
  if (req.method === 'PATCH') {
    let body = req.body;
    if (typeof body === 'string') {
      try {
        body = JSON.parse(body);
      } catch (e) {
        body = {};
      }
    }
    body = body || {};

    const { id, status, notes } = body;
    if (!id) {
      return res.status(400).json({ error: 'Missing lead ID' });
    }

    const updates = {};
    if (status) updates.status = status;
    if (typeof notes === 'string') updates.notes = notes;

    const updated = await updateLead(id, updates);
    if (!updated) {
      return res.status(404).json({ error: 'Lead not found' });
    }

    return res.status(200).json({
      success: true,
      message: 'Lead updated successfully',
      lead: updated
    });
  }

  // DELETE: Remove lead
  if (req.method === 'DELETE') {
    const id = req.query?.id || req.body?.id;
    if (!id) {
      return res.status(400).json({ error: 'Missing lead ID' });
    }

    const deleted = await deleteLead(id);
    return res.status(200).json({
      success: true,
      message: deleted ? 'Lead deleted successfully' : 'Lead not found'
    });
  }

  return res.status(405).json({ error: 'Method not allowed' });
};
