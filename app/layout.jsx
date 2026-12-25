import './style.css'

const title = '3D 연등 편집실 | 소원의 하늘'
const description = '꽃잎 색을 고르고 한지에 소원을 적어 나만의 연꽃등을 만들어 보세요. 3D 연등을 돌려 보거나 GLB 파일로 저장할 수 있어요.'

export const metadata = {
  metadataBase: new URL('https://lotus-lantern-psi.vercel.app/'),
  title,
  description,
  alternates: { canonical: '/studio' },
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: '16x16 32x32 48x48 64x64' },
      { url: '/favicon.svg', type: 'image/svg+xml', sizes: 'any' },
    ],
    apple: { url: '/apple-touch-icon.png', sizes: '180x180' },
  },
  openGraph: {
    type: 'website',
    locale: 'ko_KR',
    siteName: '소원의 하늘',
    url: '/studio',
    title,
    description,
    images: [{ url: '/garden/cover.jpg', width: 1200, height: 630, alt: '초승달과 연꽃등이 떠 있는 소원의 하늘' }],
  },
  twitter: { card: 'summary_large_image', title, description, images: ['/garden/cover.jpg'] },
}

export default function Layout({ children }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  )
}
