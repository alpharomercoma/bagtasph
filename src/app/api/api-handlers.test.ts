import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { POST as nearbyPost } from "./places/nearby/route";
import { POST as detailsPost } from "./places/details/route";
import { GET as photoGet } from "./places/photo/route";
import { POST as travelTimesPost } from "./routes/travel-times/route";
import { NEARBY_FIELD_MASK, DETAILS_FIELD_MASK, ROUTES_FIELD_MASK } from "@/lib/server/field-masks";
import { DEFAULT_LIMITS, resetRateLimiter } from "@/lib/server/rate-limit";

const fetchMock = vi.fn();

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function post(url: string, body: unknown, ip = "9.9.9.9"): Request {
  return new Request(`http://localhost${url}`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": ip },
    body: JSON.stringify(body),
  });
}

const GOOGLE_PLACE = {
  id: "ChIJtest123",
  displayName: { text: "Kape Kalye", languageCode: "en" },
  formattedAddress: "123 Katipunan Ave, Quezon City",
  location: { latitude: 14.63, longitude: 121.07 },
  types: ["cafe", "food"],
  primaryType: "cafe",
  googleMapsUri: "https://maps.google.com/?cid=42",
  photos: [
    {
      name: "places/ChIJtest123/photos/abc",
      widthPx: 1200,
      heightPx: 800,
      authorAttributions: [{ displayName: "Juan", uri: "https://maps.google.com/juan" }],
    },
  ],
};

beforeEach(() => {
  vi.stubEnv("GOOGLE_MAPS_API_KEY", "test-key");
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockReset();
  resetRateLimiter();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("POST /api/places/nearby", () => {
  const validBody = {
    lat: 14.6,
    lng: 121.0,
    radiusMeters: 5000,
    includedTypes: ["cafe", "coffee_shop"],
  };

  test("proxies to Google with the exact Pro field mask and flattens results", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ places: [GOOGLE_PLACE] }));
    const res = await nearbyPost(post("/api/places/nearby", validBody));
    expect(res.status).toBe(200);

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toContain("places.googleapis.com/v1/places:searchNearby");
    expect(init.headers["X-Goog-FieldMask"]).toBe(NEARBY_FIELD_MASK);
    expect(init.headers["X-Goog-Api-Key"]).toBe("test-key");
    const upstreamBody = JSON.parse(init.body);
    expect(upstreamBody.maxResultCount).toBe(20);
    expect(upstreamBody.rankPreference).toBe("POPULARITY");

    const data = await res.json();
    expect(data.places).toHaveLength(1);
    expect(data.places[0]).toMatchObject({
      id: "ChIJtest123",
      name: "Kape Kalye",
      lat: 14.63,
      lng: 121.07,
      photoName: "places/ChIJtest123/photos/abc",
    });
    expect(data.places[0].photoAttributions).toEqual([
      { displayName: "Juan", uri: "https://maps.google.com/juan" },
    ]);
  });

  test("rejects place types outside the allowlist", async () => {
    const res = await nearbyPost(
      post("/api/places/nearby", { ...validBody, includedTypes: ["casino"] }),
    );
    expect(res.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("clamps radius into Google's valid range", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ places: [] }));
    await nearbyPost(post("/api/places/nearby", { ...validBody, radiusMeters: 999999 }));
    const upstreamBody = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(upstreamBody.locationRestriction.circle.radius).toBe(50000);
  });

  test("maps Google quota exhaustion to 429 QUOTA", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ error: { status: "RESOURCE_EXHAUSTED" } }, 429));
    const res = await nearbyPost(post("/api/places/nearby", validBody));
    expect(res.status).toBe(429);
    expect((await res.json()).code).toBe("QUOTA");
  });

  test("returns 500 with clear code when the API key is missing", async () => {
    vi.stubEnv("GOOGLE_MAPS_API_KEY", "");
    const res = await nearbyPost(post("/api/places/nearby", validBody));
    expect(res.status).toBe(500);
    expect((await res.json()).code).toBe("NO_API_KEY");
  });
});

