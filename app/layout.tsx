import "./globals.css";
import { DialogHost } from "@/components/Dialog";
import type { Metadata, Viewport } from "next";
export const metadata: Metadata = { title: "Apex — Personal Trainer", description: "Evidence-based adaptive training & nutrition coach" };
export const viewport: Viewport = { themeColor: "#0a0b0d", width: "device-width", initialScale: 1, maximumScale: 1 };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body className="min-h-screen">{children}<DialogHost /></body></html>;
}
