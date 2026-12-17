import type { MetadataRoute } from "next";

// Lets phones install the site as an app. Colours match the icon's dark tile; the SVG icon scales to every size Chrome asks for.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Veritas",
    short_name: "Veritas",
    description: "Paste a news link and see whether the article reads like fake news.",
    start_url: "/",
    display: "standalone",
    background_color: "#111111",
    theme_color: "#111111",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  };
}
