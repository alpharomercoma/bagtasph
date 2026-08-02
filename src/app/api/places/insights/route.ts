import { z } from "zod";
import {
  jsonError,
  rateLimitedResponse,
  requireApiKey,
  upstreamErrorResponse,
} from "@/lib/server/google-fetch";
import { placeInsightsUpstream } from "@/lib/server/places-upstream";
import { checkRateLimit } from "@/lib/server/rate-limit";

const BodySchema = z.object({
  placeId: z.string().regex(/^[A-Za-z0-9_-]{10,300}$/),
});

export async function POST(request: Request): Promise<Response> {
  const limit = checkRateLimit(request, "insights");
  if (!limit.allowed) return rateLimitedResponse(limit.retryAfterSeconds);

  const apiKey = requireApiKey();
  if (!apiKey) return jsonError(500, "NO_API_KEY");

  const parsed = BodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError(400, "BAD_REQUEST");

  try {
    return Response.json(await placeInsightsUpstream(apiKey, parsed.data.placeId));
  } catch (e) {
    return upstreamErrorResponse(e);
  }
}
