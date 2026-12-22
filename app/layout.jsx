import 'leaflet/dist/leaflet.css';
import '@fontsource/gowun-dodum/400.css';
import '@fontsource/jua/400.css';
import './globals.css';
import { Analytics } from '@vercel/analytics/next';

const DESC = '지금 집중 잘 되는 공부 장소를 집중 점수로 찾고, 친구 5명과 공부방에서 같이 공부하고, 소곤이를 키워요.';
export const metadata = {
  metadataBase: new URL('https://quiet-study-map.vercel.app'),
  title: '조용한 공부 지도 · 소곤이',
  description: DESC,
  openGraph: {
    title: '🤫 조용한 공부 지도',
    description: DESC,
    url: '/',
    siteName: '조용한 공부 지도',
    locale: 'ko_KR',
    type: 'website',
    images: [{ url: '/og.jpg', width: 1200, height: 630, alt: '소곤이와 집중 점수 지도' }],
  },
  twitter: { card: 'summary_large_image', title: '🤫 조용한 공부 지도', description: DESC, images: ['/og.jpg'] },
  manifest: '/manifest.json',
  icons: { icon: '/icon-192.png', apple: '/icon-192.png' },
  appleWebApp: { capable: true, title: '조용한지도', statusBarStyle: 'default' },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  themeColor: '#2f9e44',
};

export default function RootLayout({ children }) {
  return (
    <html lang="ko">
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
