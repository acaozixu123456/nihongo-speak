export function GET() {
  return Response.json(
    {
      id: "/kintsugi",
      name: "言灵金缮",
      short_name: "言灵金缮",
      start_url: "/kintsugi",
      scope: "/",
      display: "standalone",
      background_color: "#3a2f78",
      theme_color: "#3a2f78",
      icons: [
        { src: "/kintsugi/icon", sizes: "512x512", type: "image/png" },
        { src: "/kintsugi/apple-icon", sizes: "180x180", type: "image/png" },
      ],
    },
    { headers: { "content-type": "application/manifest+json" } },
  );
}
