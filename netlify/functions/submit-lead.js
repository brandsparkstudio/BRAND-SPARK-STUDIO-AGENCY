import crypto from 'node:crypto';

const ALLOWED_SERVICES = new Set([
  'Social Media Management',
  'Website Development',
  'AI Ads Advertisement',
  'Not sure yet',
]);

const RECIPIENT_EMAIL = 'Brandsparkstudiovnb@gmail.com';
const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 5;
const MAX_BODY_BYTES = 16 * 1024;

// Best-effort in-memory rate limit store per warm function instance
const ipSubmissionLog = new Map();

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

function getClientIp(headers = {}) {
  const lower = Object.fromEntries(
    Object.entries(headers).map(([key, value]) => [key.toLowerCase(), value])
  );
  const direct =
    lower['x-nf-client-connection-ip'] ||
    lower['client-ip'] ||
    (lower['x-forwarded-for'] || '').split(',')[0].trim();
  return direct || 'unknown';
}

function isRateLimited(ip) {
  const now = Date.now();
  const cutoff = now - RATE_LIMIT_WINDOW_MS;

  // Periodic cleanup to avoid unbounded memory growth
  if (ipSubmissionLog.size > 500) {
    for (const [key, timestamps] of ipSubmissionLog.entries()) {
      const active = timestamps.filter((ts) => ts > cutoff);
      if (active.length === 0) {
        ipSubmissionLog.delete(key);
      } else {
        ipSubmissionLog.set(key, active);
      }
    }
  }

  const recent = (ipSubmissionLog.get(ip) || []).filter((ts) => ts > cutoff);
  if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
    ipSubmissionLog.set(ip, recent);
    return true;
  }

  recent.push(now);
  ipSubmissionLog.set(ip, recent);
  return false;
}

function isValidPhoneNumber(phoneRaw) {
  if (!phoneRaw || typeof phoneRaw !== 'string') return false;
  const trimmed = phoneRaw.trim();
  if (trimmed.length < 8 || trimmed.length > 25) return false;
  if (!/^\+?[\d\s\-()]+$/.test(trimmed)) return false;

  const digits = trimmed.replace(/\D/g, '');
  if (/^(\d)\1+$/.test(digits)) return false;

  // Indian mobile patterns: 10 digits starting 6-9, 0 + 10 digits, or 91 + 10 digits
  if (/^(?:91|0)?[6-9]\d{9}$/.test(digits)) {
    return true;
  }

  // International pattern: leading '+' with 8 to 15 digits (not starting with 0)
  if (trimmed.startsWith('+') && digits.length >= 8 && digits.length <= 15 && !digits.startsWith('0')) {
    return true;
  }

  return false;
}

function formatWhatsAppLink(phoneRaw) {
  let digits = String(phoneRaw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10 && /^[6-9]/.test(digits)) {
    digits = `91${digits}`;
  } else if (digits.length === 11 && digits.startsWith('0') && /^[6-9]/.test(digits.slice(1))) {
    digits = `91${digits.slice(1)}`;
  }
  return `https://wa.me/${digits}`;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizeString(value, maxLen) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

async function sendNotificationEmail(lead) {
  const resendApiKey = (process.env.RESEND_API_KEY || '').trim();
  if (!resendApiKey) {
    console.warn('[submit-lead] RESEND_API_KEY not configured; skipping email notification.');
    return;
  }

  const fromEmail =
    (process.env.RESEND_FROM_EMAIL || '').trim() ||
    'Brand Spark Studio <onboarding@resend.dev>';

  const waUrl = formatWhatsAppLink(lead.phone);
  const waButtonHtml = waUrl
    ? `<p style="margin:24px 0 0;"><a href="${escapeHtml(waUrl)}" style="display:inline-block;background:#f5b800;color:#0a0806;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:999px;">Chat on WhatsApp Now</a></p>`
    : '';

  const htmlBody = `
    <div style="font-family:Arial,sans-serif;background:#0a0806;color:#f5f2eb;padding:28px;border-radius:12px;max-width:600px;">
      <p style="margin:0 0 6px;color:#f5b800;font-size:12px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;">
        Brand Spark Studio &bull; New Lead
      </p>
      <h2 style="margin:0 0 18px;font-size:22px;color:#ffffff;">
        New Consultation Request from ${escapeHtml(lead.name)}
      </h2>
      <table style="width:100%;border-collapse:collapse;background:#14110e;border:1px solid #2e2618;border-radius:8px;">
        <tr>
          <td style="padding:10px 14px;color:#a8a29e;width:140px;border-bottom:1px solid #241e14;">Name</td>
          <td style="padding:10px 14px;color:#ffffff;font-weight:600;border-bottom:1px solid #241e14;">${escapeHtml(lead.name)}</td>
        </tr>
        <tr>
          <td style="padding:10px 14px;color:#a8a29e;border-bottom:1px solid #241e14;">Phone / WhatsApp</td>
          <td style="padding:10px 14px;color:#ffffff;font-weight:600;border-bottom:1px solid #241e14;">${escapeHtml(lead.phone)}</td>
        </tr>
        <tr>
          <td style="padding:10px 14px;color:#a8a29e;border-bottom:1px solid #241e14;">Business</td>
          <td style="padding:10px 14px;color:#ffffff;border-bottom:1px solid #241e14;">${escapeHtml(lead.business || 'Not provided')}</td>
        </tr>
        <tr>
          <td style="padding:10px 14px;color:#a8a29e;border-bottom:1px solid #241e14;">Service</td>
          <td style="padding:10px 14px;color:#f5b800;font-weight:600;border-bottom:1px solid #241e14;">${escapeHtml(lead.service)}</td>
        </tr>
        <tr>
          <td style="padding:10px 14px;color:#a8a29e;border-bottom:1px solid #241e14;">Budget</td>
          <td style="padding:10px 14px;color:#ffffff;border-bottom:1px solid #241e14;">${escapeHtml(lead.budget || 'Not specified')}</td>
        </tr>
        <tr>
          <td style="padding:10px 14px;color:#a8a29e;vertical-align:top;">Message</td>
          <td style="padding:10px 14px;color:#ffffff;white-space:pre-wrap;">${escapeHtml(lead.message || 'No message added')}</td>
        </tr>
      </table>
      ${waButtonHtml}
      <p style="margin:20px 0 0;color:#8c857b;font-size:12px;">
        Lead ID: ${escapeHtml(lead.id || 'Saved')} &bull; Status: New
      </p>
    </div>
  `;

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${resendApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: fromEmail,
      to: [RECIPIENT_EMAIL],
      subject: `New Lead: ${lead.name} — ${lead.service}`,
      html: htmlBody,
    }),
    signal: AbortSignal.timeout(8000),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    console.error('[submit-lead] Resend email error:', response.status, errText.slice(0, 300));
  }
}

