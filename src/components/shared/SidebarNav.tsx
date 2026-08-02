"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { BrandStripe } from "./BrandStripe";
import { GoogleAttribution } from "./GoogleAttribution";
import { NAV_TABS } from "./nav-tabs";

/**
 * Desktop nav: a slim icon rail that expands on hover, keeping screen space
 * for the deck. Labels stay in the accessibility tree while collapsed.
 */
export function SidebarNav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Primary"
      className="group/nav sticky top-0 hidden h-dvh w-16 shrink-0 flex-col gap-1 overflow-hidden border-r border-sidebar-border bg-sidebar px-3 py-4 transition-[width] duration-200 hover:w-60 lg:flex"
    >
      <Link href="/" className="mb-4 block px-1.5">
        <span className="font-display text-2xl font-extrabold lowercase tracking-tight text-primary">
          <span aria-hidden>l</span>
          <span className="sr-only whitespace-nowrap group-hover/nav:not-sr-only">ibot</span>
        </span>
        <span className="hidden whitespace-nowrap text-[10px] text-muted-foreground group-hover/nav:block">
          your city, one swipe at a time
        </span>
        <BrandStripe className="mt-1.5 w-9 group-hover/nav:w-14" />
      </Link>
      {NAV_TABS.map(({ href, label, icon: Icon }) => {
        const active = pathname === href;
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            title={label}
            className={cn(
              "flex items-center gap-3 rounded-xl px-2.5 py-2.5 text-sm font-medium transition-colors",
              active
                ? "bg-sidebar-accent text-primary"
                : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground",
            )}
          >
            <Icon className="size-5 shrink-0" aria-hidden />
            <span className="sr-only whitespace-nowrap group-hover/nav:not-sr-only">{label}</span>
          </Link>
        );
      })}
      <div className="mt-auto hidden group-hover/nav:block">
        <GoogleAttribution />
      </div>
    </nav>
  );
}
