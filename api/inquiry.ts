import {
  SCOPES,
  validateInquiryPayload,
  type InquiryField,
} from '../src/inquiry/validation';

interface ServerlessRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
  socket?: { remoteAddress?: string };
  on?: (event: string, listener: (chunk: unknown) => void) => void;
}

interface ServerlessResponse {
  status: (code: number) => ServerlessResponse;
  setHeader: (name: string, value: string) => void;
  json: (body: unknown) => void;
  end?: () => void;
}

interface ValidatedInquiry {
  scopes: string[];
  budget: string;
  name: string;
  email: string;
  timeline: string;
  brief: string;
  honeypot: string;
}

/**
 * NOTE ON RATE LIMITING:
 * Uses an in-memory per-IP sliding window (`RATE_LIMIT_MAX` submissions per `RATE_LIMIT_WINDOW_MS`).
 * Because Vercel Serverless Functions can scale across cold/ephemeral instances, back this check with
 * Vercel KV or Upstash Redis (`@upstash/ratelimit`) before high-volume production traffic.
 */
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT_MAX = 5;
const rateBuckets = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const prev = rateBuckets.get(ip) ?? [];
  const recent = prev.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
  if (recent.length >= RATE_LIMIT_MAX) {
    rateBuckets.set(ip, recent);
    return true;
  }
  recent.push(now);
  rateBuckets.set(ip, recent);
  return false;
}

function getClientIp(req: ServerlessRequest): string {
  const forwarded = req.headers['x-forwarded-for'];
  const raw = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  if (raw) {
    return raw.split(',')[0].trim() || 'unknown';
  }
  const realIp = req.headers['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim()) return realIp.trim();
  return req.socket?.remoteAddress || 'unknown';
}

async function readJsonBody(req: ServerlessRequest): Promise<Record<string, unknown> | null> {
  if (req.body && typeof req.body === 'object') {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body) as Record<string, unknown>;
    } catch {
      return null;
    }
  }
  if (typeof req.on !== 'function') return null;

  return new Promise((resolve) => {
    let raw = '';
    req.on?.('data', (chunk: unknown) => {
      raw += String(chunk);
      if (raw.length > 32_768) {
        resolve(null);
      }
    });
    req.on?.('end', () => {
      try {
        resolve(raw ? (JSON.parse(raw) as Record<string, unknown>) : null);
      } catch {
        resolve(null);
      }
    });
    req.on?.('error', () => resolve(null));
  });
}

function validateServerPayload(raw: Record<string, unknown>): {
  data: ValidatedInquiry;
  errors: Partial<Record<InquiryField, string>>;
} {
  const scopesRaw = Array.isArray(raw.scopes) ? raw.scopes : [];
  const scopes = scopesRaw.filter(
    (s): s is string => typeof s === 'string' && (SCOPES as readonly string[]).includes(s)
  );
  const budget = typeof raw.budget === 'string' ? raw.budget : '';
  const name = typeof raw.name === 'string' ? raw.name.trim() : '';
  const email = typeof raw.email === 'string' ? raw.email.trim() : '';
  const timeline = typeof raw.timeline === 'string' ? raw.timeline.trim() : '';
  const brief = typeof raw.brief === 'string' ? raw.brief.trim() : '';
  const honeypot =
    typeof raw._gotcha === 'string'
      ? raw._gotcha.trim()
      : typeof raw.website === 'string'
        ? raw.website.trim()
        : '';

  const errors = validateInquiryPayload({ scopes, budget, name, email, timeline, brief });

  return {
    data: { scopes, budget, name, email, timeline, brief, honeypot },
    errors,
  };
}

function capText(text: string, maxLen: number): string {
  return text.length > maxLen ? `${text.slice(0, maxLen - 1)}…` : text;
}

export default async function handler(req: ServerlessRequest, res: ServerlessResponse) {
  if (req.method === 'OPTIONS') {
    res.setHeader('Allow', 'POST, OPTIONS');
    res.status(204);
    res.end?.();
    return;
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS');
    res.status(405).json({ ok: false, error: 'Method not allowed.' });
    return;
  }

  const clientIp = getClientIp(req);
  if (isRateLimited(clientIp)) {
    res.setHeader('Retry-After', '600');
    res.status(429).json({
      ok: false,
      error: 'Too many submissions received. Please try again in a few minutes.',
    });
    return;
  }

  const rawBody = await readJsonBody(req);
  if (!rawBody) {
    res.status(400).json({ ok: false, error: 'Invalid JSON request body.' });
    return;
  }

  const { data, errors } = validateServerPayload(rawBody);

  // Silent honeypot discard: bots receive 200 OK without triggering webhook notifications
  if (data.honeypot.length > 0) {
    res.status(200).json({ ok: true });
    return;
  }

  if (Object.keys(errors).length > 0) {
    res.status(400).json({
      ok: false,
      error: 'Please check the highlighted form fields.',
      fields: errors,
    });
    return;
  }

  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
  const webhookUrl = env?.DISCORD_WEBHOOK_URL;
  if (!webhookUrl) {
    res.status(500).json({
      ok: false,
      error: 'Inquiry relay is not configured.',
    });
    return;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);

  try {
    const embed = {
      title: 'New Project Inquiry',
      color: 0xededed,
      fields: [
        { name: 'Name', value: capText(data.name, 256), inline: true },
        { name: 'Work Email', value: capText(data.email, 256), inline: true },
        { name: 'Budget Tier', value: capText(data.budget, 256), inline: true },
        { name: 'Scope', value: capText(data.scopes.join(', '), 512), inline: false },
        {
          name: 'Timeline',
          value: capText(data.timeline || 'Not specified', 256),
          inline: false,
        },
        { name: 'Project Brief & URLs', value: capText(data.brief, 1024), inline: false },
      ],
      timestamp: new Date().toISOString(),
    };

    const discordRes = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        allowed_mentions: { parse: [] },
        embeds: [embed],
      }),
      signal: controller.signal,
    });

    if (!discordRes.ok) {
      res.status(502).json({
        ok: false,
        error: 'Unable to relay project brief at the moment.',
      });
      return;
    }

    res.status(200).json({ ok: true });
  } catch {
    res.status(504).json({
      ok: false,
      error: 'Upstream relay timed out.',
    });
  } finally {
    clearTimeout(timeoutId);
  }
}