describe("POST /api/places/details", () => {
  test("rejects more than 10 ids", async () => {
    const ids = Array.from({ length: 11 }, (_, i) => `id${i}`);
    const res = await detailsPost(post("/api/places/details", { ids }));
    expect(res.status).toBe(400);
  });

  test("returns partial success per place with the Essentials field mask", async () => {
    fetchMock.mockImplementation((url: string) =>
      String(url).includes("gone")
        ? Promise.resolve(jsonResponse({ error: { status: "NOT_FOUND" } }, 404))
        : Promise.resolve(jsonResponse(GOOGLE_PLACE)),
    );
    const res = await detailsPost(post("/api/places/details", { ids: ["ChIJtest123", "gone"] }));
    const data = await res.json();
    expect(data.places["ChIJtest123"].name).toBe("Kape Kalye");
    expect(data.places["gone"]).toEqual({ error: "NOT_FOUND" });
    expect(fetchMock.mock.calls[0][1].headers["X-Goog-FieldMask"]).toBe(DETAILS_FIELD_MASK);
  });
});

describe("GET /api/places/photo", () => {
  test("rejects malformed photo names", async () => {
    const res = await photoGet(
      new Request("http://localhost/api/places/photo?name=../../etc/passwd"),
    );
    expect(res.status).toBe(400);
  });

  test("redirects to the Google-hosted photo URI", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ photoUri: "https://lh3.googleusercontent.com/abc" }),
    );
    const res = await photoGet(
      new Request(
        "http://localhost/api/places/photo?name=places/ChIJtest123/photos/abc&maxWidthPx=800",
      ),
    );
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("https://lh3.googleusercontent.com/abc");
    expect(String(fetchMock.mock.calls[0][0])).toContain("skipHttpRedirect=true");
  });
});

describe("POST /api/routes/travel-times", () => {
  const body = {
    origin: { lat: 14.6, lng: 121.0 },
    destination: { lat: 14.63, lng: 121.07 },
  };

  test("fires DRIVE, WALK and TWO_WHEELER and returns per-mode metrics", async () => {
    fetchMock.mockImplementation((_url: string, init: RequestInit) => {
      const mode = JSON.parse(String(init.body)).travelMode;
      const seconds = { DRIVE: 600, WALK: 3600, TWO_WHEELER: 480 }[mode as string];
      return Promise.resolve(
        jsonResponse({
          routes: [{ duration: `${seconds}s`, distanceMeters: 5000, warnings: [] }],
        }),
      );
    });
    const res = await travelTimesPost(post("/api/routes/travel-times", body));
    const data = await res.json();
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[0][1].headers["X-Goog-FieldMask"]).toBe(ROUTES_FIELD_MASK);
    expect(data.drive).toMatchObject({ distanceKm: 5, durationMin: 10 });
    expect(data.walk.durationMin).toBe(60);
    expect(data.twoWheeler.durationMin).toBe(8);
  });

  test("a TWO_WHEELER quota failure does not break DRIVE and WALK", async () => {
    fetchMock.mockImplementation((_url: string, init: RequestInit) => {
      const mode = JSON.parse(String(init.body)).travelMode;
      if (mode === "TWO_WHEELER") {
        return Promise.resolve(jsonResponse({ error: { status: "RESOURCE_EXHAUSTED" } }, 429));
      }
      return Promise.resolve(
        jsonResponse({ routes: [{ duration: "600s", distanceMeters: 5000, warnings: [] }] }),
      );
    });
    const res = await travelTimesPost(post("/api/routes/travel-times", body));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.drive.durationMin).toBe(10);
    expect(data.twoWheeler).toEqual({ error: "QUOTA" });
  });

  test("an empty routes array maps to UNAVAILABLE", async () => {
    fetchMock.mockImplementation((_url: string, init: RequestInit) => {
      const mode = JSON.parse(String(init.body)).travelMode;
      if (mode === "WALK") return Promise.resolve(jsonResponse({ routes: [] }));
      return Promise.resolve(
        jsonResponse({ routes: [{ duration: "600s", distanceMeters: 5000, warnings: [] }] }),
      );
    });
    const res = await travelTimesPost(post("/api/routes/travel-times", body));
    const data = await res.json();
    expect(data.walk).toEqual({ error: "UNAVAILABLE" });
  });
});

describe("rate limiting", () => {
  test("returns 429 with Retry-After once the per-IP bucket is exhausted", async () => {
    fetchMock.mockImplementation(() => Promise.resolve(jsonResponse({ places: [] })));
    const body = { lat: 14.6, lng: 121, radiusMeters: 1000, includedTypes: ["cafe"] };
    let last: Response | undefined;
    for (let i = 0; i < DEFAULT_LIMITS.nearby.limit + 1; i++) {
      last = await nearbyPost(post("/api/places/nearby", body, "8.8.8.8"));
    }
    expect(last!.status).toBe(429);
    expect(last!.headers.get("retry-after")).toBeTruthy();
    expect((await last!.json()).code).toBe("RATE_LIMITED");
  });
});
