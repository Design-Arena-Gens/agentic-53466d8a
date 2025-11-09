import "./globals.css";

export const metadata = {
  title: "Personal Productivity Dashboard",
  description:
    "Track daily schedule, goals, assignments, and Canvas reminders in one central dashboard."
};

export default function RootLayout({
  children
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <div className="app-shell">{children}</div>
      </body>
    </html>
  );
}
