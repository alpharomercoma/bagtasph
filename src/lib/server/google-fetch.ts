export type UpstreamErrorCode =
  | "QUOTA"
  | "UPSTREAM_DENIED"
  | "NOT_FOUND"
  | "UNAVAILABLE"
  | "TIMEOUT"
  | "UPSTREAM_ERROR";

export class UpstreamError extends Error {
  constructor(
    public code: UpstreamErrorCode,
    public status: number,
  ) {
    super(code);
  }
}

const TIMEOUT_MS = 8_000;

function timeoutSignal(): AbortSignal | undefined {
  return typeof AbortSignal !== "undefined" && "timeout" in AbortSignal
    ? AbortSignal.timeout(TIMEOUT_MS)
    : undefined;
}

export async function googleFetch<T>(url: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { ...init, signal: timeoutSignal() });
  } catch (e) {
    if (e instanceof DOMException && e.name === "TimeoutError") {
      throw new UpstreamError("TIMEOUT", 504);
    }
    throw new UpstreamError("UPSTREAM_ERROR", 502);
  }
  if (!res.ok) {
    if (res.status === 429) throw new UpstreamError("QUOTA", 429);
    if (res.status === 403) throw new UpstreamError("UPSTREAM_DENIED", 502);
    if (res.status === 404) throw new UpstreamError("NOT_FOUND", 404);
    throw new UpstreamError("UPSTREAM_ERROR", 502);
  }
  return (await res.json()) as T;
}

export function jsonError(status: number, code: string, extra?: Record<string, string>): Response {
  return new Response(JSON.stringify({ code }), {
    status,
    headers: { "content-type": "application/json", ...extra },
  });
}

export function upstreamErrorResponse(e: unknown): Response {
  if (e instanceof UpstreamError) return jsonError(e.status, e.code);
  return jsonError(502, "UPSTREAM_ERROR");
}

export function requireApiKey(): string | undefined {
  return process.env.GOOGLE_MAPS_API_KEY || undefined;
}

export function rateLimitedResponse(retryAfterSeconds = 60): Response {
  return jsonError(429, "RATE_LIMITED", { "retry-after": String(retryAfterSeconds) });
}
