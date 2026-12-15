import '@fontsource-variable/plus-jakarta-sans'
import 'leaflet/dist/leaflet.css'
import './globals.css'
import type { Metadata, Viewport } from 'next'
export const metadata: Metadata = {
  title: 'EduTrack · Bennett University',
  description:
    'Explore Bennett University in Greater Noida. Find rooms, plan your route and check your timetable.',
  icons: { icon: '/mark.svg', apple: '/apple.png' },
  manifest: '/manifest.webmanifest',
}
export const viewport: Viewport = { themeColor: '#235df5', width: 'device-width', initialScale: 1 }
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
