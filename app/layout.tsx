import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "VideoLabs — turn tutorials into practice labs",
  description: "Paste a YouTube tutorial and generate hands-on labs, flashcards and simulations from the material.",
  applicationName: "VideoLabs",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "VideoLabs",
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: [
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: "/icon-192.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#080c18",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
