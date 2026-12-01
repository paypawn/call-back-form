// Universal Database Abstraction Layer
// Primary Cloud Database: Upstash Redis REST API (100% Free, Zero SQL Tables, Native Serverless Fetch)
// Secondary: Supabase REST API (PostgreSQL)
// Fallback: Local File & Ephemeral Memory

const fs = require('fs');
const path = require('path');

const DEFAULT_SETTINGS = {
  brandName: 'Your Company',
  logoType: 'text', // 'text' or 'image'
  logoText: 'P',
  logoBgColor: '#0070ba',
  logoTextColor: '#ffffff',
  logoImageUrl: '', // e.g. https://... or base64
  themeColor: '#0070ba',
  pageTitle: 'Report a Transaction & Cancel Order',
  headerTitle: 'Report a Transaction',
  headerSubtitle: 'If you have a question or concern about a transaction, please provide your details below and request a callback.',
  infoBoxTitle: 'Need help with a transaction?',
  infoBoxText: 'Our support team will review your request and contact you using the phone number you provide.',
  successTitle: 'Request submitted successfully',
  successMessage: 'Thank you. Your callback request has been received. A support representative will contact you shortly.',
  securityNote: 'For your security, never enter your password, one-time verification code, CVV, PIN, or full card number.',
  footerText: '© 2026 Your Company. All rights reserved.',
  turnstileSiteKey: '', // optional Cloudflare Turnstile public key
  turnstileSecretKey: '', // optional Cloudflare Turnstile secret key
  minSubmissionSeconds: 2.5,
  honeypotEnabled: true,
  // Autofill Banner Controls (Edit or Remove)
  autofillBannerEnabled: true,
  autofillBannerText: 'Your order details have been automatically filled from your request. Please review and complete the remaining fields below.',
  // Email & Notification Configuration
  emailNotificationsEnabled: false,
  emailProvider: 'smtp', // 'smtp' or 'mailtrap_api'
  notificationRecipientEmail: '',
  // Standard SMTP Settings
  smtpHost: '',
  smtpPort: 587,
  smtpSecure: false,
  smtpUser: '',
  smtpPass: '',
  smtpFromEmail: '',
  smtpFromName: '',
  // Mailtrap API Settings
  mailtrapApiToken: '',
  mailtrapFromEmail: '',
  mailtrapFromName: '',
  // Form Dropdown Options & Field Labels
  transactionTypes: [
    { id: '1', value: 'Unknown Transaction', label: "I don't recognize this transaction" },
    { id: '2', value: 'Payment Issue', label: 'Payment issue' },
    { id: '3', value: 'Refund', label: 'Refund question' },
    { id: '4', value: 'Order', label: 'Order question' },
    { id: '5', value: 'Cancel Order', label: 'Cancel order' },
    { id: '6', value: 'Other', label: 'Other' }
  ],
  fieldLabels: {
    nameLabel: 'Full name',
    namePlaceholder: 'Enter your full name',
    emailLabel: 'Email address',
    emailPlaceholder: 'you@example.com',
    phoneLabel: 'Phone number',
    phonePlaceholder: 'Phone number',
    referenceLabel: 'Transaction reference',
    referencePlaceholder: 'Enter your transaction reference (optional)',
    transactionTypeLabel: 'Transaction type',
    transactionTypePlaceholder: 'Select transaction type',
    messageLabel: 'Additional information',
    messagePlaceholder: 'Tell us briefly what you need help with...',
    submitButtonText: 'Request a Callback'
  },
  countryCodes: [
    { code: '+1', name: 'US/CA (+1)' },
    { code: '+44', name: 'UK (+44)' },
    { code: '+61', name: 'AU (+61)' },
    { code: '+64', name: 'NZ (+64)' },
    { code: '+91', name: 'IN (+91)', isDefault: true },
    { code: '+65', name: 'SG (+65)' },
    { code: '+971', name: 'AE (+971)' },
    { code: '+49', name: 'DE (+49)' },
    { code: '+33', name: 'FR (+33)' },
    { code: '+81', name: 'JP (+81)' }
  ],
  // Mandatory vs Optional Field Controls
  fieldRules: {
    nameRequired: true,
    emailRequired: true,
    phoneRequired: true,
    referenceRequired: false,
    transactionTypeRequired: true,
    messageRequired: false
  },
  autoDetectCountry: true,
  defaultCountryCode: '+91'
};

