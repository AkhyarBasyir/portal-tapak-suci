import { redirect } from 'next/navigation'
import { getSessionProfile } from '@/lib/auth'
import DashboardShell from '@/components/dashboard-shell'

export const dynamic = 'force-dynamic'

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await getSessionProfile()
  if (!session) redirect('/login')

  return (
    <DashboardShell
      role={session.profile.role}
      fullName={session.profile.full_name}
      email={session.profile.email ?? session.user.email ?? null}
    >
      {children}
    </DashboardShell>
  )
}
