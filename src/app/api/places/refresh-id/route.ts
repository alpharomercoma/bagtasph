import { z } from "zod";
import {
  jsonError,
  rateLimitedResponse,
  requireApiKey,
  UpstreamError,
  upstreamErrorResponse,
} from "@/lib/server/google-fetch";
import { refreshPlaceIdUpstream } from "@/lib/server/places-upstream";
import { checkRateLimit } from "@/lib/server/rate-limit";

const BodySchema = z.object({ id: z.string().min(1) });

export async function POST(request: Request): Promise<Response> {
  const limit = checkRateLimit(request, "details");
  if (!limit.allowed) return rateLimitedResponse(limit.retryAfterSeconds);

  const apiKey = requireApiKey();
  if (!apiKey) return jsonError(500, "NO_API_KEY");

  const parsed = BodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError(400, "BAD_REQUEST");

  try {
    const { id } = await refreshPlaceIdUpstream(apiKey, parsed.data.id);
    return Response.json({ id });
  } catch (e) {
    if (e instanceof UpstreamError && e.code === "NOT_FOUND") {
      return Response.json({ status: "NOT_FOUND" });
    }
    return upstreamErrorResponse(e);
  }
}
