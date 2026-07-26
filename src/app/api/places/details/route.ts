import { z } from "zod";
import type { PlaceLite } from "@/lib/types";
import {
  jsonError,
  rateLimitedResponse,
  requireApiKey,
  UpstreamError,
} from "@/lib/server/google-fetch";
import { placeDetailsUpstream } from "@/lib/server/places-upstream";
import { checkRateLimit } from "@/lib/server/rate-limit";

const BodySchema = z.object({
  ids: z.array(z.string().min(1)).min(1).max(10),
});

export async function POST(request: Request): Promise<Response> {
  const limit = checkRateLimit(request, "details");
  if (!limit.allowed) return rateLimitedResponse(limit.retryAfterSeconds);

  const apiKey = requireApiKey();
  if (!apiKey) return jsonError(500, "NO_API_KEY");

  const parsed = BodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError(400, "BAD_REQUEST");

  const places: Record<string, PlaceLite | { error: string }> = {};
  await Promise.all(
    parsed.data.ids.map(async (id) => {
      try {
        places[id] = await placeDetailsUpstream(apiKey, id);
      } catch (e) {
        places[id] = { error: e instanceof UpstreamError ? e.code : "UPSTREAM_ERROR" };
      }
    }),
  );
  return Response.json({ places });
}
