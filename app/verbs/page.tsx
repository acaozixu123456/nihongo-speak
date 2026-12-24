import type { Metadata, Viewport } from "next";
import Verbs from "@/components/verbs/Verbs";
import "./verbs.css";

// Added to the home screen from here, it is its own app, with its own name and icon.
export const metadata: Metadata = {
  title: "动词琴",
  description: "弹出动词的变形",
  manifest: "/verbs/app.webmanifest",
  appleWebApp: { capable: true, title: "动词琴", statusBarStyle: "default" },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#f6f4ef" };

export default function Page() {
  return <Verbs />;
}
