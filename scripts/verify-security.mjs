#!/usr/bin/env node
/**
 * Verifikasi keamanan Sprint 0 langsung ke Supabase (PostgREST).
 *
 * Pemakaian:
 *   node scripts/verify-security.mjs
 *
 * Membaca NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, dan
 * SUPABASE_SERVICE_ROLE_KEY dari environment atau .env.local.
 *
 * Exit code 1 bila ada pemeriksaan yang gagal, sehingga bisa dipakai di CI.
 */

import fs from 'node:fs'
import path from 'node:path'

const root = process.cwd()

function bacaEnv() {
  const env = { ...process.env }
  const file = path.join(root, '.env.local')
  if (fs.existsSync(file)) {
    for (const baris of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
      const cocok = baris.match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*)\s*$/)
      if (!cocok || cocok[1].startsWith('#')) continue
      const nilai = cocok[2].trim().replace(/^['"]|['"]$/g, '')
      if (!env[cocok[1]]) env[cocok[1]] = nilai
    }
  }
  return env
}

const env = bacaEnv()
const url = env.NEXT_PUBLIC_SUPABASE_URL
const anon = env.NEXT_PUBLIC_SUPABASE_ANON_KEY
const service = env.SUPABASE_SERVICE_ROLE_KEY

if (!url || !anon || !service) {
  console.error(
    'Environment belum lengkap. Butuh NEXT_PUBLIC_SUPABASE_URL, ' +
      'NEXT_PUBLIC_SUPABASE_ANON_KEY, dan SUPABASE_SERVICE_ROLE_KEY.',
  )
  process.exit(1)
}

const JENIS_UMUM = [
  'Latihan Reguler',
  'Latihan Dasar',
  'Latihan Lanjutan',
  'Pembinaan',
]

const hasil = []

function catat(nama, lulus, detail) {
  hasil.push({ nama, lulus, detail })
}

const tidur = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function minta(jalur, key, opsi = {}) {
  const respons = await fetch(`${url}${jalur}`, {
    ...opsi,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      ...(opsi.body ? { 'Content-Type': 'application/json' } : {}),
      ...(opsi.headers ?? {}),
    },
  })
  let data = null
  const teks = await respons.text()
  try {
    data = teks ? JSON.parse(teks) : null
  } catch {
    data = teks
  }
  return { status: respons.status, data }
}

function ditolak(status) {
  return status === 401 || status === 403 || status === 404
}

async function cek(nama, fn) {
  try {
    await fn()
  } catch (error) {
    catat(nama, false, `exception: ${error?.message ?? error}`)
  }
}

