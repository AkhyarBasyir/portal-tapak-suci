'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ExternalLink, Menu, X } from 'lucide-react'
import DashboardNav from '@/components/dashboard-nav'
import LogoutButton from '@/components/logout-button'
import type { Role } from '@/lib/types'

const LABEL_PERAN: Record<Role, string> = {
  admin: 'Administrator',
  pengurus: 'Pengurus',
  anggota: 'Anggota',
}

function Identitas({
  fullName,
  role,
  email,
}: {
  fullName: string
  role: Role
  email: string | null
}) {
  return (
    <div className="border-t border-slate-100 pt-4">
      <p className="truncate text-sm font-semibold text-slate-800">{fullName}</p>
      <p className="mt-0.5 truncate text-xs text-slate-500">{email}</p>
      <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.16em] text-brand-600">
        {LABEL_PERAN[role]}
      </p>
      <div className="mt-3">
        <LogoutButton />
      </div>
    </div>
  )
}

function TautanPublik() {
  return (
    <Link
      href="/"
      className="flex items-center gap-2 text-xs font-semibold text-slate-500 transition hover:text-brand-700"
    >
      <ExternalLink size={13} />
      Lihat situs publik
    </Link>
  )
}

export default function DashboardShell({
  role,
  fullName,
  email,
  children,
}: {
  role: Role
  fullName: string
  email: string | null
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const [buka, setBuka] = useState(false)

  // Tutup menu mobile setiap kali pindah halaman.
  useEffect(() => {
    setBuka(false)
  }, [pathname])

  return (
    <div className="min-h-screen lg:flex">
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white p-4 lg:sticky lg:top-0 lg:block lg:h-screen lg:overflow-y-auto">
        <Link href="/" className="flex items-center gap-2.5 font-bold text-brand-700">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-white ring-1 ring-brand-100">
            <Image
              src="/tapak-suci-logo.webp"
              alt="Lambang Tapak Suci"
              width={26}
              height={26}
              className="h-[26px] w-[26px] object-contain"
            />
          </span>
          <span className="leading-tight">
            <span className="block text-sm">Portal Tapak Suci</span>
            <span className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
              Mutu-Muda
            </span>
          </span>
        </Link>

        <div className="mt-6">
          <DashboardNav role={role} />
        </div>

        <div className="mt-8 space-y-4">
          <TautanPublik />
          <Identitas fullName={fullName} role={role} email={email} />
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur lg:hidden">
          <div className="flex h-14 items-center justify-between gap-3 px-4">
            <Link href="/dashboard" className="flex items-center gap-2 font-bold text-brand-700">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-white ring-1 ring-brand-100">
                <Image
                  src="/tapak-suci-logo.webp"
                  alt="Lambang Tapak Suci"
                  width={22}
                  height={22}
                  className="h-[22px] w-[22px] object-contain"
                />
              </span>
              <span className="text-sm">Dashboard</span>
            </Link>
            <button
              type="button"
              onClick={() => setBuka((v) => !v)}
              aria-label={buka ? 'Tutup menu' : 'Buka menu'}
              aria-expanded={buka}
              aria-controls="menu-dashboard-mobile"
              className="grid h-10 w-10 place-items-center rounded-xl border border-slate-200 bg-white text-slate-700"
            >
              {buka ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>

          {buka && (
            <div
              id="menu-dashboard-mobile"
              className="max-h-[calc(100vh-3.5rem)] overflow-y-auto border-t border-slate-100 px-4 py-4"
            >
              <DashboardNav role={role} onNavigate={() => setBuka(false)} />
              <div className="mt-6 space-y-4">
                <TautanPublik />
                <Identitas fullName={fullName} role={role} email={email} />
              </div>
            </div>
          )}
        </header>

        <main className="p-4 sm:p-6">{children}</main>
      </div>
    </div>
  )
}
