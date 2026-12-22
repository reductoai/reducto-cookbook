import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Document extraction with Reducto",
  description: "Upload a document and use the Reducto API to return markdown and structured JSON.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
