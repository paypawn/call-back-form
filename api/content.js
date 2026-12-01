// API: Form Content and Branding Configuration
const { getSettings, saveSettings, getDbStatus } = require('./lib/db');
const { requireAdminAuth } = require('./lib/auth-helper');
const { detectCountryFromHeaders } = require('./lib/geo');

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  // GET: Public fetch of form configuration (safe fields only)
  if (req.method === 'GET') {
    const settings = await getSettings();

    // Redact private secrets for public view
    const safePublicSettings = {
      brandName: settings.brandName,
      logoType: settings.logoType,
      logoText: settings.logoText,
      logoBgColor: settings.logoBgColor,
      logoTextColor: settings.logoTextColor,
      logoImageUrl: settings.logoImageUrl,
      themeColor: settings.themeColor,
      pageTitle: settings.pageTitle,
      headerTitle: settings.headerTitle,
      headerSubtitle: settings.headerSubtitle,
      infoBoxTitle: settings.infoBoxTitle,
      infoBoxText: settings.infoBoxText,
      successTitle: settings.successTitle,
      successMessage: settings.successMessage,
      securityNote: settings.securityNote,
      footerText: settings.footerText,
      turnstileSiteKey: settings.turnstileSiteKey || '',
      minSubmissionSeconds: settings.minSubmissionSeconds || 2.5,
      // Autofill Banner controls
      autofillBannerEnabled: settings.autofillBannerEnabled !== false,
      autofillBannerText: settings.autofillBannerText || 'Your order details have been automatically filled from your request. Please review and complete the remaining fields below.',
      transactionTypes: settings.transactionTypes || [],
      fieldLabels: settings.fieldLabels || {},
      countryCodes: settings.countryCodes || [],
      fieldRules: settings.fieldRules || {
        nameRequired: true,
        emailRequired: true,
        phoneRequired: true,
        referenceRequired: false,
        transactionTypeRequired: true,
        messageRequired: false
      },
      autoDetectCountry: settings.autoDetectCountry !== false,
      defaultCountryCode: settings.defaultCountryCode || '+91'
    };

    if (safePublicSettings.autoDetectCountry) {
      const headerGeo = detectCountryFromHeaders(req);
      if (headerGeo && headerGeo.dialCode) {
        safePublicSettings.detectedCountry = headerGeo;
      }
    }

    // If admin is requesting with token, include full admin fields & database status
    const authHeader = req.headers['authorization'];
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const { verifySessionToken } = require('./lib/auth-helper');
      const session = verifySessionToken(authHeader.substring(7));
      if (session) {
        return res.status(200).json({
          settings,
          dbStatus: getDbStatus()
        });
      }
    }

    return res.status(200).json({ settings: safePublicSettings });
  }

  // POST or PUT: Update form settings (Requires Admin Authentication)
  if (req.method === 'POST' || req.method === 'PUT') {
    const session = requireAdminAuth(req, res);
    if (!session) return; // 401 already sent by requireAdminAuth

    let body = req.body;
    if (typeof body === 'string') {
      try {
        body = JSON.parse(body);
      } catch (e) {
        body = {};
      }
    }
    body = body || {};

    const updated = await saveSettings(body);
    return res.status(200).json({
      success: true,
      message: 'Form settings and content updated successfully',
      settings: updated,
      dbStatus: getDbStatus()
    });
  }

  return res.status(405).json({ error: 'Method not allowed' });
};
