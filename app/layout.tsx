// app/layout.tsx
import '@mantine/core/styles.css';
import '@mantine/notifications/styles.css';

import { ColorSchemeScript, MantineProvider } from '@mantine/core';
import { Notifications } from '@mantine/notifications';

import { AuthProvider } from '@/lib/firebase/AuthProvider';
import { BottomNav } from '@/app/components/BottomNavigation';

export const metadata = {
  title: 'Poikainscore 3.0',
  description: 'Kovaa ajoa ja tiukkaa peliä',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <ColorSchemeScript />
      </head>

      <body>
        <MantineProvider defaultColorScheme="dark">
          <Notifications position="top-right" />

          <AuthProvider>
            {children}
            <BottomNav />
          </AuthProvider>
        </MantineProvider>
      </body>
    </html>
  );
}