async function main() {
  // 1. RPC resolver email tidak boleh bisa dipanggil anon.
  await cek('RPC email_for_login tertutup untuk anon', async () => {
    const r = await minta('/rest/v1/rpc/email_for_login', anon, {
      method: 'POST',
      body: JSON.stringify({ identifier: 'akhyar' }),
    })
    const aman = ditolak(r.status) || r.data === null
    catat(
      'RPC email_for_login tertutup untuk anon',
      aman,
      `HTTP ${r.status}${aman ? '' : ` -> ${JSON.stringify(r.data)?.slice(0, 120)}`}`,
    )
  })

  // 2. Service role masih bisa me-resolve email (login server tetap jalan).
  await cek('RPC email_for_login berfungsi untuk service_role', async () => {
    const r = await minta('/rest/v1/rpc/email_for_login', service, {
      method: 'POST',
      body: JSON.stringify({ identifier: 'admin@example.com' }),
    })
    const lulus =
      r.status === 200 && r.data === 'admin@example.com'
    catat(
      'RPC email_for_login berfungsi untuk service_role',
      lulus,
      `HTTP ${r.status} -> ${JSON.stringify(r.data)?.slice(0, 80)}`,
    )
  })

  // 3. Tabel anggota dasar tidak boleh terbaca anon (PII).
  await cek('Tabel anggota tertutup untuk anon', async () => {
    const r = await minta(
      '/rest/v1/anggota?select=nama,email,telepon,alamat&limit=1',
      anon,
    )
    const kosong = Array.isArray(r.data) && r.data.length === 0
    const lulus = ditolak(r.status) || kosong
    catat(
      'Tabel anggota tertutup untuk anon',
      lulus,
      `HTTP ${r.status}`,
    )
  })

  // 4. View anggota_publik tersedia dan tidak memuat kolom pribadi.
  await cek('View anggota_publik aman untuk anon', async () => {
    const r = await minta('/rest/v1/anggota_publik?select=*&limit=5', anon)
    const baris = Array.isArray(r.data) ? r.data : []
    const kolomTerlarang = ['email', 'telepon', 'alamat']
    const bocor = baris.some((item) =>
      kolomTerlarang.some((kolom) => kolom in item),
    )
    const lulus = r.status === 200 && baris.length > 0 && !bocor
    catat(
      'View anggota_publik aman untuk anon',
      lulus,
      `HTTP ${r.status}, ${baris.length} baris${bocor ? ', PII BOCOR' : ''}`,
    )
  })

  // 5. Program latihan publik hanya jenis umum.
  await cek('Program latihan publik hanya jenis umum', async () => {
    const r = await minta('/rest/v1/program_latihan?select=jenis&limit=200', anon)
    const baris = Array.isArray(r.data) ? r.data : []
    const jenis = [...new Set(baris.map((item) => item.jenis))]
    const asing = jenis.filter((item) => !JENIS_UMUM.includes(item))
    const lulus = r.status === 200 && asing.length === 0
    catat(
      'Program latihan publik hanya jenis umum',
      lulus,
      `HTTP ${r.status}, jenis: ${jenis.join(', ') || '-'}${
        asing.length ? ` | BOCOR: ${asing.join(', ')}` : ''
      }`,
    )
  })

  // 6. Tabel internal tidak terbaca anon.
  for (const tabel of ['profiles', 'keuangan', 'iuran']) {
    await cek(`Tabel ${tabel} tertutup untuk anon`, async () => {
      const r = await minta(`/rest/v1/${tabel}?select=*&limit=1`, anon)
      const kosong = Array.isArray(r.data) && r.data.length === 0
      const lulus = ditolak(r.status) || kosong
      catat(
        `Tabel ${tabel} tertutup untuk anon`,
        lulus,
        `HTTP ${r.status}`,
      )
    })
  }

  // 7. Service role tetap bisa membaca data untuk kebutuhan admin.
  await cek('Service role tetap dapat membaca anggota & profiles', async () => {
    const [a, p] = await Promise.all([
      minta('/rest/v1/anggota?select=id,email&limit=1', service),
      minta('/rest/v1/profiles?select=id,email&limit=1', service),
    ])
    const lulus =
      a.status === 200 &&
      p.status === 200 &&
      Array.isArray(a.data) &&
      Array.isArray(p.data)
    catat(
      'Service role tetap dapat membaca anggota & profiles',
      lulus,
      `anggota HTTP ${a.status}, profiles HTTP ${p.status}`,
    )
  })

  // 8. Header keamanan situs (opsional: hanya bila BASE_URL diisi).
  const baseUrl = env.VERIFY_BASE_URL
  if (baseUrl) {
    await cek('Header keamanan situs', async () => {
      const r = await fetch(baseUrl, { redirect: 'manual' })
      const wajib = [
        'content-security-policy',
        'x-content-type-options',
        'x-frame-options',
        'referrer-policy',
        'permissions-policy',
      ]
      const hilang = wajib.filter((h) => !r.headers.get(h))
      const powered = r.headers.get('x-powered-by')
      const lulus = hilang.length === 0 && !powered
      catat(
        'Header keamanan situs',
        lulus,
        `HTTP ${r.status}${hilang.length ? `, kurang: ${hilang.join(', ')}` : ''}${
          powered ? `, x-powered-by: ${powered}` : ''
        }`,
      )
    })

    await cek('Endpoint login server menolak kredensial salah', async () => {
      const r = await fetch(`${baseUrl.replace(/\/$/, '')}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: 'tidak-ada@example.com',
          password: 'salah-sekali',
        }),
      })
      const teks = await r.text()
      const emailBocor = teks.includes('@example.com')
      const lulus = r.status === 401 && !emailBocor
      catat(
        'Endpoint login server menolak kredensial salah',
        lulus,
        `HTTP ${r.status}${emailBocor ? ' | EMAIL BOCOR' : ''}`,
      )
    })
  }

  // Tunggu singkat agar PostgREST selesai reload schema bila baru migrate.
  await tidur(0)

  let gagal = 0
  console.log('\nVerifikasi keamanan Sprint 0\n' + '='.repeat(60))
  for (const item of hasil) {
    const tanda = item.lulus ? 'LULUS' : 'GAGAL'
    if (!item.lulus) gagal += 1
    console.log(`[${tanda}] ${item.nama}`)
    console.log(`        ${item.detail}`)
  }
  console.log('='.repeat(60))
  console.log(
    `${hasil.length - gagal}/${hasil.length} pemeriksaan lulus` +
      (gagal ? ` — ${gagal} GAGAL` : ''),
  )

  if (gagal > 0) process.exit(1)
}

main().catch((error) => {
  console.error('Verifikasi gagal dijalankan:', error)
  process.exit(1)
})
