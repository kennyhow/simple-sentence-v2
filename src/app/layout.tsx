import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Simple Sentence — JP Vocab Mining",
  description: "Frictionless Japanese vocabulary mining with built-in SRS",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full">
      <body className="min-h-full flex flex-col bg-[#FFF8F0] text-[#4A3728] antialiased">
        {children}
      </body>
    </html>
  );
}
