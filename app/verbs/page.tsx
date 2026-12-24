import type { Metadata, Viewport } from "next";
import Hanabi from "@/components/matsuri/Hanabi";
import "./matsuri.css";

// Added to the home screen from here, it is its own app, with its own name and icon.
export const metadata: Metadata = {
  title: "言灵花火",
  description: "说对一个动词变形，放一发花火",
  manifest: "/verbs/app.webmanifest",
  appleWebApp: { capable: true, title: "言灵花火", statusBarStyle: "black-translucent" },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#0d1d46" };

export default function Page() {
  return <Hanabi />;
}
