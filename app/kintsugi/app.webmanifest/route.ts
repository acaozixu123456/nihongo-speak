export function GET() {
  return Response.json(
    {
      id: "/kintsugi",
      name: "错题本",
      short_name: "错题本",
      start_url: "/kintsugi",
      scope: "/",
      display: "standalone",
      background_color: "#f5f7f7",
      theme_color: "#f5f7f7",
      icons: [
        { src: "/kintsugi/icon", sizes: "512x512", type: "image/png" },
        { src: "/kintsugi/apple-icon", sizes: "180x180", type: "image/png" },
      ],
    },
    { headers: { "content-type": "application/manifest+json" } },
  );
}
