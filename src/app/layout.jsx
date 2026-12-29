import { preload } from 'react-dom'
import '../style.css'

export const metadata = {
  title: 'Vyro One — AI camera glasses demo',
  description:
    'Explore Vyro One camera glasses in 3D. See how the 8 MP camera, open-ear audio and AI assistant work together, then choose your lenses and frame fit.',
  icons: { icon: '/mark.svg' },
  robots: { index: false, follow: false },
}
export const viewport = { themeColor: '#f6f7f8', viewportFit: 'cover' }
export default function Layout({ children }) {
  preload('/assets/sans.woff2', { as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' })
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
