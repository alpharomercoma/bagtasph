import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Figtree, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";
import { AppBoot } from "@/components/shared/AppBoot";
import { AppNav } from "@/components/shared/AppNav";
import { SidebarNav } from "@/components/shared/SidebarNav";
import { ThemeProvider } from "@/components/shared/ThemeProvider";
import { Toaster } from "@/components/ui/sonner";

const display = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
});

const body = Figtree({
  variable: "--font-figtree",
  subsets: ["latin"],
});

const mono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: "Libot — your city, one swipe at a time",
  description:
    "Swipe through interesting places near you in the Philippines. Track where you've been, see travel times and Angkas/Grab fare estimates. No sign-in, your data stays on your device.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbfaf6" },
    { media: "(prefers-color-scheme: dark)", color: "#0a1517" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${display.variable} ${body.variable} ${mono.variable} h-full antialiased`}
    >
      <body className="flex min-h-dvh flex-col bg-background text-foreground">
        <ThemeProvider>
          <AppBoot />
          <div className="flex min-h-dvh w-full">
            <SidebarNav />
            <main className="mx-auto flex w-full max-w-md flex-1 flex-col pb-16 lg:mx-0 lg:max-w-none lg:pb-0">
              {children}
            </main>
          </div>
          <AppNav />
          <Toaster position="top-center" />
        </ThemeProvider>
      </body>
    </html>
  );
}
