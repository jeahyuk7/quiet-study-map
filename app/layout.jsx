import 'leaflet/dist/leaflet.css';
import './globals.css';
import { Analytics } from '@vercel/analytics/next';

export const metadata = {
  title: '조용한 공부 지도',
  description: '지금 조용한 공부 장소를 소음 데이터로 찾기',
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
