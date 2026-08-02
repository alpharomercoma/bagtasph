import { z } from "zod";
import {
  jsonError,
  rateLimitedResponse,
  requireApiKey,
  upstreamErrorResponse,
} from "@/lib/server/google-fetch";
import { searchTextUpstream } from "@/lib/server/places-upstream";
import { checkRateLimit } from "@/lib/server/rate-limit";

const BodySchema = z.object({
  query: z.string().trim().min(2).max(120),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  radiusMeters: z.number().positive(),
});

export async function POST(request: Request): Promise<Response> {
  const limit = checkRateLimit(request, "search");
  if (!limit.allowed) return rateLimitedResponse(limit.retryAfterSeconds);

  const apiKey = requireApiKey();
  if (!apiKey) return jsonError(500, "NO_API_KEY");

  const parsed = BodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError(400, "BAD_REQUEST");
  const { query, lat, lng, radiusMeters } = parsed.data;

  try {
    const places = await searchTextUpstream(apiKey, {
      query,
      center: { lat, lng },
      radiusMeters: Math.min(Math.max(radiusMeters, 100), 50_000),
    });
    return Response.json({ places });
  } catch (e) {
    return upstreamErrorResponse(e);
  }
}
