import type { Metadata, Viewport } from "next";
import Senba from "@/components/senba/Senba";
import "./senba.css";

// Added to the home screen from here, it is its own app, with its own name and icon.
export const metadata: Metadata = {
  title: "言灵千羽",
  description: "说对一个动词变形，折出一只纸鹤",
  manifest: "/verbs/app.webmanifest",
  appleWebApp: { capable: true, title: "言灵千羽", statusBarStyle: "black-translucent" },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#2b3f78" };

export default function Page() {
  return <Senba />;
}
