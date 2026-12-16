import crypto from 'node:crypto';

function jsonResponse(statusCode, payload, extraHeaders = {}) {
  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...extraHeaders,
    },
    body: JSON.stringify(payload),
  };
}

function getHeader(headers = {}, targetName) {
  const lowerTarget = targetName.toLowerCase();
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === lowerTarget) {
      return typeof value === 'string' ? value : '';
    }
  }
  return '';
}

function verifyAdminPassword(providedPassword, expectedPassword) {
  if (!providedPassword || !expectedPassword) return false;
  const providedHash = crypto.createHash('sha256').update(providedPassword, 'utf8').digest();
  const expectedHash = crypto.createHash('sha256').update(expectedPassword, 'utf8').digest();
  return crypto.timingSafeEqual(providedHash, expectedHash);
}

export const handler = async (event) => {
  if (event.httpMethod !== 'GET') {
    return jsonResponse(405, { error: 'Method not allowed.' }, { Allow: 'GET' });
  }

  const configuredPassword = (process.env.ADMIN_PASSWORD || '').trim();
  if (!configuredPassword) {
    console.error('[get-leads] ADMIN_PASSWORD is not configured.');
    return jsonResponse(503, { error: 'Admin access is not configured on the server.' });
  }

  const providedPassword = getHeader(event.headers, 'x-admin-password').trim();
  if (!verifyAdminPassword(providedPassword, configuredPassword)) {
    return jsonResponse(401, { error: 'Invalid admin password.' });
  }

  const supabaseUrl = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const supabaseServiceKey = (process.env.SUPABASE_SERVICE_KEY || '').trim();

  if (!supabaseUrl || !supabaseServiceKey || !supabaseUrl.startsWith('https://')) {
    console.error('[get-leads] Missing or invalid Supabase server configuration.');
    return jsonResponse(503, { error: 'Database connection is not configured.' });
  }

  try {
    const queryUrl =
      `${supabaseUrl}/rest/v1/leads` +
      '?select=id,created_at,name,phone,business,service,budget,message,status' +
      '&order=created_at.desc';

    const response = await fetch(queryUrl, {
      method: 'GET',
      headers: {
        apikey: supabaseServiceKey,
        Authorization: `Bearer ${supabaseServiceKey}`,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      console.error('[get-leads] Supabase query failed:', response.status, errText.slice(0, 300));
      return jsonResponse(502, { error: 'Failed to load leads from the database.' });
    }

    const leads = await response.json();
    return jsonResponse(200, { leads: Array.isArray(leads) ? leads : [] });
  } catch (error) {
    console.error('[get-leads] Network error:', error?.message || error);
    return jsonResponse(502, { error: 'Failed to load leads from the database.' });
  }
};
