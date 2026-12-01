// Geo-IP Country Code Detection Engine
// Supports Vercel, Netlify, Cloudflare, CloudFront proxy headers + ipwho.is fallback

const { getClientIp } = require('./security');

const COUNTRY_DIAL_MAP = {
  US: { dialCode: '+1', name: 'US (+1)' },
  CA: { dialCode: '+1', name: 'CA (+1)' },
  GB: { dialCode: '+44', name: 'UK (+44)' },
  AU: { dialCode: '+61', name: 'AU (+61)' },
  NZ: { dialCode: '+64', name: 'NZ (+64)' },
  IN: { dialCode: '+91', name: 'IN (+91)' },
  SG: { dialCode: '+65', name: 'SG (+65)' },
  AE: { dialCode: '+971', name: 'AE (+971)' },
  DE: { dialCode: '+49', name: 'DE (+49)' },
  FR: { dialCode: '+33', name: 'FR (+33)' },
  JP: { dialCode: '+81', name: 'JP (+81)' },
  SA: { dialCode: '+966', name: 'SA (+966)' },
  QA: { dialCode: '+974', name: 'QA (+974)' },
  KW: { dialCode: '+965', name: 'KW (+965)' },
  BH: { dialCode: '+973', name: 'BH (+973)' },
  OM: { dialCode: '+968', name: 'OM (+968)' },
  PK: { dialCode: '+92', name: 'PK (+92)' },
  BD: { dialCode: '+880', name: 'BD (+880)' },
  LK: { dialCode: '+94', name: 'LK (+94)' },
  NP: { dialCode: '+977', name: 'NP (+977)' },
  MY: { dialCode: '+60', name: 'MY (+60)' },
  ID: { dialCode: '+62', name: 'ID (+62)' },
  PH: { dialCode: '+63', name: 'PH (+63)' },
  TH: { dialCode: '+66', name: 'TH (+66)' },
  VN: { dialCode: '+84', name: 'VN (+84)' },
  KR: { dialCode: '+82', name: 'KR (+82)' },
  CN: { dialCode: '+86', name: 'CN (+86)' },
  HK: { dialCode: '+852', name: 'HK (+852)' },
  TW: { dialCode: '+886', name: 'TW (+886)' },
  IT: { dialCode: '+39', name: 'IT (+39)' },
  ES: { dialCode: '+34', name: 'ES (+34)' },
  NL: { dialCode: '+31', name: 'NL (+31)' },
  BE: { dialCode: '+32', name: 'BE (+32)' },
  CH: { dialCode: '+41', name: 'CH (+41)' },
  AT: { dialCode: '+43', name: 'AT (+43)' },
  SE: { dialCode: '+46', name: 'SE (+46)' },
  NO: { dialCode: '+47', name: 'NO (+47)' },
  DK: { dialCode: '+45', name: 'DK (+45)' },
  FI: { dialCode: '+358', name: 'FI (+358)' },
  IE: { dialCode: '+353', name: 'IE (+353)' },
  PT: { dialCode: '+351', name: 'PT (+351)' },
  PL: { dialCode: '+48', name: 'PL (+48)' },
  GR: { dialCode: '+30', name: 'GR (+30)' },
  CZ: { dialCode: '+420', name: 'CZ (+420)' },
  RO: { dialCode: '+40', name: 'RO (+40)' },
  HU: { dialCode: '+36', name: 'HU (+36)' },
  TR: { dialCode: '+90', name: 'TR (+90)' },
  IL: { dialCode: '+972', name: 'IL (+972)' },
  BR: { dialCode: '+55', name: 'BR (+55)' },
  MX: { dialCode: '+52', name: 'MX (+52)' },
  AR: { dialCode: '+54', name: 'AR (+54)' },
  CO: { dialCode: '+57', name: 'CO (+57)' },
  CL: { dialCode: '+56', name: 'CL (+56)' },
  ZA: { dialCode: '+27', name: 'ZA (+27)' },
  NG: { dialCode: '+234', name: 'NG (+234)' },
  KE: { dialCode: '+254', name: 'KE (+254)' },
  EG: { dialCode: '+20', name: 'EG (+20)' },
  UA: { dialCode: '+380', name: 'UA (+380)' },
  RU: { dialCode: '+7', name: 'RU (+7)' }
};

