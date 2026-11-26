import type { Metadata } from "next";
import "./globals.css";
import localFont from "next/font/local";
import { twMerge } from "tailwind-merge";

const thmanyahRegular = localFont({
  src: [
    {
      path: "../public/fonts/Thmanyah/thmanyahserifdisplay-Regular.otf",
      style: "normal",
    },
  ],
  variable: "--font-thmanyah-regular",
});
const thmanyahMedium = localFont({
  src: [
    {
      path: "../public/fonts/Thmanyah/thmanyahserifdisplay-Medium.otf",
      style: "normal",
    },
  ],
  variable: "--font-thmanyah-medium",
});
const thmanyahBold = localFont({
  src: [
    {
      path: "../public/fonts/Thmanyah/thmanyahserifdisplay-Bold.otf",
      style: "normal",
    },
  ],
  variable: "--font-thmanyah-bold",
});
export const metadata: Metadata = {
  title: "رقيب",
  description: "سجل طبي ومتابعة للأمراض المزمنة بين المريض وطبيبه",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="ar"
      dir="rtl"
      className={twMerge(
        "h-full",
        "font-thmanyah-regular",
        "antialiased",
        "text-text-muted",
        "bg-bg",
        thmanyahRegular.variable,
        thmanyahMedium.variable,
        thmanyahBold.variable,
      )}
    >
      <body className="h-dvh flow-root">{children}</body>
    </html>
  );
}
