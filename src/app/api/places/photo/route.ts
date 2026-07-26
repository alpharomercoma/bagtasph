import {
  jsonError,
  rateLimitedResponse,
  requireApiKey,
  upstreamErrorResponse,
} from "@/lib/server/google-fetch";
import { photoUriUpstream } from "@/lib/server/places-upstream";
import { checkRateLimit } from "@/lib/server/rate-limit";

const PHOTO_NAME_PATTERN = /^places\/[^/]+\/photos\/[^/]+$/;

export async function GET(request: Request): Promise<Response> {
  const limit = checkRateLimit(request, "photo");
  if (!limit.allowed) return rateLimitedResponse(limit.retryAfterSeconds);

  const apiKey = requireApiKey();
  if (!apiKey) return jsonError(500, "NO_API_KEY");

  const url = new URL(request.url);
  const name = url.searchParams.get("name") ?? "";
  if (!PHOTO_NAME_PATTERN.test(name)) return jsonError(400, "BAD_PHOTO_NAME");

  const requestedWidth = Number.parseInt(url.searchParams.get("maxWidthPx") ?? "800", 10);
  const maxWidthPx = Math.min(Math.max(Number.isNaN(requestedWidth) ? 800 : requestedWidth, 80), 1600);

  try {
    const photoUri = await photoUriUpstream(apiKey, name, maxWidthPx);
    return new Response(null, {
      status: 302,
      headers: {
        location: photoUri,
        // Photo URIs expire — cache briefly in the browser only.
        "cache-control": "private, max-age=3600",
      },
    });
  } catch (e) {
    return upstreamErrorResponse(e);
  }
}
