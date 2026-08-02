# Contributing to Bagtas

Salamat! Contributions are welcome — especially fare updates and PH place knowledge.

## Updating fare matrices

All fares come from `src/config/fares/fare-config.v1.json`. To update:

1. Find the official source (LTFRB memorandum circular, DOTr order, or reputable reporting of one). Fare changes without a citable source will not be merged.
2. Edit the JSON — the shape is validated by `FareConfigSchema` in `src/lib/fare/fare-config.ts`:
   - `motoTaxi.regions.<region>.bands` — piecewise bands: `{ "uptoKm": 2, "flat": 50 }` then `{ "uptoKm": 7, "perKm": 10 }` then an open-ended `{ "perKm": 15 }`
   - `tnvs.classes` — per vehicle class: `base`, `perKm`, `perMin`
   - `tnvs.pickup` — LTFRB pick-up fee per approach-km and its cap
   - surge caps per program
3. Update `asOf` and add your source to `sources`.
4. Update the expected values in `src/lib/fare/fare-engine.test.ts` (they are hand-computed from the matrix) and run `npm test`.
5. Mention the MC/DO number in your PR description.

## Code contributions

- TDD: new behavior lands with a failing test first. `npm test`, `npm run typecheck`, `npm run lint`, and `npm run build` must pass (CI runs all four).
- Never persist Google Maps content beyond place IDs (30-day lat/lng cache is handled in `src/lib/db/maintenance.ts`) — this is a Google ToS requirement, not a style preference.
- Field masks in `src/lib/server/field-masks.ts` are cost-control: adding fields can 8× the per-call price. Discuss in an issue first.
- Category groups live in `src/lib/deck/categories.ts` — new groups must use valid Places API (New) Table A types.

## Ideas that would be great PRs

- More city presets (with the right fare region)
- Taxi (metered) fare estimates
- OpenStreetMap/Overpass fallback mode for keyless self-hosting
- Filipino/Bisaya UI language toggle