export const handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return jsonResponse(405, { error: 'Method not allowed.' }, { Allow: 'POST' });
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

  // Silent honeypot rejection for automated spam bots
  const honeypot = typeof body.website === 'string' ? body.website.trim() : '';
  if (honeypot.length > 0) {
    return jsonResponse(200, { ok: true, message: 'Consultation request received.' });
  }

  const clientIp = getClientIp(event.headers);
  if (isRateLimited(clientIp)) {
    return jsonResponse(429, {
      error: 'Too many requests from your connection. Please try again later or message us on WhatsApp.',
    });
  }

  const name = normalizeString(body.name, 80);
  const phone = normalizeString(body.phone, 25);
  const business = normalizeString(body.business, 120);
  const service = normalizeString(body.service, 80);
  const budget = normalizeString(body.budget, 80);
  const message = normalizeString(body.message, 1000);

  if (name.length < 2) {
    return jsonResponse(400, { error: 'Please enter your name (at least 2 characters).' });
  }

  if (!isValidPhoneNumber(phone)) {
    return jsonResponse(400, {
      error: 'Please enter a valid Indian or international phone / WhatsApp number.',
    });
  }

  if (!ALLOWED_SERVICES.has(service)) {
    return jsonResponse(400, { error: 'Please select a valid service.' });
  }

  const supabaseUrl = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const supabaseServiceKey = (process.env.SUPABASE_SERVICE_KEY || '').trim();

  if (!supabaseUrl || !supabaseServiceKey || !supabaseUrl.startsWith('https://')) {
    console.error('[submit-lead] Missing or invalid Supabase server configuration.');
    return jsonResponse(503, {
      error: 'Service is temporarily unavailable. Please reach us directly on WhatsApp.',
    });
  }

  const leadId = crypto.randomUUID();
  const leadPayload = {
    id: leadId,
    name,
    phone,
    business,
    service,
    budget,
    message,
    status: 'New',
  };

  try {
    const dbResponse = await fetch(`${supabaseUrl}/rest/v1/leads`, {
      method: 'POST',
      headers: {
        apikey: supabaseServiceKey,
        Authorization: `Bearer ${supabaseServiceKey}`,
        'Content-Type': 'application/json',
        Prefer: 'return=representation',
      },
      body: JSON.stringify(leadPayload),
      signal: AbortSignal.timeout(8000),
    });

    if (!dbResponse.ok) {
      const dbErr = await dbResponse.text().catch(() => '');
      console.error('[submit-lead] Supabase insert failed:', dbResponse.status, dbErr.slice(0, 300));
      return jsonResponse(502, {
        error: 'Unable to save your consultation request right now. Please try again shortly.',
      });
    }
  } catch (error) {
    console.error('[submit-lead] Supabase network failure:', error?.message || error);
    return jsonResponse(502, {
      error: 'Unable to save your consultation request right now. Please try again shortly.',
    });
  }

  // Notification email is non-blocking for user success once the database save succeeds
  try {
    await sendNotificationEmail(leadPayload);
  } catch (emailError) {
    console.error('[submit-lead] Email notification failed:', emailError?.message || emailError);
  }

  return jsonResponse(200, {
    ok: true,
    id: leadId,
    message: 'Consultation request received.',
  });
};
