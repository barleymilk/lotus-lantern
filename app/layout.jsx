import './style.css'

export const metadata = {
  title: '소원이 모이는 곳 · 연등',
  description: '한지에 소원을 담고, 밤하늘 아래 나만의 연꽃등을 밝혀 보세요.',
}

export default function Layout({ children }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  )
}
