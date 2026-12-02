import { createClient } from '@/lib/supabase/server'
import { JENIS_UMUM_PUBLIK } from '@/lib/program-latihan'
import type { RaportLengkap } from '@/lib/raport'

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>

async function getClient(): Promise<SupabaseServerClient | null> {
  try {
    return await createClient()
  } catch {
    // Portal awal tetap bisa ditampilkan walau environment belum diisi.
    return null
  }
}

async function safeFetch<T>(
  query: PromiseLike<{ data: T[] | null; error: unknown }>,
  label: string,
): Promise<T[]> {
  try {
    const { data, error } = await query
    if (error) {
      console.error(`[data] ${label} gagal:`, error)
      return []
    }
    return data ?? []
  } catch (error) {
    console.error(`[data] ${label} error:`, error)
    return []
  }
}

export async function getRecentBerita(limit = 3) {
  const supabase = await getClient()
  if (!supabase) return []
  return safeFetch<any>(
    supabase
      .from('berita')
      .select('*')
      .eq('status', 'published')
      .order('published_at', { ascending: false })
      .limit(limit) as any,
    'berita terbaru',
  )
}

export async function getUpcomingKegiatan(limit = 3) {
  const supabase = await getClient()
  if (!supabase) return []
  return safeFetch<any>(
    supabase
      .from('kegiatan')
      .select('*')
      .in('status', ['Akan Datang', 'Berlangsung'])
      .order('tanggal_mulai', { ascending: true })
      .limit(limit) as any,
    'kegiatan mendatang',
  )
}

export async function getAllKegiatan() {
  const supabase = await getClient()
  if (!supabase) return []
  return safeFetch<any>(
    supabase
      .from('kegiatan')
      .select('*')
      .order('tanggal_mulai', { ascending: false }) as any,
    'semua kegiatan',
  )
}

export async function getPublishedBerita() {
  const supabase = await getClient()
  if (!supabase) return []
  return safeFetch<any>(
    supabase
      .from('berita')
      .select('*')
      .eq('status', 'published')
      .order('published_at', { ascending: false }) as any,
    'berita terbit',
  )
}

export async function getBeritaBySlug(slug: string) {
  try {
    const supabase = await getClient()
    if (!supabase) return null
    const { data, error } = await supabase
      .from('berita')
      .select('*')
      .eq('slug', slug)
      .eq('status', 'published')
      .single()
    if (error && error.code !== 'PGRST116') {
      console.error('[data] detail berita gagal:', error)
    }
    return data ?? null
  } catch (error) {
    console.error('[data] detail berita error:', error)
    return null
  }
}

/**
 * Data anggota untuk halaman publik.
 * Membaca view `anggota_publik` agar email/telepon/alamat tidak pernah
 * terekspos ke anon. View hanya berisi anggota aktif dan kolom yang aman.
 */
export async function getAnggotaPublic() {
  const supabase = await getClient()
  if (!supabase) return []
  return safeFetch<any>(
    supabase
      .from('anggota_publik')
      .select('*')
      .order('nama', { ascending: true }) as any,
    'anggota publik',
  )
}

export async function getMediaByType(tipe: 'galeri' | 'dokumen') {
  const supabase = await getClient()
  if (!supabase) return []
  return safeFetch<any>(
    supabase
      .from('media')
      .select('*')
      .eq('tipe', tipe)
      .order('created_at', { ascending: false }) as any,
    `media ${tipe}`,
  )
}

/**
 * @param hanyaUmum bila true, hanya jenis latihan umum yang ditampilkan.
 * Dipakai halaman publik/beranda agar program khusus tidak pernah tampil.
 */
export async function getProgramLatihanUmum(hanyaUmum = false) {
  const supabase = await getClient()
  if (!supabase) return []
  let query = supabase
    .from('program_latihan')
    .select('*')
    .eq('status', 'Aktif')
    .order('tanggal_mulai', { ascending: true }) as any
  if (hanyaUmum) query = query.in('jenis', JENIS_UMUM_PUBLIK)
  return safeFetch<any>(query, 'program latihan umum')
}

// RLS pada program_khusus otomatis membatasi hasil: admin/pengurus melihat semua,
// anggota hanya program yang ditujukan kepadanya (atau kirim_ke_semua).
export async function getProgramKhusus() {
  const supabase = await getClient()
  if (!supabase) return []
  return safeFetch<any>(
    supabase
      .from('program_khusus')
      .select('*')
      .order('tanggal_mulai', { ascending: true }) as any,
    'program khusus',
  )
}

export async function getPenerimaSaya(profilId: string) {
  const supabase = await getClient()
  if (!supabase) return []
  return safeFetch<any>(
    supabase
      .from('program_khusus_penerima')
      .select('id, program_id, profil_id, dibaca_at, created_at')
      .eq('profil_id', profilId) as any,
    'penerima program saya',
  )
}

/**
 * Data anggota yang tertaut dengan akun yang sedang login.
 * Saat membuat akun, admin menyimpan email yang sama di profiles dan anggota.
 * Pencocokan memakai ILIKE agar aman terhadap perbedaan huruf besar/kecil.
 */
export async function getAnggotaSaya(email: string | null | undefined) {
  if (!email) return null
  const supabase = await getClient()
  if (!supabase) return null
  const pola = email.trim().replace(/([\\%_])/g, '\\$1')
  const rows = await safeFetch<any>(
    supabase
      .from('anggota')
      .select('*')
      .ilike('email', pola)
      .limit(1) as any,
    'anggota saya',
  )
  return rows[0] ?? null
}