// In-Memory store
let memorySettings = { ...DEFAULT_SETTINGS };
let memoryLeads = [
  {
    id: 'demo-lead-1',
    created_at: new Date(Date.now() - 3600000).toISOString(),
    name: 'Sarah Connor',
    email: 'sarah.connor@example.com',
    country: '+1',
    phone: '4155552671',
    reference: 'TXN-984210',
    transaction_type: 'Unknown Transaction',
    message: 'I see a charge of $49.99 that I did not authorize on my card.',
    client_ip: '198.51.100.42',
    status: 'new', // new, in_progress, contacted, resolved, spam
    notes: 'Urgent priority callback requested.'
  }
];
let memoryVisits = [];
let memoryPageviews = 0;
let memoryUniqueIps = new Set();

/**
 * ----------------------------------------------------
 * LOCAL FILE PERSISTENCE (Active when running locally)
 * ----------------------------------------------------
 */
const LOCAL_DATA_FILE = path.join(__dirname, '..', '..', '.local_storage.json');

function loadLocalFileStore() {
  try {
    if (fs.existsSync(LOCAL_DATA_FILE)) {
      const raw = fs.readFileSync(LOCAL_DATA_FILE, 'utf8');
      const data = JSON.parse(raw);
      if (data.settings) memorySettings = { ...DEFAULT_SETTINGS, ...data.settings };
      if (Array.isArray(data.leads)) memoryLeads = data.leads;
      if (Array.isArray(data.visits)) memoryVisits = data.visits;
      if (data.pageviews) memoryPageviews = data.pageviews;
      if (Array.isArray(data.uniqueIps)) memoryUniqueIps = new Set(data.uniqueIps);
    }
  } catch (e) {
    // ignore
  }
}

function saveLocalFileStore() {
  try {
    const payload = {
      settings: memorySettings,
      leads: memoryLeads,
      visits: memoryVisits.slice(0, 500),
      pageviews: memoryPageviews,
      uniqueIps: Array.from(memoryUniqueIps)
    };
    fs.writeFileSync(LOCAL_DATA_FILE, JSON.stringify(payload, null, 2), 'utf8');
  } catch (e) {
    // Read-only filesystem in Vercel lambda - safe ignore
  }
}

// Initial load for local development
loadLocalFileStore();

/**
 * ----------------------------------------------------
 * CLOUD PROVIDER CONFIGURATION CHECKS
 * ----------------------------------------------------
 */
function isUpstashConfigured() {
  return Boolean(
    process.env.UPSTASH_REDIS_REST_URL &&
    process.env.UPSTASH_REDIS_REST_TOKEN
  );
}

function isSupabaseConfigured() {
  return Boolean(
    process.env.SUPABASE_URL &&
    (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY)
  );
}

function getDbStatus() {
  if (isUpstashConfigured()) {
    return {
      connected: true,
      provider: 'upstash',
      providerName: 'Upstash Redis (Cloud KV)',
      isPersistent: true,
      tablesNeeded: false,
      message: 'Active cloud database with 100% persistent storage and zero table schema requirements.'
    };
  }
  if (isSupabaseConfigured()) {
    return {
      connected: true,
      provider: 'supabase',
      providerName: 'Supabase (PostgreSQL)',
      isPersistent: true,
      tablesNeeded: true,
      message: 'Active Supabase database. Make sure you executed schema.sql in Supabase SQL editor.'
    };
  }
  return {
    connected: false,
    provider: 'memory',
    providerName: 'Ephemeral In-Memory (Not Saved)',
    isPersistent: false,
    tablesNeeded: false,
    warning: 'No cloud database configured. On Vercel serverless, leads will be lost when lambdas cold start. Add UPSTASH_REDIS_REST_URL & UPSTASH_REDIS_REST_TOKEN in Vercel to save forever for free.'
  };
}

