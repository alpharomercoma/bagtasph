import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { SessionCache } from "@/lib/cache/session-cache";
import type { PlaceLite } from "@/lib/types";
import { getPlaceDetailsBatch, photoUrl, searchNearby } from "./places-client";
import { getTravelInfo, type TravelInfo } from "./routes-client";

const fetchMock = vi.fn();

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

const PLACE: PlaceLite = {
  id: "p1",
  name: "Kape Kalye",
  address: "QC",
  lat: 14.63,
  lng: 121.07,
  types: ["cafe"],
  googleMapsUri: "https://maps.google.com/?cid=1",
};

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockReset();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("searchNearby", () => {
  test("posts the search params and returns places", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ places: [PLACE] }));
    const places = await searchNearby({
      origin: { lat: 14.6, lng: 121 },
      radiusMeters: 5000,
      includedTypes: ["cafe"],
    });
    expect(places).toHaveLength(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe("/api/places/nearby");
    expect(JSON.parse(init.body)).toMatchObject({ lat: 14.6, radiusMeters: 5000 });
  });

  test("throws a typed error carrying the server code", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ code: "QUOTA" }, 429));
    await expect(
      searchNearby({ origin: { lat: 0, lng: 0 }, radiusMeters: 100, includedTypes: ["cafe"] }),
    ).rejects.toMatchObject({ code: "QUOTA" });
  });
});

describe("getPlaceDetailsBatch", () => {
  test("chunks requests to 10 ids per call and merges results", async () => {
    fetchMock.mockImplementation((_url: string, init: RequestInit) => {
      const { ids } = JSON.parse(String(init.body));
      const places = Object.fromEntries(ids.map((id: string) => [id, { ...PLACE, id }]));
      return Promise.resolve(jsonResponse({ places }));
    });
    const ids = Array.from({ length: 14 }, (_, i) => `id${i}`);
    const result = await getPlaceDetailsBatch(ids, new SessionCache());
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(result.size).toBe(14);
    expect((result.get("id3") as PlaceLite).name).toBe("Kape Kalye");
  });

  test("serves cached places without refetching, and does not cache errors", async () => {
    const cache = new SessionCache<PlaceLite>();
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ places: { p1: PLACE, gone: { error: "NOT_FOUND" } } }),
    );
    await getPlaceDetailsBatch(["p1", "gone"], cache);

    fetchMock.mockResolvedValueOnce(jsonResponse({ places: { gone: { error: "NOT_FOUND" } } }));
    const second = await getPlaceDetailsBatch(["p1", "gone"], cache);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    // second call only asked for the uncached error id
    expect(JSON.parse(fetchMock.mock.calls[1][1].body).ids).toEqual(["gone"]);
    expect((second.get("p1") as PlaceLite).id).toBe("p1");
  });
});

describe("photoUrl", () => {
  test("builds the proxy URL with encoded name and width", () => {
    expect(photoUrl("places/p1/photos/abc", 640)).toBe(
      "/api/places/photo?name=places%2Fp1%2Fphotos%2Fabc&maxWidthPx=640",
    );
  });
});

describe("getTravelInfo", () => {
  const ORIGIN = { lat: 14.6, lng: 121.0 };
  const DEST = { lat: 14.63, lng: 121.07 };

  test("returns real modes plus a derived bicycle estimate (÷14 km/h)", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        drive: { distanceKm: 7, durationMin: 21, warnings: [] },
        walk: { distanceKm: 6.5, durationMin: 85, warnings: ["beta"] },
        twoWheeler: { distanceKm: 7, durationMin: 17, warnings: [] },
      }),
    );
    const info: TravelInfo = await getTravelInfo(ORIGIN, DEST, "p1", new SessionCache());
    expect(info.drive).toMatchObject({ distanceKm: 7, durationMin: 21 });
    expect(info.twoWheeler?.estimated).toBeUndefined();
    expect(info.bicycle).toMatchObject({ estimated: true, durationMin: 30 }); // 7/14*60
    expect(info.warnings).toContain("beta");
  });

  test("falls back to drive×0.85 when TWO_WHEELER fails, flagged estimated", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        drive: { distanceKm: 7, durationMin: 20, warnings: [] },
        walk: { distanceKm: 6.5, durationMin: 85, warnings: [] },
        twoWheeler: { error: "QUOTA" },
      }),
    );
    const info = await getTravelInfo(ORIGIN, DEST, "p1", new SessionCache());
    expect(info.twoWheeler).toMatchObject({ durationMin: 17, estimated: true }); // 20×0.85
  });

  test("uses rough haversine estimates when every mode fails", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        drive: { error: "QUOTA" },
        walk: { error: "QUOTA" },
        twoWheeler: { error: "QUOTA" },
      }),
    );
    const info = await getTravelInfo(ORIGIN, DEST, "p1", new SessionCache());
    expect(info.drive?.rough).toBe(true);
    expect(info.walk?.rough).toBe(true);
    expect(info.bicycle?.estimated).toBe(true);
    expect(info.drive!.distanceKm).toBeGreaterThan(5);
  });

  test("session-caches by place: second call issues no fetch", async () => {
    const cache = new SessionCache<TravelInfo>();
    fetchMock.mockResolvedValue(
      jsonResponse({
        drive: { distanceKm: 7, durationMin: 21, warnings: [] },
        walk: { distanceKm: 6.5, durationMin: 85, warnings: [] },
        twoWheeler: { distanceKm: 7, durationMin: 17, warnings: [] },
      }),
    );
    await getTravelInfo(ORIGIN, DEST, "p1", cache);
    await getTravelInfo(ORIGIN, DEST, "p1", cache);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
