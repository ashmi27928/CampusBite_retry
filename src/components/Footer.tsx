import { Link, useLocation } from 'react-router-dom'
import { docsUrl, REPO_URL } from '@/lib/utils'

// Add an email or a social page here once the account exists. Nothing shows until then.
const contacts: { label: string; href: string }[] = [
  { label: 'Report a problem', href: `${REPO_URL}/issues` },
  { label: 'GitHub', href: REPO_URL },
]

const docs = (links: [string, string][]) => links.map(([label, page]) => ({ label, href: docsUrl(page) }))

const columns = [
  { title: 'Nomu', links: docs([['What is Nomu?', 'what-is-nomu'], ['Quick start', 'quick-start'], ['Add it to your phone', 'install'], ['Photo credits', 'photo-credits']]) },
  { title: 'For outlets', links: docs([['Join Nomu', 'contact'], ['Vendor guide', 'vendor-guide']]) },
  { title: 'Help', links: docs([['Student guide', 'student-guide'], ['Common questions', 'faq'], ['Troubleshooting', 'troubleshooting']]) },
  { title: 'Legal', links: docs([['Terms', 'terms'], ['Privacy', 'privacy'], ['Refunds', 'refunds'], ['Security', 'security']]) },
  { title: 'Contact', links: contacts },
]

/** Only on the two pages people arrive at, so it never gets in the way of ordering. */
export function Footer() {
  if (!['/', '/outlets'].includes(useLocation().pathname)) return null
  return (
    <footer className="on-dark bg-ink text-white">
      <div className="mx-auto max-w-6xl px-5 pb-8 pt-12 md:px-4 md:pt-16">
        <Link to="/" translate="no" className="inline-flex min-h-11 items-center gap-2 text-3xl font-extrabold tracking-tight">
          <img src="/favicon.svg" alt="" width={34} height={34} />
          nomu
        </Link>
        <div className="mt-6 grid grid-cols-2 gap-x-6 gap-y-8 md:mt-10 md:grid-cols-5">
          {columns.map(({ title, links }) => (
            <div key={title}>
              <h2 className="text-lg">{title}</h2>
              <ul className="mt-1">
                {links.map(({ label, href }) => (
                  <li key={label}><a href={href} className="inline-flex min-h-11 items-center text-white/70 transition-colors hover:text-white">{label}</a></li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-10 border-t border-white/15 pt-6 text-sm text-white/70">
          <p>Made by students at SRM AP. Nomu is a student project, not an official service of SRM University, AP.</p>
          <p className="mt-1">Outlet names belong to their owners. Food photos and videos are examples.</p>
        </div>
      </div>
    </footer>
  )
}
