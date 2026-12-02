/** @type {import('next').NextConfig} */
const isDev = process.env.NODE_ENV !== 'production'

const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://*.supabase.co",
  "font-src 'self' data:",
  "connect-src 'self' https://*.supabase.co wss://*.supabase.co",
  "media-src 'self' https://*.supabase.co",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join('; ')

const nextConfig = {
  poweredByHeader: false,
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: '**.supabase.co' },
    ],
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'Content-Security-Policy', value: csp },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
          },
          { key: 'X-DNS-Prefetch-Control', value: 'on' },
        ],
      },
    ]
  },
  async redirects() {
    return [
      {
        source: '/dashboard/raport-atlet',
        destination: '/dashboard/raport_atlet',
        permanent: false,
      },
      {
        source: '/dashboard/raport_pengukuran',
        destination: '/dashboard/raport_atlet?tab=pengukuran',
        permanent: false,
      },
      {
        source: '/dashboard/raport_performa',
        destination: '/dashboard/raport_atlet?tab=performa',
        permanent: false,
      },
      {
        source: '/dashboard/raport_prestasi',
        destination: '/dashboard/raport_atlet?tab=prestasi',
        permanent: false,
      },
      {
        source: '/dashboard/raport_kepribadian',
        destination: '/dashboard/raport_atlet?tab=kepribadian',
        permanent: false,
      },
      {
        source: '/dashboard/konten-beranda',
        destination: '/dashboard/beranda_konten',
        permanent: false,
      },
      {
        source: '/dashboard/kegiatan',
        destination: '/dashboard/beranda_konten?tab=kegiatan',
        permanent: false,
      },
      {
        source: '/dashboard/berita',
        destination: '/dashboard/beranda_konten?tab=berita',
        permanent: false,
      },
      {
        source: '/dashboard/prestasi',
        destination: '/dashboard/beranda_konten?tab=prestasi',
        permanent: false,
      },
      {
        source: '/dashboard/media',
        destination: '/dashboard/beranda_konten?tab=media',
        permanent: false,
      },
      {
        source: '/dashboard/raport-saya',
        destination: '/dashboard/raport_atlet?tab=saya',
        permanent: false,
      },
      {
        source: '/dashboard/iuran',
        destination: '/dashboard/keuangan?tab=iuran',
        permanent: false,
      },
      {
        source: '/dashboard/halaman-sanggar',
        destination: '/dashboard/halaman_sanggar',
        permanent: false,
      },
      {
        source: '/dashboard/sanggar_fokus',
        destination: '/dashboard/halaman_sanggar?tab=fokus',
        permanent: false,
      },
      {
        source: '/dashboard/sanggar_penampilan',
        destination: '/dashboard/halaman_sanggar?tab=penampilan',
        permanent: false,
      },
    ]
  },
}

export default nextConfig