/**
 * ----------------------------------------------------
 * UPSTASH REDIS REST API CLIENT (Zero npm dependencies)
 * ----------------------------------------------------
 */
async function upstashExec(...args) {
  if (!isUpstashConfigured()) return null;
  const url = process.env.UPSTASH_REDIS_REST_URL.replace(/\/$/, '');
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(args)
    });

    if (!res.ok) {
      console.error('[UPSTASH ERROR]', res.status, await res.text());
      return null;
    }
    const data = await res.json();
    return data.result;
  } catch (err) {
    console.error('[UPSTASH FETCH FAILED]', err.message);
    return null;
  }
}

async function upstashPipeline(commands) {
  if (!isUpstashConfigured() || !commands || commands.length === 0) return null;
  const url = `${process.env.UPSTASH_REDIS_REST_URL.replace(/\/$/, '')}/pipeline`;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(commands)
    });

    if (!res.ok) {
      console.error('[UPSTASH PIPELINE ERROR]', res.status, await res.text());
      return null;
    }
    return await res.json();
  } catch (err) {
    console.error('[UPSTASH PIPELINE FETCH FAILED]', err.message);
    return null;
  }
}

/**
 * ----------------------------------------------------
 * SUPABASE REST API CLIENT
 * ----------------------------------------------------
 */
function getSupabaseHeaders() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;
  return {
    'apikey': key,
    'Authorization': `Bearer ${key}`,
    'Content-Type': 'application/json',
    'Prefer': 'return=representation'
  };
}

/**
 * ----------------------------------------------------
 * SETTINGS / CONTENT MANAGEMENT
 * ----------------------------------------------------
 */
async function getSettings() {
  // 1. Upstash Redis
  if (isUpstashConfigured()) {
    try {
      const raw = await upstashExec('GET', 'cb:settings');
      if (raw) {
        const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
        return { ...DEFAULT_SETTINGS, ...parsed };
      }
    } catch (e) {
      console.error('Error fetching settings from Upstash:', e);
    }
  }

  // 2. Supabase
  if (isSupabaseConfigured()) {
    try {
      const url = `${process.env.SUPABASE_URL.replace(/\/$/, '')}/rest/v1/callback_settings?select=*&limit=1`;
      const res = await fetch(url, { headers: getSupabaseHeaders() });
      if (res.ok) {
        const data = await res.json();
        if (data && data.length > 0) {
          return { ...DEFAULT_SETTINGS, ...data[0].config };
        }
      }
    } catch (err) {
      console.error('Error fetching settings from Supabase:', err);
    }
  }

  // 3. Fallback
  return { ...memorySettings };
}

async function saveSettings(newSettings) {
  const merged = { ...memorySettings, ...newSettings };
  memorySettings = merged;
  saveLocalFileStore();

  // 1. Upstash Redis
  if (isUpstashConfigured()) {
    try {
      await upstashExec('SET', 'cb:settings', JSON.stringify(merged));
    } catch (e) {
      console.error('Error saving settings to Upstash:', e);
    }
  }

  // 2. Supabase
  if (isSupabaseConfigured()) {
    try {
      const url = `${process.env.SUPABASE_URL.replace(/\/$/, '')}/rest/v1/callback_settings`;
      await fetch(url, {
        method: 'POST',
        headers: {
          ...getSupabaseHeaders(),
          'Prefer': 'resolution=merge-duplicates,return=representation'
        },
        body: JSON.stringify({
          id: 1,
          config: merged,
          updated_at: new Date().toISOString()
        })
      });
    } catch (err) {
      console.error('Error saving settings to Supabase:', err);
    }
  }

  return merged;
}

