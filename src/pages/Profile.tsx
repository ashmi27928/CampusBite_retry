import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { ChevronRight } from 'lucide-react'
import { NoShowNotice } from '@/components/NoShowNotice'
import { NotifyButton } from '@/components/NotifyButton'
import { PageHead } from '@/components/PageHead'
import { Button } from '@/components/ui/Button'
import { useAuth } from '@/contexts/AuthContext'
import { docsUrl, errorText } from '@/lib/utils'
import { deleteMyAccount, downloadMyData, updateMyName } from '@/services/account'

const row = 'flex min-h-14 w-full items-center justify-between gap-4 px-4 text-left font-medium transition-colors hover:bg-wash active:bg-wash'

function Rows({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 text-lg">{title}</h2>
      <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line/70 bg-white shadow-card">{children}</ul>
    </section>
  )
}

function RowLink({ to, href, children }: { to?: string; href?: string; children: string }) {
  const content = <>{children}<ChevronRight size={20} className="shrink-0 text-ink-soft" aria-hidden /></>
  return <li>{to ? <Link to={to} className={row}>{content}</Link> : <a href={href} className={row}>{content}</a>}</li>
}

function NameForm() {
  const { profile, refreshProfile } = useAuth()
  const [name, setName] = useState(profile?.full_name ?? '')
  const save = useMutation({ mutationFn: () => updateMyName(name).then(refreshProfile) })
  const changed = name.trim() !== (profile?.full_name ?? '')

  return (
    <form className="card" onSubmit={(e) => { e.preventDefault(); save.mutate() }}>
      <label className="block font-semibold">Name
        <input required value={name} onChange={(e) => { setName(e.target.value); save.reset() }} maxLength={60} autoComplete="name" className="input mt-1 font-normal" />
      </label>
      <p className="mt-1.5 text-sm text-ink-soft">The outlet sees your first name on your orders.</p>
      {save.error && <p role="alert" className="mt-3 text-red-700">{errorText(save.error)}</p>}
      <p role="status" className={save.isSuccess ? 'mt-3 font-semibold text-ready' : undefined}>{save.isSuccess && 'Name saved.'}</p>
      {changed && <Button className="mt-4 w-full" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save name'}</Button>}
      <p className="mt-4 border-t border-line pt-3 text-sm text-ink-soft">Email <span className="block break-words text-base text-ink">{profile?.email}</span></p>
    </form>
  )
}

function DeleteAccount({ onDeleted }: { onDeleted: () => Promise<void> }) {
  const [sure, setSure] = useState(false)
  const remove = useMutation({ mutationFn: () => deleteMyAccount().then(onDeleted) })

  if (!sure) return <li><button onClick={() => setSure(true)} className={`${row} text-red-700`}>Delete account</button></li>
  return (
    <li className="p-4">
      <h3 className="font-bold">Delete your account?</h3>
      <p className="mt-1">This deletes your name, email, ratings and help messages. You also lose your order history. Outlets keep the orders in their totals, without your name. It can’t be undone.</p>
      {remove.error && <p role="alert" className="mt-3 text-red-700">{errorText(remove.error)}</p>}
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        <Button autoFocus variant="outline" disabled={remove.isPending} onClick={() => setSure(false)}>Keep my account</Button>
        <Button className="bg-red-700 hover:bg-red-800" disabled={remove.isPending} onClick={() => remove.mutate()}>{remove.isPending ? 'Deleting…' : 'Delete my account'}</Button>
      </div>
    </li>
  )
}

export function Profile() {
  const { user, role, signOut } = useAuth()
  // A full page load, so nothing of this person's stays in memory on a shared phone
  const leave = async () => {
    await signOut()
    if (navigator.onLine) window.location.replace('/') // offline, RequireAuth opens the login page instead of the browser's error page
  }
  const out = useMutation({ mutationFn: leave })
  const download = useMutation({ mutationFn: () => downloadMyData(user!.id) })

  return (
    <>
      <PageHead title="Profile" className="max-w-2xl" />
      <div className="page max-w-2xl space-y-7">
        <NameForm />
        <NoShowNotice />
        <NotifyButton label="Turn on notifications" className="empty:hidden" />
        <Rows title="Your food">
          <RowLink to="/student/orders">My orders</RowLink>
          <RowLink href={docsUrl('install')}>Add Nomu to your phone</RowLink>
        </Rows>
        <Rows title="Help and rules">
          <RowLink to="/help">Get help</RowLink>
          <RowLink href={docsUrl('')}>Guides</RowLink>
          <RowLink href={docsUrl('terms')}>Terms</RowLink>
          <RowLink href={docsUrl('privacy')}>Privacy</RowLink>
        </Rows>
        <Rows title="Account">
          <li>
            <button className={row} disabled={download.isPending} onClick={() => download.mutate()}>{download.isPending ? 'Preparing your file…' : 'Download my data'}</button>
            {download.error && <p role="alert" className="px-4 pb-4 text-red-700">{errorText(download.error)}</p>}
          </li>
          <li><button className={row} disabled={out.isPending} onClick={() => out.mutate()}>{out.isPending ? 'Signing out…' : 'Sign out'}</button></li>
          {role !== 'admin' && <DeleteAccount onDeleted={leave} />}
        </Rows>
      </div>
    </>
  )
}
