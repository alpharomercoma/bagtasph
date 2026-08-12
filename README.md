# Bagtas 🛺

**Your city, one swipe at a time.** *Ma-bored ka? Mag-bagtas ka.*

Bagtas (Tagalog: a trail through rough country; to journey across it) is an open-source, no-sign-in, **local-first** web app for discovering interesting places near you in the Philippines. It shows nearby spots as a Tinder-style deck:

- **Swipe right** → *Gusto ko!* Save it to your **Pupuntahan** (want to go) list
- **Swipe left** → *Hindi.* Pass, don't show again
- **Swipe up** → *Napuntahan na!* Mark it as visited
- **Swipe down** → *Balikan ko!* Bookmark it to look at later

Every card shows the distance plus travel time by **foot 🚶, bicycle 🚲, motorcycle 🏍️, and car 🚗**, and estimated fares for **Angkas / JoyRide / Move It** (moto-taxi) and **Grab / InDrive** (car) computed from published **LTFRB fare matrices**.

All your data — swipes, lists, notes — lives in **your browser** (IndexedDB). No accounts, no server database, no tracking. Drag, buttons, or keyboard (`←` `→` `↑` `↓`, `u` to undo) all work.

## Features

- 📍 Uses your location (or a manual city pick — Manila, QC, Makati, BGC, Cebu, CDO, Davao, Baguio, Iloilo…)
- 🎛️ Filters: max distance (1–50 km) and category groups (cafés, food, malls, arcades, parks, museums, sights, nightlife, movies, wellness, books) — always visible in a rail on desktop, one tap away in a sheet on mobile
- 🔎 Free-text deck search ("silog", "karaoke", "board game cafe") powered by Google Text Search, following Google's own pagination so results go past the API's 20-per-page cap
- 🕸️ Category browsing uses a 6-tier grid/sector search (Google's documented workaround for the Nearby Search 20-result cap) so refills keep surfacing new places instead of exhausting after 20
- ⭐ Desktop shows live Google ratings & reviews for the top card while you swipe
- 🧾 Fare estimates as ranges (base → surge-capped), from a versioned, community-updatable [fare config](src/config/fares/fare-config.v1.json)
- 📚 Lists page with per-verdict tabs, "open in Google Maps" links, move/remove actions
- 💾 Export/import your data as JSON; clear everything anytime
- 📲 Installable PWA; single-column + bottom nav on mobile, sidebar + deck + live place-detail panel on desktop
- 🎨 "Sea teal" 60/30/10 design in light and dark (follows your system, toggle in Settings); every color pair is WCAG AA-checked by an automated contrast gate in CI

## Self-hosting

You need a Google Maps Platform API key with **Places API (New)** and **Routes API** enabled.

```bash
git clone <this repo> && cd bagtasph
npm install
cp .env.example .env.local     # put your key in GOOGLE_MAPS_API_KEY
npm run dev                    # http://localhost:3000
```

The key stays server-side: the browser talks only to Next.js route handlers that proxy Google with **hard-coded field masks** (so nobody can trigger expensive SKUs through your key) and per-IP rate limits.

### Quota & cost notes (free tier, as of mid-2026)

| What | Google SKU | Free/month | Used when |
|---|---|---|---|
| Deck search | Nearby Search Pro ($32/1k) | 5,000 | one call per enabled category per deck build |
| Travel times (car, walk) | Compute Routes Essentials ($5/1k) | 10,000 | 2 calls per top card (session-cached) |
| Travel times (motorcycle) | Compute Routes Enterprise ($15/1k) | 1,000 | 1 call per top card; falls back to drive×0.85 when exhausted |
| Card photos | Place Details Photos ($7/1k) | 1,000 | 1 per card viewed |
| Lists rehydration | Place Details Essentials ($5/1k) | 10,000 | batched, session-cached |
| Text search deck | Text Search Pro ($32/1k) | 5,000 | one call per search |
| Ratings & reviews | Place Details Enterprise + Atmosphere ($40/1k) | 1,000 | top card on desktop only, session-cached |

Fine for personal or small-group use. Bicycle routing isn't available in the PH, so bike times are always local estimates (labeled "est.").

### Spend guardrails

The app's own defences — server-side key, hard-coded field masks, schema validation, a place-type allowlist, per-IP rate limits — shape traffic. **None of them is a spend ceiling.** The limiter in `src/lib/server/rate-limit.ts` is in-memory: on serverless every concurrent instance keeps its own counters and every cold start wipes them, so "30/min" really means "30 per instance per lifetime", and rotating IPs walk straight past it. Once a request is upstream, only Google can stop it.

So the ceiling lives in Google Cloud, and `scripts/gcp-guardrails.sh` sets it:

```bash
./scripts/gcp-guardrails.sh status                 # what's capped right now
./scripts/gcp-guardrails.sh apply --dry-run        # validate against Google, change nothing
./scripts/gcp-guardrails.sh apply                  # quota caps + key restriction + budget
./scripts/gcp-guardrails.sh restore                # lift the caps again
```

Needs the `gcloud` CLI, signed in as someone with Owner or Quota Administrator on the project. It is idempotent — re-running it is how you verify it.

Three layers, doing three different jobs:

| Layer | What it does | Stops spend? |
|---|---|---|
| Quota caps (per day + per minute) | Google returns 429 past the cap and stops billing | **Yes — the only thing that does** |
| API key restriction | Key authorises 2 services instead of 35, so a leak can't reach expensive unrelated SKUs | No, limits blast radius |
| Billing budget + alerts | Emails at 50/90/100% of $10/month | **No.** A budget is a smoke alarm, not a sprinkler |

The default `strict` profile sets each cap to that SKU's monthly free tier ÷ 31 days, so a fully maxed-out month still lands inside the free tier and the worst case is **$0**:

| Quota | Cap/day | Cap/min | Was |
|---|---|---|---|
| Nearby Search | 160 | 80 | 75,000 |
| Text Search | 160 | 80 | 75,000 |
| Place Details | 32 | 16 | 125,000 |
| Place Photos | 32 | 16 | 175,000 |
| Compute Routes | 96 | 48 | **unlimited** |

Routes gets 96 rather than 32 because `/api/routes/travel-times` always fires DRIVE + WALK + TWO_WHEELER together, so exactly ⅓ of the calls hit the Enterprise two-wheeler SKU — 96/day keeps that SKU at 992 of its 1,000 free calls.

**The trade-off is deliberate.** A daily cap converts an unbounded *cost* attack into a bounded *availability* one: whoever burns the cap takes that feature down until midnight Pacific. Under `strict` a heavy day of real use can do that to you too — the caps sit close to normal traffic, and Place Details/Photos at 32/day are roughly one busy session. The per-minute caps exist so a runaway loop can't drain a whole day in seconds. If you'd rather not throttle real users, `--profile balanced` (~$45/month worst case) or `--profile headroom` (~$250/month, above the observed peak day) trade the $0 guarantee for headroom.

When a cap is hit, Google returns 429, `googleFetch` maps it to `UpstreamError("QUOTA")`, and the UI degrades rather than breaking: two-wheeler times fall back to a drive-derived estimate, and other surfaces show their empty state.

### Google ToS compliance (why local-first works)

Only **place IDs** may be stored indefinitely (refreshed in-app after ~11 months via the free ID-refresh call). Cached lat/lng is auto-deleted after 30 days. Names, photos, and addresses are never persisted — the Lists page re-fetches them live into a memory-only cache. Attribution and photo credits are rendered in-UI.

## Development

```bash
npm test            # Vitest (124 tests)
npm run typecheck   # tsc --noEmit
npm run lint        # eslint
npm run contrast    # WCAG AA gate over the theme tokens (light + dark)
npm run build       # production build
```

Stack: Next.js (App Router) · TypeScript · Tailwind v4 · shadcn/ui (Base UI) · Motion · Dexie · Zustand · Zod · Vitest. Key modules: pure fare engine (`src/lib/fare/`), deck builder (`src/lib/deck/`), ToS-shaped storage (`src/lib/db/`), API proxy (`src/app/api/`, `src/lib/server/`).

## Updating fares

Fare matrices change (LTFRB petitions are pending as of July 2026). They live in one JSON file — see [CONTRIBUTING.md](CONTRIBUTING.md) for the update process. Estimates are just that: actual fares vary with surge, traffic, promos, and tolls.

## Name credits

Originally launched as "Libot," but `libot.ph` turned out to belong to an unrelated, active resorts/villas booking site — a real collision, not just a taken domain. Renamed to **Bagtas** after verifying no existing app, business, or live site anywhere under that name (checked web search, Google Play/App Store, GitHub, npm, and domain WHOIS/RDAP records directly). Runner-up during the original naming pass: **Sulyap** ("a glance" — what a swipe is).

## License

MIT — see [LICENSE](LICENSE).