/**
 * ----------------------------------------------------
 * CALLBACK LEADS / SUBMISSIONS MANAGEMENT
 * ----------------------------------------------------
 */
async function getLeads(filterStatus = null, search = '') {
  // 1. Upstash Redis
  if (isUpstashConfigured()) {
    try {
      // Get all lead IDs
      const ids = await upstashExec('LRANGE', 'cb:leads:order', '0', '499');
      if (Array.isArray(ids) && ids.length > 0) {
        // Multi-get from hash
        const leadsRaw = await upstashExec('HMGET', 'cb:leads:data', ...ids);
        if (Array.isArray(leadsRaw)) {
          let list = leadsRaw
            .filter(Boolean)
            .map(item => (typeof item === 'string' ? JSON.parse(item) : item));

          if (filterStatus && filterStatus !== 'all') {
            list = list.filter(l => l.status === filterStatus);
          }
          if (search) {
            const q = search.toLowerCase();
            list = list.filter(l =>
              (l.name && l.name.toLowerCase().includes(q)) ||
              (l.email && l.email.toLowerCase().includes(q)) ||
              (l.phone && l.phone.toLowerCase().includes(q)) ||
              (l.reference && l.reference.toLowerCase().includes(q))
            );
          }
          return list;
        }
      } else {
        return [];
      }
    } catch (e) {
      console.error('Error fetching leads from Upstash:', e);
    }
  }

  // 2. Supabase
  if (isSupabaseConfigured()) {
    try {
      let url = `${process.env.SUPABASE_URL.replace(/\/$/, '')}/rest/v1/callback_leads?select=*&order=created_at.desc`;
      if (filterStatus && filterStatus !== 'all') {
        url += `&status=eq.${encodeURIComponent(filterStatus)}`;
      }
      if (search) {
        url += `&or=(name.ilike.*${encodeURIComponent(search)}*,email.ilike.*${encodeURIComponent(search)}*,phone.ilike.*${encodeURIComponent(search)}*,reference.ilike.*${encodeURIComponent(search)}*)`;
      }

      const res = await fetch(url, { headers: getSupabaseHeaders() });
      if (res.ok) {
        return await res.json();
      }
    } catch (err) {
      console.error('Error fetching leads from Supabase:', err);
    }
  }

  // 3. Fallback: in-memory
  let result = [...memoryLeads];
  if (filterStatus && filterStatus !== 'all') {
    result = result.filter(l => l.status === filterStatus);
  }
  if (search) {
    const q = search.toLowerCase();
    result = result.filter(l =>
      (l.name && l.name.toLowerCase().includes(q)) ||
      (l.email && l.email.toLowerCase().includes(q)) ||
      (l.phone && l.phone.toLowerCase().includes(q)) ||
      (l.reference && l.reference.toLowerCase().includes(q))
    );
  }
  return result;
}

