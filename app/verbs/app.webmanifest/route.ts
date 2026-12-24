export function GET() {
  return Response.json(
    {
      id: "/verbs",
      name: "动词琴",
      short_name: "动词琴",
      start_url: "/verbs",
      scope: "/",
      display: "standalone",
      background_color: "#f6f4ef",
      theme_color: "#f6f4ef",
      icons: [
        { src: "/verbs/icon", sizes: "512x512", type: "image/png" },
        { src: "/verbs/apple-icon", sizes: "180x180", type: "image/png" },
      ],
    },
    { headers: { "content-type": "application/manifest+json" } },
  );
}
