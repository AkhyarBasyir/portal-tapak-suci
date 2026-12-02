'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  CalendarDays,
  CircleDollarSign,
  Dumbbell,
  FileBarChart2,
  KeyRound,
  LayoutDashboard,
  LayoutTemplate,
  Palette,
  Shield,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import {
  grupUntuk,
  navigasiUtama,
  type IkonDashboard,
} from '@/lib/dashboard-nav'
import type { Role } from '@/lib/types'

const IKON: Record<IkonDashboard, LucideIcon> = {
  ringkasan: LayoutDashboard,
  raport: FileBarChart2,
  program: Dumbbell,
  iuran: Wallet,
  latihan: CalendarDays,
  keuangan: CircleDollarSign,
  pengguna: Shield,
  beranda: LayoutTemplate,
  sanggar: Palette,
  akun: KeyRound,
}

function aktif(pathname: string, href: string) {
  if (href === '/dashboard') return pathname === '/dashboard'
  return pathname === href || pathname.startsWith(`${href}/`)
}

export default function DashboardNav({
  role,
  onNavigate,
}: {
  role: Role
  onNavigate?: () => void
}) {
  const pathname = usePathname()
  const grup = grupUntuk(role)
  const Utama = IKON[navigasiUtama.ikon]

  const kelas = (jalan: boolean) =>
    `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
      jalan
        ? 'bg-brand-600 text-white shadow-sm shadow-brand-600/25'
        : 'text-slate-600 hover:bg-brand-50 hover:text-brand-700'
    }`

  return (
    <nav aria-label="Navigasi dashboard" className="space-y-5">
      <Link
        href={navigasiUtama.href}
        onClick={onNavigate}
        aria-current={aktif(pathname, navigasiUtama.href) ? 'page' : undefined}
        className={kelas(aktif(pathname, navigasiUtama.href))}
      >
        <Utama size={18} className="shrink-0" />
        {navigasiUtama.label}
      </Link>

      {grup.map((kelompok) => (
        <div key={kelompok.label}>
          <p className="px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
            {kelompok.label}
          </p>
          <div className="mt-1.5 space-y-0.5">
            {kelompok.items.map((item) => {
              const Ikon = IKON[item.ikon]
              const jalan = aktif(pathname, item.href)
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={jalan ? 'page' : undefined}
                  className={kelas(jalan)}
                >
                  <Ikon size={18} className="shrink-0" />
                  {item.label}
                </Link>
              )
            })}
          </div>
        </div>
      ))}
    </nav>
  )
}
