import '@fontsource-variable/inter'
import '@xyflow/react/dist/style.css'
import './globals.css'
import '@fontsource-variable/google-sans-flex'
import './redesign.css'
import './planner.css'
import './sky.css'
import './focus.css'
import Sky from '@/components/Sky'
export const metadata = {
  title: 'AXIOM',
  applicationName: 'AXIOM',
  description: 'Small actions compound.',
  manifest: '/manifest.webmanifest',
}
export const viewport = { themeColor: '#0b0c10', width: 'device-width', initialScale: 1 }
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="classic">
      <body>
        {children}
        <Sky />
      </body>
    </html>
  )
}
