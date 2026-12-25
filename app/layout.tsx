import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'KHUSHI SAREES - Business ERP',
  description: 'Complete retail accounting and inventory management for Khushi Sarees',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
