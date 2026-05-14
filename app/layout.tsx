import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Gift Reminder",
  description:
    "Self-hosted gift reminders for the people you love. AI-generated ideas, emailed to you a week, three days, and one day before each occasion.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