function cleanIp(rawIp) {
  if (!rawIp) return '';
  return String(rawIp).replace(/^::ffff:/, '').trim();
}

function isPrivateOrLocalIp(ip) {
  if (!ip) return true;
  if (ip === '127.0.0.1' || ip === '::1' || ip === '0.0.0.0' || ip === 'localhost') return true;
  if (ip.startsWith('10.') || ip.startsWith('192.168.') || ip.startsWith('169.254.')) return true;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(ip)) return true;
  if (ip.startsWith('fc') || ip.startsWith('fd') || ip.startsWith('fe80:')) return true;
  return false;
}

/**
 * Instant 0ms country detection from Vercel, Cloudflare, Netlify, or CloudFront headers
 */
function detectCountryFromHeaders(req) {
  const headers = req?.headers || {};

  // 1. Direct ISO country headers
  let isoCode =
    headers['x-vercel-ip-country'] ||
    headers['cf-ipcountry'] ||
    headers['x-country'] ||
    headers['cloudfront-viewer-country'] ||
    '';

  // 2. Netlify Edge / Geo header (base64 JSON: { country: { code: "IN" } })
  if (!isoCode && headers['x-nf-geo']) {
    try {
      const decoded = Buffer.from(String(headers['x-nf-geo']), 'base64').toString('utf8');
      const parsed = JSON.parse(decoded);
      if (parsed?.country?.code) {
        isoCode = parsed.country.code;
      }
    } catch (e) {
      // ignore invalid header
    }
  }

  isoCode = String(isoCode || '').trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(isoCode) || isoCode === 'XX' || isoCode === 'T1') {
    return null;
  }

  const mapped = COUNTRY_DIAL_MAP[isoCode];
  if (mapped) {
    return {
      countryCode: isoCode,
      dialCode: mapped.dialCode,
      name: mapped.name,
      source: 'proxy-header'
    };
  }

  return {
    countryCode: isoCode,
    dialCode: null,
    name: isoCode,
    source: 'proxy-header'
  };
}

/**
 * Full Geo-IP lookup (checks proxy headers first, then falls back to ipwho.is)
 */
async function detectCountryFromIp(req) {
  const headerResult = detectCountryFromHeaders(req);
  if (headerResult && headerResult.dialCode) {
    return {
      detected: true,
      ip: cleanIp(getClientIp(req)),
      ...headerResult
    };
  }

  const ip = cleanIp(getClientIp(req));
  if (isPrivateOrLocalIp(ip)) {
    return {
      detected: false,
      ip,
      countryCode: headerResult?.countryCode || null,
      dialCode: null,
      name: null,
      source: 'local-ip'
    };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1800);

    const res = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}`, {
      signal: controller.signal
    });
    clearTimeout(timer);

    if (res.ok) {
      const data = await res.json();
      if (data && data.success !== false && data.country_code) {
        const iso = String(data.country_code).toUpperCase();
        const callingCode = data.calling_code ? `+${String(data.calling_code).replace(/^\+/, '')}` : null;
        const mapped = COUNTRY_DIAL_MAP[iso];
        const dialCode = mapped?.dialCode || callingCode;

        if (dialCode) {
          return {
            detected: true,
            ip,
            countryCode: iso,
            dialCode,
            name: mapped?.name || `${iso} (${dialCode})`,
            source: 'ipwho.is'
          };
        }
      }
    }
  } catch (err) {
    // Silent fallback on timeout or network failure
  }

  return {
    detected: false,
    ip,
    countryCode: null,
    dialCode: null,
    name: null,
    source: 'fallback'
  };
}

module.exports = {
  COUNTRY_DIAL_MAP,
  detectCountryFromHeaders,
  detectCountryFromIp,
  isPrivateOrLocalIp
};
