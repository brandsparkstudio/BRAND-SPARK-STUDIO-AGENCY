import crypto from 'node:crypto';

const ALLOWED_STATUSES = new Set(['New', 'Contacted', 'Won', 'Lost']);
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_BODY_BYTES = 4 * 1024;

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
  if (event.httpMethod !== 'PATCH' && event.httpMethod !== 'POST') {
    return jsonResponse(405, { error: 'Method not allowed.' }, { Allow: 'PATCH, POST' });
  }

  const configuredPassword = (process.env.ADMIN_PASSWORD || '').trim();
  if (!configuredPassword) {
    console.error('[update-lead] ADMIN_PASSWORD is not configured.');
    return jsonResponse(503, { error: 'Admin access is not configured on the server.' });
  }

  const providedPassword = getHeader(event.headers, 'x-admin-password').trim();
  if (!verifyAdminPassword(providedPassword, configuredPassword)) {
    return jsonResponse(401, { error: 'Invalid admin password.' });
  }

  if (event.body && Buffer.byteLength(event.body, 'utf8') > MAX_BODY_BYTES) {
    return jsonResponse(413, { error: 'Request payload is too large.' });
  }

  let body;
  try {
    const rawBody = event.isBase64Encoded
      ? Buffer.from(event.body || '', 'base64').toString('utf8')
      : event.body || '';
    body = JSON.parse(rawBody);
  } catch {
    return jsonResponse(400, { error: 'Invalid JSON request body.' });
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return jsonResponse(400, { error: 'Invalid request payload.' });
  }

  const id = typeof body.id === 'string' ? body.id.trim() : '';
  const status = typeof body.status === 'string' ? body.status.trim() : '';

  if (!UUID_PATTERN.test(id)) {
    return jsonResponse(400, { error: 'Invalid lead identifier.' });
  }

  if (!ALLOWED_STATUSES.has(status)) {
    return jsonResponse(400, { error: 'Invalid lead status.' });
  }

  const supabaseUrl = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const supabaseServiceKey = (process.env.SUPABASE_SERVICE_KEY || '').trim();

  if (!supabaseUrl || !supabaseServiceKey || !supabaseUrl.startsWith('https://')) {
    console.error('[update-lead] Missing or invalid Supabase server configuration.');
    return jsonResponse(503, { error: 'Database connection is not configured.' });
  }

  try {
    const response = await fetch(
      `${supabaseUrl}/rest/v1/leads?id=eq.${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        headers: {
          apikey: supabaseServiceKey,
          Authorization: `Bearer ${supabaseServiceKey}`,
          'Content-Type': 'application/json',
          Prefer: 'return=representation',
        },
        body: JSON.stringify({ status }),
        signal: AbortSignal.timeout(8000),
      }
    );

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      console.error('[update-lead] Supabase patch failed:', response.status, errText.slice(0, 300));
      return jsonResponse(502, { error: 'Failed to update lead status.' });
    }

    const updatedRows = await response.json();
    if (!Array.isArray(updatedRows) || updatedRows.length === 0) {
      return jsonResponse(404, { error: 'Lead not found.' });
    }

    return jsonResponse(200, { ok: true, lead: updatedRows[0] });
  } catch (error) {
    console.error('[update-lead] Network error:', error?.message || error);
    return jsonResponse(502, { error: 'Failed to update lead status.' });
  }
};
