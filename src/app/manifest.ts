import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "next-app-shop",
    short_name: "shop",
    description: "next-app-shop application",
    start_url: "/",
    display: "standalone",
    background_color: "#fbf6f3",
    theme_color: "#d94f38",
    icons: [
      {
        src: "/brand/shop-icon.png",
        sizes: "1254x1254",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/brand/shop-icon.png",
        sizes: "1254x1254",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
