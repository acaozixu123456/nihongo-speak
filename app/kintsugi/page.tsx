import type { Metadata, Viewport } from "next";
import Kintsugi from "@/components/kintsugi/Kintsugi";
import "./kintsugi.css";

// Added to the home screen from here, it is its own app, with its own name and icon.
export const metadata: Metadata = {
  title: "言灵金缮",
  description: "说错的日语，用金补上",
  manifest: "/kintsugi/app.webmanifest",
  appleWebApp: { capable: true, title: "言灵金缮", statusBarStyle: "black-translucent" },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#3a2f78" };

export default function Page() {
  return <Kintsugi />;
}
