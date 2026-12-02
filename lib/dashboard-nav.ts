import type { Role } from '@/lib/types'

export type IkonDashboard =
  | 'ringkasan'
  | 'raport'
  | 'program'
  | 'iuran'
  | 'latihan'
  | 'keuangan'
  | 'pengguna'
  | 'beranda'
  | 'sanggar'
  | 'akun'

export interface ItemNavigasi {
  href: string
  label: string
  ikon: IkonDashboard
  minRole?: 'admin' | 'pengurus'
  roles?: Role[]
}

export interface GrupNavigasi {
  label: string
  items: ItemNavigasi[]
}

/** Menu utama yang selalu tampil paling atas. */
export const navigasiUtama: ItemNavigasi = {
  href: '/dashboard',
  label: 'Ringkasan',
  ikon: 'ringkasan',
}

/**
 * Pengelompokan menu dashboard:
 * - Keanggotaan: hal yang dilihat/dikelola anggota & atlet.
 * - Manajemen: operasional pengurus/admin.
 * - Konten Publik: konten yang tampil di situs.
 * - Akun: pengaturan akun sendiri.
 */
export const grupNavigasi: GrupNavigasi[] = [
  {
    label: 'Keanggotaan',
    items: [
      { href: '/dashboard/raport_atlet', label: 'Raport Atlet', ikon: 'raport' },
      { href: '/dashboard/program-saya', label: 'Program Saya', ikon: 'program', roles: ['anggota'] },
      { href: '/dashboard/iuran-saya', label: 'Iuran Saya', ikon: 'iuran', roles: ['anggota'] },
    ],
  },
  {
    label: 'Manajemen',
    items: [
      { href: '/dashboard/program-latihan', label: 'Program Latihan', ikon: 'latihan', minRole: 'pengurus' },
      { href: '/dashboard/keuangan', label: 'Keuangan', ikon: 'keuangan', minRole: 'pengurus' },
      { href: '/dashboard/pengguna', label: 'Pengguna', ikon: 'pengguna', minRole: 'pengurus' },
    ],
  },
  {
    label: 'Konten Publik',
    items: [
      { href: '/dashboard/beranda_konten', label: 'Konten Beranda', ikon: 'beranda', minRole: 'pengurus' },
      { href: '/dashboard/halaman_sanggar', label: 'Halaman Sanggar', ikon: 'sanggar', minRole: 'pengurus' },
    ],
  },
  {
    label: 'Akun',
    items: [
      { href: '/dashboard/ganti-password', label: 'Keamanan Akun', ikon: 'akun', roles: ['pengurus', 'anggota'] },
    ],
  },
]

function bolehDilihat(item: ItemNavigasi, role: Role) {
  if (item.roles && !item.roles.includes(role)) return false
  if (!item.minRole) return true
  if (item.minRole === 'admin') return role === 'admin'
  return role === 'admin' || role === 'pengurus'
}

/** Grup yang sudah disaring sesuai peran, tanpa grup kosong. */
export function grupUntuk(role: Role): GrupNavigasi[] {
  return grupNavigasi
    .map((grup) => ({
      ...grup,
      items: grup.items.filter((item) => bolehDilihat(item, role)),
    }))
    .filter((grup) => grup.items.length > 0)
}
