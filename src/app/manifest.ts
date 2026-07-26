import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Libot — your city, one swipe at a time",
    short_name: "Libot",
    description:
      "Swipe through interesting places near you in the Philippines, with travel times and moto-taxi/car fare estimates.",
    start_url: "/",
    display: "standalone",
    background_color: "#241a31",
    theme_color: "#241a31",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
