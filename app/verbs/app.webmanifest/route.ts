export function GET() {
  return Response.json(
    {
      id: "/verbs",
      name: "言灵千羽",
      short_name: "言灵千羽",
      start_url: "/verbs",
      scope: "/",
      display: "standalone",
      background_color: "#2b3f78",
      theme_color: "#2b3f78",
      icons: [
        { src: "/verbs/icon", sizes: "512x512", type: "image/png" },
        { src: "/verbs/apple-icon", sizes: "180x180", type: "image/png" },
      ],
    },
    { headers: { "content-type": "application/manifest+json" } },
  );
}
