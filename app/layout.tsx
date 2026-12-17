import type { Metadata } from "next";
import "./globals.css";
import { nunito } from "./fonts";
import PageTracker from "./_components/PageTracker";
import Providers from "./_components/Providers";

export const metadata: Metadata = {
  title: "Rengini Method | Hebrew Reading Program by Malky Shapiro",
  description: "A structured, research-backed Hebrew reading program developed in Israel. Proven results for children. Book a free consultation.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={nunito.variable}>
      <body>
        <Providers>
          <PageTracker />
          {children}
        </Providers>
      </body>
    </html>
  );
}