async function addLead(leadData) {
  const now = new Date().toISOString();
  const newLead = {
    id: leadData.id || 'lead_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6),
    created_at: now,
    name: leadData.name,
    email: leadData.email,
    country: leadData.country || '+1',
    phone: leadData.phone,
    reference: leadData.reference || '',
    transaction_type: leadData.transaction_type || 'Other',
    message: leadData.message || '',
    client_ip: leadData.client_ip || '',
    duration_seconds: leadData.duration_seconds || null,
    user_agent: leadData.user_agent || '',
    status: 'new',
    notes: '',
    history: [
      { timestamp: now, action: 'Created', note: 'Customer submitted callback request form' }
    ]
  };

  // 1. Upstash Redis (100% persistent)
  if (isUpstashConfigured()) {
    try {
      await upstashPipeline([
        ['HSET', 'cb:leads:data', newLead.id, JSON.stringify(newLead)],
        ['LPUSH', 'cb:leads:order', newLead.id],
        ['LTRIM', 'cb:leads:order', '0', '999'] // preserve 1000 latest leads
      ]);
      return newLead;
    } catch (e) {
      console.error('Error adding lead to Upstash:', e);
    }
  }

  // 2. Supabase
  if (isSupabaseConfigured()) {
    try {
      const url = `${process.env.SUPABASE_URL.replace(/\/$/, '')}/rest/v1/callback_leads`;
      const res = await fetch(url, {
        method: 'POST',
        headers: getSupabaseHeaders(),
        body: JSON.stringify(newLead)
      });
      if (res.ok) {
        const inserted = await res.json();
        return (inserted && inserted[0]) || newLead;
      }
    } catch (err) {
      console.error('Error inserting lead into Supabase:', err);
    }
  }

  // 3. Fallback: Prepend in memory & save local file
  memoryLeads.unshift(newLead);
  saveLocalFileStore();
  return newLead;
}

async function updateLead(id, updates) {
  const now = new Date().toISOString();

  // 1. Upstash Redis
  if (isUpstashConfigured()) {
    try {
      const raw = await upstashExec('HGET', 'cb:leads:data', id);
      if (raw) {
        const lead = typeof raw === 'string' ? JSON.parse(raw) : raw;
        if (updates.status && lead.status !== updates.status) {
          lead.history = lead.history || [];
          lead.history.push({
            timestamp: now,
            action: 'Status Changed',
            note: `Status updated from "${lead.status}" to "${updates.status}"`
          });
          lead.status = updates.status;
        }
        if (typeof updates.notes === 'string') {
          lead.notes = updates.notes;
        }
        if (updates.noteAdded) {
          lead.history = lead.history || [];
          lead.history.push({
            timestamp: now,
            action: 'Note Added',
            note: updates.noteAdded
          });
        }
        await upstashExec('HSET', 'cb:leads:data', id, JSON.stringify(lead));
        return lead;
      }
    } catch (e) {
      console.error('Error updating lead in Upstash:', e);
    }
  }

  // 2. Supabase
  if (isSupabaseConfigured()) {
    try {
      const url = `${process.env.SUPABASE_URL.replace(/\/$/, '')}/rest/v1/callback_leads?id=eq.${encodeURIComponent(id)}`;
      const res = await fetch(url, {
        method: 'PATCH',
        headers: getSupabaseHeaders(),
        body: JSON.stringify(updates)
      });
      if (res.ok) {
        const updated = await res.json();
        return (updated && updated[0]) || updates;
      }
    } catch (err) {
      console.error('Error updating lead in Supabase:', err);
    }
  }

  // 3. Fallback: in-memory
  const idx = memoryLeads.findIndex(l => l.id === id);
  if (idx !== -1) {
    const currentLead = memoryLeads[idx];
    if (updates.status && currentLead.status !== updates.status) {
      updates.history = [
        ...(currentLead.history || []),
        { timestamp: now, action: 'Status Changed', note: `Status updated from "${currentLead.status}" to "${updates.status}"` }
      ];
    } else if (updates.noteAdded) {
      updates.history = [
        ...(currentLead.history || []),
        { timestamp: now, action: 'Note Added', note: updates.noteAdded }
      ];
      delete updates.noteAdded;
    }
    memoryLeads[idx] = { ...memoryLeads[idx], ...updates };
    saveLocalFileStore();
    return memoryLeads[idx];
  }

  return null;
}

