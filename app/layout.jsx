import './globals.css'

export const metadata = {
  title: 'ephemeral — dispersive glass',
  description: 'A refractive glass prism over type, rendered live in WebGL.',
}

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
