# Libot 🛺

**Your city, one swipe at a time.** *Ma-bored ka? Maglibot ka.*

Libot (Tagalog: *maglibot* — to roam around) is an open-source, no-sign-in, local-first web app for discovering interesting places near you in the Philippines. It shows nearby spots as a Tinder-style deck:

- **Swipe right** → *Gusto ko!* — save it to your "Pupuntahan" (want to go) list
- **Swipe left** → pass, not interested
- **Swipe up** → *Napuntahan ko na!* — mark it as visited

Each card shows how far the place is and how long it takes by **foot, bicycle, motorcycle, or car**, plus estimated fares for **Angkas / JoyRide / Move It** (moto-taxi) and **Grab / InDrive** (car) based on published LTFRB fare matrices.

All your data (swipes, lists, notes) stays in **your browser** (IndexedDB). No accounts, no server database, no tracking.

> Status: under active development.

## Stack

Next.js (App Router) · TypeScript · Tailwind CSS v4 · shadcn/ui · Motion · Dexie (IndexedDB) · Zustand · Zod · Vitest

## Self-hosting (quick start)

```bash
git clone <this repo> && cd libot
npm install
cp .env.example .env.local   # add your Google Maps API key
npm run dev
```

Full setup guide (API key restrictions, free-tier quota budget, deploy button): coming as milestones land.

## License

MIT
