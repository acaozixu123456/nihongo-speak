import type { Metadata, Viewport } from "next";
import Kintsugi from "@/components/kintsugi/Kintsugi";
import "./kintsugi.css";

// Added to the home screen from here, it is its own app, with its own name and icon.
export const metadata: Metadata = {
  title: "错题本",
  description: "说错的日语，用金补上",
  manifest: "/kintsugi/app.webmanifest",
  appleWebApp: { capable: true, title: "错题本", statusBarStyle: "default" },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#f5f7f7" };

export default function Page() {
  return <Kintsugi />;
}
