import '@fontsource-variable/inter'
import '@xyflow/react/dist/style.css'
import './globals.css'
export const metadata = {
  title: 'AXIOM',
  description: 'AXIOM • Small actions compound.',
  manifest: '/manifest.webmanifest',
}
export const viewport = { themeColor: '#0B0D12', width: 'device-width', initialScale: 1 }
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