async function deleteLead(id) {
  // 1. Upstash Redis
  if (isUpstashConfigured()) {
    try {
      await upstashPipeline([
        ['HDEL', 'cb:leads:data', id],
        ['LREM', 'cb:leads:order', '0', id]
      ]);
      return true;
    } catch (e) {
      console.error('Error deleting lead from Upstash:', e);
    }
  }

  // 2. Supabase
  if (isSupabaseConfigured()) {
    try {
      const url = `${process.env.SUPABASE_URL.replace(/\/$/, '')}/rest/v1/callback_leads?id=eq.${encodeURIComponent(id)}`;
      const res = await fetch(url, {
        method: 'DELETE',
        headers: getSupabaseHeaders()
      });
      return res.ok;
    } catch (err) {
      console.error('Error deleting lead from Supabase:', err);
    }
  }

  // 3. Fallback
  memoryLeads = memoryLeads.filter(l => l.id !== id);
  saveLocalFileStore();
  return true;
}

/**
 * ----------------------------------------------------
 * VISITOR ANALYTICS TRACKING & AGGREGATION
 * ----------------------------------------------------
 */
function parseUserAgentDetails(ua = '') {
  let device = 'Desktop';
  if (/ipad|tablet|(android(?!.*mobile))/i.test(ua)) {
    device = 'Tablet';
  } else if (/mobile|iphone|ipod|android|blackberry|mini|windows\sce|palm/i.test(ua)) {
    device = 'Mobile';
  }

  let browser = 'Other';
  if (/edg/i.test(ua)) browser = 'Edge';
  else if (/opr|opera/i.test(ua)) browser = 'Opera';
  else if (/chrome|crios/i.test(ua)) browser = 'Chrome';
  else if (/firefox|fxios/i.test(ua)) browser = 'Firefox';
  else if (/safari/i.test(ua)) browser = 'Safari';

  let os = 'Unknown';
  if (/iphone|ipad|ipod/i.test(ua)) os = 'iOS';
  else if (/android/i.test(ua)) os = 'Android';
  else if (/mac os x/i.test(ua)) os = 'macOS';
  else if (/windows nt/i.test(ua)) os = 'Windows';
  else if (/linux/i.test(ua)) os = 'Linux';

  return { device, browser, os };
}

async function recordVisitor(visitData) {
  const now = new Date();
  const todayKey = now.toISOString().split('T')[0]; // YYYY-MM-DD
  const uaDetails = parseUserAgentDetails(visitData.user_agent);

  const visitRecord = {
    id: 'vis_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
    client_ip: visitData.client_ip || '127.0.0.1',
    timestamp: now.toISOString(),
    today: todayKey,
    path: visitData.path || '/',
    referrer: visitData.referrer || 'Direct',
    screen: visitData.screen || '',
    device: uaDetails.device,
    browser: uaDetails.browser,
    os: uaDetails.os
  };

  // 1. Upstash Redis
  if (isUpstashConfigured()) {
    try {
      await upstashPipeline([
        ['INCR', 'cb:analytics:pageviews'],
        ['INCR', `cb:analytics:today:${todayKey}`],
        ['SADD', 'cb:analytics:unique_ips', visitRecord.client_ip],
        ['SADD', `cb:analytics:today_ips:${todayKey}`, visitRecord.client_ip],
        ['LPUSH', 'cb:analytics:visits', JSON.stringify(visitRecord)],
        ['LTRIM', 'cb:analytics:visits', '0', '499'] // preserve 500 recent visits
      ]);
      return visitRecord;
    } catch (e) {
      console.error('Error logging visit to Upstash:', e);
    }
  }

  // 2. Fallback in-memory & local file
  memoryPageviews += 1;
  memoryUniqueIps.add(visitRecord.client_ip);
  memoryVisits.unshift(visitRecord);
  if (memoryVisits.length > 500) memoryVisits = memoryVisits.slice(0, 500);
  saveLocalFileStore();

  return visitRecord;
}

