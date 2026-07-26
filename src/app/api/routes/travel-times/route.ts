import { z } from "zod";
import {
  jsonError,
  rateLimitedResponse,
  requireApiKey,
  UpstreamError,
} from "@/lib/server/google-fetch";
import {
  computeRouteUpstream,
  type RouteResult,
  type TravelMode,
} from "@/lib/server/routes-upstream";
import { checkRateLimit } from "@/lib/server/rate-limit";

const LatLngSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

const BodySchema = z.object({
  origin: LatLngSchema,
  destination: LatLngSchema,
});

const MODES: { field: string; mode: TravelMode }[] = [
  { field: "drive", mode: "DRIVE" },
  { field: "walk", mode: "WALK" },
  // TWO_WHEELER is the expensive Enterprise SKU — its failure must never
  // break the cheap modes; the client falls back to a drive-derived estimate.
  { field: "twoWheeler", mode: "TWO_WHEELER" },
];

export async function POST(request: Request): Promise<Response> {
  const limit = checkRateLimit(request, "routes");
  if (!limit.allowed) return rateLimitedResponse(limit.retryAfterSeconds);

  const apiKey = requireApiKey();
  if (!apiKey) return jsonError(500, "NO_API_KEY");

  const parsed = BodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError(400, "BAD_REQUEST");
  const { origin, destination } = parsed.data;

  const body: Record<string, RouteResult | { error: string }> = {};
  await Promise.all(
    MODES.map(async ({ field, mode }) => {
      try {
        body[field] = await computeRouteUpstream(apiKey, origin, destination, mode);
      } catch (e) {
        body[field] = { error: e instanceof UpstreamError ? e.code : "UPSTREAM_ERROR" };
      }
    }),
  );
  return Response.json(body);
}
