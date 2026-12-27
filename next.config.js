/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // 미리보기 배포에서는 새해 쪽지를 체험 모드로 (서버에 저장 안 함)
  env: {
    NEXT_PUBLIC_NOTE_TRY: process.env.VERCEL_ENV === 'preview' || process.env.NOTE_TRY === '1' ? '1' : '',
    // 메일 보낼 준비(열쇠 4개)가 끝났을 때만 메일 칸을 보여준다
    NEXT_PUBLIC_NOTE_MAIL: ['SMTP_USER', 'SMTP_PASS', 'SUPABASE_SERVICE_ROLE_KEY', 'CRON_SECRET'].every((k) => process.env[k]) ? '1' : '',
  },
};

module.exports = nextConfig;
