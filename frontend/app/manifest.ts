import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "串物研究所 · Bead Lab",
    short_name: "串物研究所",
    description: "DIY 手链在线定制工坊：水晶串珠 / 编绳 / 链条款自由设计",
    start_url: "/",
    display: "standalone",
    background_color: "#ece6da",
    theme_color: "#44584a",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
