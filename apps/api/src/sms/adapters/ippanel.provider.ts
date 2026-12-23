import { Logger } from '@nestjs/common';
import { ConsoleSmsProvider } from './console.provider';
import type { SmsHealthResult, SmsProvider, SmsSendResult } from '../sms.types';

/**
 * IPPanel / KPanel (Edge) adapter — official docs:
 * https://ippanelcom.github.io/Edge-Document/ → "Send Pattern SMS"
 *
 *   POST https://edge.ippanel.com/v1/api/send
 *   Authorization: <API key>        (raw key, no "Bearer" prefix — per docs)
 *   { sending_type: "pattern", from_number, code: <pattern code>,
 *     recipients: ["+989..."], params: { <param>: <otp> } }
 *
 * Behavior without a pattern code (pending activation):
 *   NO request is made to any endpoint; sendOtp() delegates to the console
 *   adapter and logs a "pending activation" warning, so auth keeps working.
 *   Enabling real sending is a pure config change — SMS_PATTERN_CODE
 *   (+ SMS_SENDER, + SMS_PATTERN_PARAM matching the pattern's %variable%)
 *   — no code rewrite. Verified live against pattern type "otp".
 */
const BASE_URL = 'https://edge.ippanel.com/v1';
const REQUEST_TIMEOUT_MS = 15_000;

interface IpPanelResponse {
  data?: { message_outbox_ids?: number[] } | null;
  meta?: { status?: boolean; message?: string; message_code?: string };
}

function parseResponse(raw: string): IpPanelResponse | null {
  try {
    return JSON.parse(raw) as IpPanelResponse;
  } catch {
    return null;
  }
}

/**
 * The official Edge documentation specifies the API key directly in the
 * Authorization header (without a Bearer prefix and without transforming it).
 */
function authHeader(apiKey: string): string {
  return apiKey.trim();
}

/** `09XXXXXXXXX` (our normalized form) → E.164 `+989XXXXXXXXX` as required by the API. */
function toE164(phone: string): string {
  if (phone.startsWith('+')) return phone;
  if (phone.startsWith('0')) return `+98${phone.slice(1)}`;
  if (phone.startsWith('98')) return `+${phone}`;
  return `+98${phone}`;
}

export class IpPanelSmsProvider implements SmsProvider {
  readonly name = 'ippanel';
  private readonly logger = new Logger('Sms:ippanel');
  private readonly pending = new ConsoleSmsProvider();

  constructor(
    private readonly apiKey: string,
    private readonly patternCode?: string,
    /** Sender number in E.164 (e.g. +983000505) — required by the API in pattern mode. */
    private readonly fromNumber?: string,
    /** Placeholder key inside the pattern that carries the OTP (docs example: "code"). */
    private readonly patternParam: string = 'code',
  ) {}

  async sendOtp(to: string, code: string): Promise<SmsSendResult> {
    // Pending activation: no pattern code yet => no API call, no real SMS.
    if (!this.patternCode) {
      this.logger.warn(`SMS_PATTERN_CODE not set — pending activation, SMS NOT sent to ${to}`);
      return this.pending.sendOtp(to, code);
    }

    if (!this.fromNumber) {
      return {
        success: false,
        error: 'ippanel: SMS_SENDER (from_number) is required when SMS_PATTERN_CODE is set',
      };
    }

    try {
      const startedAt = Date.now();
      const res = await fetch(`${BASE_URL}/api/send`, {
        method: 'POST',
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        headers: {
          Authorization: authHeader(this.apiKey),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sending_type: 'pattern',
          from_number: this.fromNumber,
          code: this.patternCode,
          recipients: [toE164(to)],
          params: { [this.patternParam]: code },
        }),
      });

      // Production fetch always exposes text(); the json fallback keeps the
      // adapter easy to test with lightweight fetch mocks.
      const rawBody = typeof res.text === 'function'
        ? await res.text()
        : JSON.stringify(await (res as unknown as { json: () => Promise<unknown> }).json());
      const elapsedMs = Date.now() - startedAt;
      const responseHeaders = res.headers as Headers | undefined;
      const contentType = responseHeaders?.get?.('content-type') ?? 'unknown';
      const server = responseHeaders?.get?.('server') ?? 'unknown';
      const cfRay = responseHeaders?.get?.('cf-ray') ?? 'n/a';
      const body = parseResponse(rawBody);
      const meta = body?.meta;
      if (res.ok && meta?.status === true) {
        const outboxId = body?.data?.message_outbox_ids?.[0];
        this.logger.log(
          `pattern SMS accepted for ${to} (outbox ${outboxId ?? 'n/a'}, ${elapsedMs}ms, content-type=${contentType})`,
        );
        return { success: true, messageId: outboxId !== undefined ? String(outboxId) : undefined };
      }
      const providerDetail = meta?.message_code || meta?.message || rawBody.slice(0, 300);
      this.logger.error(
        `IPPanel rejected pattern SMS: status=${res.status} elapsed=${elapsedMs}ms content-type=${contentType} server=${server} cf-ray=${cfRay} detail=${providerDetail}`,
      );
      return {
        success: false,
        error: `ippanel status=${res.status} ${providerDetail}`.trim(),
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'ippanel request failed';
      this.logger.error(`IPPanel request failed before a response was received: ${message}`);
      return { success: false, error: message };
    }
  }

  async checkHealth(): Promise<SmsHealthResult> {
    const startedAt = Date.now();
    try {
      const res = await fetch(`${BASE_URL}/api/acl/auth/check_token`, {
        method: 'POST',
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        headers: {
          Authorization: authHeader(this.apiKey),
          'Content-Type': 'application/json',
        },
        body: '{}',
      });
      const elapsedMs = Date.now() - startedAt;
      const headers = res.headers as Headers | undefined;
      const contentType = headers?.get?.('content-type') ?? 'unknown';
      const server = headers?.get?.('server') ?? 'unknown';
      const requestId = headers?.get?.('x-request-id')
        ?? headers?.get?.('x-sid')
        ?? headers?.get?.('cf-ray')
        ?? undefined;

      const log = `IPPanel health check ${res.ok ? 'passed' : 'failed'}: status=${res.status} elapsed=${elapsedMs}ms content-type=${contentType} server=${server} request-id=${requestId ?? 'n/a'}`;
      if (res.ok) this.logger.log(log);
      else this.logger.error(log);
      return { healthy: res.ok, httpStatus: res.status, contentType, server, requestId, elapsedMs };
    } catch (err) {
      const elapsedMs = Date.now() - startedAt;
      const error = err instanceof Error ? err.message : 'ippanel health check failed';
      this.logger.error(`IPPanel health check failed before a response: elapsed=${elapsedMs}ms error=${error}`);
      return { healthy: false, elapsedMs, error };
    }
  }
}
