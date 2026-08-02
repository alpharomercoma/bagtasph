import { z } from "zod";
import { ALL_INCLUDED_TYPES } from "@/lib/deck/categories";
import {
  jsonError,
  rateLimitedResponse,
  requireApiKey,
  upstreamErrorResponse,
} from "@/lib/server/google-fetch";
import { searchNearbyUpstream } from "@/lib/server/places-upstream";
import { checkRateLimit } from "@/lib/server/rate-limit";

const BodySchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  radiusMeters: z.number().positive(),
  includedTypes: z.array(z.string()).min(1).max(50),
  rank: z.enum(["POPULARITY", "DISTANCE"]).optional(),
});

const ALLOWED_TYPES = new Set(ALL_INCLUDED_TYPES);

export async function POST(request: Request): Promise<Response> {
  const limit = checkRateLimit(request, "nearby");
  if (!limit.allowed) return rateLimitedResponse(limit.retryAfterSeconds);

  const apiKey = requireApiKey();
  if (!apiKey) return jsonError(500, "NO_API_KEY");

  const parsed = BodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError(400, "BAD_REQUEST");
  const { lat, lng, radiusMeters, includedTypes, rank } = parsed.data;

  if (!includedTypes.every((t) => ALLOWED_TYPES.has(t))) {
    return jsonError(400, "UNSUPPORTED_TYPE");
  }

  try {
    const places = await searchNearbyUpstream(apiKey, {
      center: { lat, lng },
      radiusMeters: Math.min(Math.max(radiusMeters, 100), 50_000),
      includedTypes,
      rank,
    });
    return Response.json({ places });
  } catch (e) {
    return upstreamErrorResponse(e);
  }
}
