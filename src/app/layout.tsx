import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { Toaster } from "sonner";
import { AstryxProvider } from "@/components/providers/astryx-provider";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "ACI CareerEDGE · Learning & Assessment",
    template: "%s | ACI CareerEDGE",
  },
  description:
    "ACI CareerEDGE structured corporate learning and verified online assessment platform.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-theme="dark"
      data-astryx-theme="neutral"
      className={inter.variable}
    >
      <body className="min-h-screen bg-[#0B1F2A] text-white antialiased selection:bg-[#58A6FF]/30 selection:text-white">
        <AstryxProvider>{children}</AstryxProvider>
        <Toaster
          position="top-right"
          theme="dark"
          closeButton
          toastOptions={{
            style: {
              background: "#0D2635",
              border: "1px solid #254457",
              color: "#FFFFFF",
            },
          }}
        />
      </body>
    </html>
  );
}