async function getAnalyticsSummary() {
  const now = new Date();
  const todayKey = now.toISOString().split('T')[0];

  // 1. Upstash Redis
  if (isUpstashConfigured()) {
    try {
      const results = await upstashPipeline([
        ['GET', 'cb:analytics:pageviews'],
        ['SCARD', 'cb:analytics:unique_ips'],
        ['GET', `cb:analytics:today:${todayKey}`],
        ['SCARD', `cb:analytics:today_ips:${todayKey}`],
        ['LRANGE', 'cb:analytics:visits', '0', '99'], // top 100 recent
        ['LLEN', 'cb:leads:order'] // total leads
      ]);

      if (Array.isArray(results)) {
        const totalViews = parseInt(results[0]?.result || 0, 10);
        const uniqueVisitors = parseInt(results[1]?.result || 0, 10);
        const todayViews = parseInt(results[2]?.result || 0, 10);
        const todayUnique = parseInt(results[3]?.result || 0, 10);
        const rawVisits = results[4]?.result || [];
        const totalLeads = parseInt(results[5]?.result || 0, 10);

        const recentVisitors = (Array.isArray(rawVisits) ? rawVisits : [])
          .filter(Boolean)
          .map(v => (typeof v === 'string' ? JSON.parse(v) : v));

        // Aggregate Device & Browser breakdown
        const devices = { Desktop: 0, Mobile: 0, Tablet: 0 };
        const browsers = { Chrome: 0, Safari: 0, Firefox: 0, Edge: 0, Other: 0 };
        const referrers = {};

        recentVisitors.forEach(v => {
          if (devices[v.device] !== undefined) devices[v.device]++;
          else devices.Desktop++;

          if (browsers[v.browser] !== undefined) browsers[v.browser]++;
          else browsers.Other++;

          const refKey = v.referrer || 'Direct';
          referrers[refKey] = (referrers[refKey] || 0) + 1;
        });

        const conversionRate = uniqueVisitors > 0
          ? ((totalLeads / uniqueVisitors) * 100).toFixed(1)
          : '0.0';

        return {
          totalViews,
          uniqueVisitors,
          todayViews,
          todayUnique,
          totalLeads,
          conversionRate,
          devices,
          browsers,
          referrers,
          recentVisitors
        };
      }
    } catch (e) {
      console.error('Error fetching analytics from Upstash:', e);
    }
  }

  // 2. In-memory / local file fallback
  const totalViews = memoryPageviews;
  const uniqueVisitors = memoryUniqueIps.size;
  const todayVisits = memoryVisits.filter(v => v.today === todayKey);
  const todayViews = todayVisits.length;
  const todayUnique = new Set(todayVisits.map(v => v.client_ip)).size;
  const totalLeads = memoryLeads.length;

  const devices = { Desktop: 0, Mobile: 0, Tablet: 0 };
  const browsers = { Chrome: 0, Safari: 0, Firefox: 0, Edge: 0, Other: 0 };
  const referrers = {};

  memoryVisits.slice(0, 100).forEach(v => {
    if (devices[v.device] !== undefined) devices[v.device]++;
    else devices.Desktop++;

    if (browsers[v.browser] !== undefined) browsers[v.browser]++;
    else browsers.Other++;

    const refKey = v.referrer || 'Direct';
    referrers[refKey] = (referrers[refKey] || 0) + 1;
  });

  const conversionRate = uniqueVisitors > 0
    ? ((totalLeads / uniqueVisitors) * 100).toFixed(1)
    : '0.0';

  return {
    totalViews,
    uniqueVisitors,
    todayViews,
    todayUnique,
    totalLeads,
    conversionRate,
    devices,
    browsers,
    referrers,
    recentVisitors: memoryVisits.slice(0, 100)
  };
}

module.exports = {
  DEFAULT_SETTINGS,
  isUpstashConfigured,
  isSupabaseConfigured,
  getDbStatus,
  getSettings,
  saveSettings,
  getLeads,
  addLead,
  updateLead,
  deleteLead,
  recordVisitor,
  getAnalyticsSummary
};