/** Tagihan iuran milik satu data anggota. */
export async function getIuranSaya(anggotaId: string) {
  const supabase = await getClient()
  if (!supabase) return []
  return safeFetch<any>(
    supabase
      .from('iuran')
      .select('*')
      .eq('anggota_id', anggotaId)
      .order('created_at', { ascending: false }) as any,
    'iuran saya',
  )
}

export async function getCalonPenerima() {
  const supabase = await getClient()
  if (!supabase) return []
  return safeFetch<any>(
    supabase
      .from('profiles')
      .select('id, full_name, email, role, jabatan')
      .order('full_name', { ascending: true }) as any,
    'calon penerima program',
  )
}

export async function getBerandaKonten() {
  const supabase = await getClient()
  if (!supabase) return []
  return safeFetch<any>(
    supabase
      .from('beranda_konten')
      .select('*')
      .eq('status', 'Aktif')
      .order('urutan', { ascending: true }) as any,
    'konten beranda',
  )
}

export async function getSanggarFokus() {
  const supabase = await getClient()
  if (!supabase) return []
  return safeFetch<any>(
    supabase
      .from('sanggar_fokus')
      .select('*')
      .eq('status', 'Aktif')
      .order('urutan', { ascending: true }) as any,
    'fokus sanggar',
  )
}

export async function getSanggarPenampilan(limit = 6) {
  const supabase = await getClient()
  if (!supabase) return []
  return safeFetch<any>(
    supabase
      .from('sanggar_penampilan')
      .select('*')
      .eq('status', 'Aktif')
      .order('tanggal_mulai', { ascending: true })
      .limit(limit) as any,
    'penampilan sanggar',
  )
}

export async function getPrestasi(limit = 12) {
  const supabase = await getClient()
  if (!supabase) return []
  return safeFetch<any>(
    supabase
      .from('prestasi')
      .select('*')
      .eq('status', 'Aktif')
      .order('urutan', { ascending: true })
      .order('tanggal', { ascending: false })
      .limit(limit) as any,
    'prestasi',
  )
}

async function raportLengkap(
  supabase: SupabaseServerClient,
  headers: any[],
): Promise<RaportLengkap[]> {
  if (!headers.length) return []
  const ids = headers.map((item) => item.id)
  const [pengukuran, performa, prestasi, kepribadian] = await Promise.all([
    safeFetch<any>(
      supabase.from('raport_pengukuran').select('*').in('raport_id', ids) as any,
      'raport pengukuran',
    ),
    safeFetch<any>(
      supabase.from('raport_performa').select('*').in('raport_id', ids) as any,
      'raport performa',
    ),
    safeFetch<any>(
      supabase.from('raport_prestasi').select('*').in('raport_id', ids) as any,
      'raport prestasi',
    ),
    safeFetch<any>(
      supabase.from('raport_kepribadian').select('*').in('raport_id', ids) as any,
      'raport kepribadian',
    ),
  ])

  return headers.map((header) => ({
    ...header,
    pengukuran: pengukuran.filter((item) => item.raport_id === header.id),
    performa: performa
      .filter((item) => item.raport_id === header.id)
      .sort((a, b) => Number(a.urutan ?? 0) - Number(b.urutan ?? 0)),
    prestasi: prestasi
      .filter((item) => item.raport_id === header.id)
      .sort((a, b) => Number(a.urutan ?? 0) - Number(b.urutan ?? 0)),
    kepribadian: kepribadian
      .filter((item) => item.raport_id === header.id)
      .sort((a, b) => Number(a.urutan ?? 0) - Number(b.urutan ?? 0)),
  })) as RaportLengkap[]
}

// RLS membatasi hasil: anggota hanya melihat raportnya sendiri yang Terbit/Arsip.
export async function getRaportSaya(profilId: string): Promise<RaportLengkap[]> {
  const supabase = await getClient()
  if (!supabase) return []
  const headers = await safeFetch<any>(
    supabase
      .from('raport_atlet')
      .select('*')
      .eq('profil_id', profilId)
      .neq('status', 'Draft')
      .order('tanggal', { ascending: false }) as any,
    'raport saya',
  )
  return raportLengkap(supabase, headers)
}

export async function getRaportDetail(id: string): Promise<RaportLengkap | null> {
  const supabase = await getClient()
  if (!supabase) return null
  try {
    const { data, error } = await supabase
      .from('raport_atlet')
      .select('*')
      .eq('id', id)
      .single()
    if (error && error.code !== 'PGRST116') {
      console.error('[data] detail raport gagal:', error)
    }
    if (!data) return null
    const [detail] = await raportLengkap(supabase, [data])
    return detail ?? null
  } catch (error) {
    console.error('[data] detail raport error:', error)
    return null
  }
}

export async function getDashboardStats() {
  const supabase = await getClient()
  if (!supabase) {
    return {
      anggota: 0,
      kegiatan: 0,
      berita: 0,
      media: 0,
      iuran: 0,
      program_latihan: 0,
      program_khusus: 0,
      prestasi: 0,
      sanggar_fokus: 0,
      sanggar_penampilan: 0,
      raport_atlet: 0,
    }
  }

  const tables = [
    'anggota',
    'kegiatan',
    'berita',
    'media',
    'iuran',
    'program_latihan',
    'program_khusus',
    'prestasi',
    'sanggar_fokus',
    'sanggar_penampilan',
    'raport_atlet',
  ]
  const counts = await Promise.all(
    tables.map((table) =>
      supabase.from(table).select('*', { count: 'exact', head: true }),
    ),
  )
  const result: Record<string, number> = {}
  tables.forEach((table, index) => {
    const { count, error } = counts[index]
    if (error) console.error(`[data] statistik ${table} gagal:`, error)
    result[table] = count ?? 0
  })
  return result
}
