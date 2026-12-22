import Go from './Go';

const DESC = '구월동 공부 자리 소음, 소곤이가 재는 중. 가입 없이 무료.';
export const metadata = {
  title: '소곤이 앱 깔기 · 조용한 공부 지도',
  description: DESC,
  openGraph: { title: '소음 조사관 소곤이', description: DESC, url: '/go', locale: 'ko_KR', type: 'website', images: [{ url: '/og-go.jpg', width: 1200, height: 630, alt: '마이크를 든 소곤이' }] },
  twitter: { card: 'summary_large_image', title: '소음 조사관 소곤이', description: DESC, images: ['/og-go.jpg'] },
};

export default function Page() {
  return <Go />;
}
