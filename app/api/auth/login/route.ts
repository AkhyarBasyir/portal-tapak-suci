import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { safeError } from '@/lib/api-error'
import { createAdminClient } from '@/lib/supabase/admin'

interface CookieToSet {
  name: string
  value: string
  options?: any
}

export const dynamic = 'force-dynamic'

/** Rate limit sederhana (best-effort) untuk mencegah brute-force. */
const percobaan = new Map<string, { jumlah: number; reset: number }>()
const BATAS = 10
const JENDELA_MS = 60_000
const MAKS_ENTRI = 5000

function izinkan(ip: string): boolean {
  const sekarang = Date.now()
  const entri = percobaan.get(ip)
  if (!entri || sekarang > entri.reset) {
    if (percobaan.size > MAKS_ENTRI) percobaan.clear()
    percobaan.set(ip, { jumlah: 1, reset: sekarang + JENDELA_MS })
    return true
  }
  if (entri.jumlah >= BATAS) return false
  entri.jumlah += 1
  return true
}

function hostDari(value: string): string | null {
  try {
    return new URL(value).host
  } catch {
    return null
  }
}

const PESAN_SALAH = 'Username/email atau kata sandi salah.'

export async function POST(request: Request) {
  // Tolak request lintas-origin (CSRF sederhana). Browser tetap mengirim
  // Origin untuk fetch POST same-origin.
  const origin = request.headers.get('origin')
  const host = request.headers.get('host')
  if (origin && host && hostDari(origin) !== host) {
    return NextResponse.json({ error: 'Permintaan tidak valid.' }, { status: 403 })
  }

  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'
  if (!izinkan(ip)) {
    return NextResponse.json(
      { error: 'Terlalu banyak percobaan. Coba lagi sebentar.' },
      { status: 429 },
    )
  }

  let body: Record<string, unknown>
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Data tidak valid.' }, { status: 400 })
  }

  const identifier = String(body.identifier ?? '').trim().slice(0, 200)
  const password = String(body.password ?? '')
  if (!identifier || !password) {
    return NextResponse.json(
      { error: 'Username/email dan kata sandi wajib diisi.' },
      { status: 400 },
    )
  }
  if (password.length > 1024) {
    return NextResponse.json({ error: PESAN_SALAH }, { status: 401 })
  }

  try {
    // Resolver dijalankan di server dengan service role; email tidak pernah
    // dikirim kembali ke browser.
    const admin = createAdminClient()
    const { data: email, error } = await admin.rpc('email_for_login', { identifier })
    if (error || !email || typeof email !== 'string') {
      if (error) safeError(error, 'Resolver login gagal.')
      return NextResponse.json({ error: PESAN_SALAH }, { status: 401 })
    }

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    if (!url || !key) throw new Error('Environment Supabase belum diisi.')

    const cookieStore = await cookies()
    const supabase = createServerClient(url, key, {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet: CookieToSet[]) {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options)
          })
        },
      },
    })

    const { error: signInError } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    if (signInError) {
      return NextResponse.json({ error: PESAN_SALAH }, { status: 401 })
    }

    return NextResponse.json({ ok: true })
  } catch (error) {
    safeError(error, 'Login gagal.')
    return NextResponse.json(
      { error: 'Tidak dapat memproses login. Coba lagi.' },
      { status: 500 },
    )
  }
}
