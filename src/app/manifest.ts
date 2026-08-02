import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Bagtas: your city, one swipe at a time",
    short_name: "Bagtas",
    description:
      "Swipe through interesting places near you in the Philippines, with travel times and moto-taxi/car fare estimates.",
    start_url: "/",
    display: "standalone",
    background_color: "#fbfaf6",
    theme_color: "#fbfaf6",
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
