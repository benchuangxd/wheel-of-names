import type { JSX, ReactNode } from 'react';
import type { Metadata } from 'next';
import { GeistSans } from 'geist/font/sans';
import { GeistMono } from 'geist/font/mono';
import { Quicksand } from 'next/font/google';
import { ThemeProvider } from '@/providers/theme-provider';
import { Toaster } from 'sonner';
import './globals.css';

const quicksand = Quicksand({ subsets: ['latin'], weight: '500', variable: '--font-quicksand' });

export const metadata: Metadata = {
  title: 'Twitch Wheel of Names',
  description: 'Interactive wheel for Twitch streams - Let viewers join and spin to win!',
  keywords: ['twitch', 'wheel', 'giveaway', 'streamer', 'interactive'],
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/favicon.svg', type: 'image/svg+xml' },
    ],
    shortcut: '/favicon.ico',
    apple: '/favicon-32.png',
  },
};

interface RootLayoutProps {
  readonly children: ReactNode;
}

export default function RootLayout({ children }: RootLayoutProps): JSX.Element {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${GeistSans.variable} ${GeistMono.variable} ${quicksand.variable} font-sans antialiased`}
      >
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem={false}
          disableTransitionOnChange
        >
          {children}
          <Toaster position="bottom-right" visibleToasts={1} duration={1000} />
        </ThemeProvider>
      </body>
    </html>
  );
}
