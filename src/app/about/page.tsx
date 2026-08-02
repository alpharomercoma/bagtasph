import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "About Bagtas",
};

export default function AboutPage() {
  return (
    <article className="w-full flex-1 space-y-6 px-4 pt-3 pb-8 text-sm leading-relaxed lg:mx-auto lg:max-w-2xl lg:px-8 lg:pt-6">
      <header>
        <h1 className="font-display text-2xl font-extrabold lowercase tracking-tight text-primary">
          about bagtas
        </h1>
        <p className="mt-2 text-muted-foreground">
          <em>Bagtas</em> (Tagalog): a trail through rough country; to journey across it with
          effort. Bagtas is a free, open-source app for bored Filipinos who want to explore their
          own city. Swipe through nearby places, save the ones you want to visit, and keep track
          of where you&apos;ve been.
        </p>
      </header>

      <section className="space-y-2">
        <h2 className="font-display text-lg font-bold">Your data stays with you</h2>
        <p className="text-muted-foreground">
          No sign-in, no server database, no tracking. Your swipes, lists and notes live in this
          browser&apos;s storage only. Use <strong>Settings → Export backup</strong> to move them to
          another device. Per Google&apos;s terms, we store only place IDs long-term; names and photos
          are re-fetched from Google Maps when you open your lists.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-display text-lg font-bold">How fare estimates work</h2>
        <p className="text-muted-foreground">
          Fares are computed locally from published LTFRB fare matrices (as of July 2026): moto-taxi
          ₱50 for the first 2 km, ₱10/km up to 7 km, ₱15/km beyond (NCR; Cebu/CDO uses ₱20 base),
          surge-capped at 1.5×. Cars (Grab, JoyRide Car) use the March 2026 TNVS sedan matrix of ₱65
          base + ₱15/km + ₱2/min plus the LTFRB pick-up fee, surge-capped at 2× on the
          distance-and-time portion. InDrive shows a bid range anchored to the same matrix.
        </p>
        <p className="text-muted-foreground">
          These are <strong>estimates only</strong>. Actual app prices vary with traffic, demand,
          promos and route. Motorcycle and walking routes from Google are beta and may miss paths.
          Bicycle times are our own estimate (Google has no bike routing in the PH).
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-display text-lg font-bold">Credits</h2>
        <p className="text-muted-foreground">
          Place data, photos and routes are provided by <strong>Google Maps</strong>. Photo credits
          are shown on each image. Fare matrices from LTFRB/DOTr public issuances. Built with
          Next.js, shadcn/ui and Dexie. MIT licensed, contributions welcome.
        </p>
      </section>
    </article>
  );
}
