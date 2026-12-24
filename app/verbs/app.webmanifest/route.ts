export function GET() {
  return Response.json(
    {
      id: "/verbs",
      name: "言灵花火",
      short_name: "言灵花火",
      start_url: "/verbs",
      scope: "/",
      display: "standalone",
      background_color: "#0d1d46",
      theme_color: "#0d1d46",
      icons: [
        { src: "/verbs/icon", sizes: "512x512", type: "image/png" },
        { src: "/verbs/apple-icon", sizes: "180x180", type: "image/png" },
      ],
    },
    { headers: { "content-type": "application/manifest+json" } },
  );
}
