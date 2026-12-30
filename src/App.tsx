import { lazy, Suspense, useEffect, useLayoutEffect, useRef } from 'react'
import { BrowserRouter, Navigate, Routes, Route, useLocation, useNavigationType } from 'react-router-dom'
import { Navbar } from '@/components/Navbar'
import { Footer } from '@/components/Footer'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { Login } from '@/pages/Login'
import Outlets from '@/pages/Outlets'
import OutletDetail from '@/pages/OutletDetail'
import { CartPage } from '@/pages/Cart'
import { Checkout } from '@/pages/Checkout'
import { StudentOrders } from '@/pages/student/Orders'
import { OrderDetailPage } from '@/pages/student/OrderDetail'
import { EmptyState } from '@/components/ui/EmptyState'
import { RequireAuth } from '@/components/RequireAuth'
import { PageSkeleton } from '@/components/ui/Skeleton'
import { Tabs } from '@/components/Tabs'
import { AuthProvider, useAuth } from '@/contexts/AuthContext'
import { CartProvider } from '@/contexts/CartContext'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

// Loaded when first opened, so students don't download the outlet and admin pages
const page = <K extends string>(load: () => Promise<Record<K, React.ComponentType>>, name: K) =>
  lazy(() => load().then((m) => ({ default: m[name] })))
const Landing = lazy(() => import('@/pages/Landing'))
const Profile = page(() => import('@/pages/Profile'), 'Profile')
const Help = page(() => import('@/pages/Help'), 'Help')
const VendorOrders = page(() => import('@/pages/vendor/Orders'), 'VendorOrders')
const VendorOrderPage = page(() => import('@/pages/vendor/Orders'), 'VendorOrderPage')
const VendorMenu = page(() => import('@/pages/vendor/Menu'), 'VendorMenu')
const VendorDay = page(() => import('@/pages/vendor/Day'), 'VendorDay')
const VendorFeedback = page(() => import('@/pages/vendor/Feedback'), 'VendorFeedback')
const VendorSettings = page(() => import('@/pages/vendor/Settings'), 'VendorSettings')
const AdminOutlets = page(() => import('@/pages/admin/Outlets'), 'AdminOutlets')
const AdminResults = page(() => import('@/pages/admin/Results'), 'AdminResults')
const AdminUsers = page(() => import('@/pages/admin/Users'), 'AdminUsers')
const AdminHelp = page(() => import('@/pages/admin/HelpInbox'), 'AdminHelp')
const AdminHistory = page(() => import('@/pages/admin/History'), 'AdminHistory')
const AdminProblems = page(() => import('@/pages/admin/Problems'), 'AdminProblems')

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // By default a request waits silently while offline, and the page would say there is nothing there
      networkMode: 'always',
      refetchOnReconnect: true,
      // PGRST116: no such row. Asking again won't find it
      retry: (count, error) => count < 3 && navigator.onLine && (error as { code?: string }).code !== 'PGRST116',
    },
    mutations: { networkMode: 'always' }, // or a tap made offline would be sent much later
  },
})

// First match wins, so longer paths come first
const titles: [string, string][] = [
  ['/outlets/', 'Menu'],
  ['/outlets', 'Outlets'],
  ['/cart', 'Your cart'],
  ['/checkout', 'Choose a pickup time'],
  ['/student/orders/', 'Your order'],
  ['/student/orders', 'My orders'],
  ['/vendor/orders/', 'Order'],
  ['/vendor/menu', 'Manage menu'],
  ['/vendor/day', 'Sales'],
  ['/vendor/feedback', 'Feedback'],
  ['/vendor/settings', 'Outlet settings'],
  ['/vendor', 'Outlet orders'],
  ['/admin/results', 'Trial results'],
  ['/admin/users', 'Users'],
  ['/admin/help', 'Help messages'],
  ['/admin/history', 'History'],
  ['/admin/problems', 'Problems'],
  ['/admin', 'Manage outlets'],
  ['/profile', 'Profile'],
  ['/help', 'Help'],
  ['/login', 'Sign up or log in'],
]
const homeTitle = document.title

/** Names each page in the tab and opens it at the top. Going back keeps the browser's own scroll position. */
function PageChange() {
  const { pathname } = useLocation()
  const type = useNavigationType()
  useEffect(() => {
    const title = titles.find(([path]) => pathname.startsWith(path))?.[1]
    document.title = title ? `${title} - Nomu` : homeTitle
  }, [pathname])
  useLayoutEffect(() => {
    if (type !== 'POP') window.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname, type])
  const last = useRef(pathname)
  useEffect(() => {
    if (last.current === pathname) return
    last.current = pathname
    // Screen readers and the keyboard continue from the new page, not from the link that opened it
    const main = document.getElementById('main')!
    if (!main.contains(document.activeElement)) main.focus({ preventScroll: true })
  }, [pathname])
  return null
}

/** A page that breaks or doesn't load leaves the menu, so people can still go somewhere else. */
function PageErrors({ children }: { children: React.ReactNode }) {
  return <ErrorBoundary key={useLocation().pathname}>{children}</ErrorBoundary>
}

/** Visitors see what Nomu is. People who are logged in go straight to the food. */
function Home() {
  const { user, loading } = useAuth()
  if (user) return <Navigate to="/outlets" replace />
  if (loading) return <PageSkeleton />
  return <Landing />
}

const vendorTabs: [string, string][] = [['/vendor', 'Orders'], ['/vendor/day', 'Sales'], ['/vendor/menu', 'Menu'], ['/vendor/feedback', 'Feedback'], ['/vendor/settings', 'Settings']]
const vendor = (content: React.ReactNode) => <RequireAuth role="vendor"><Tabs label="Your outlet" links={vendorTabs} />{content}</RequireAuth>
const adminTabs: [string, string][] = [['/admin', 'Outlets'], ['/admin/users', 'Users'], ['/admin/help', 'Help'], ['/admin/results', 'Results'], ['/admin/history', 'History'], ['/admin/problems', 'Problems']]
const admin = (content: React.ReactNode) => <RequireAuth role="admin"><Tabs label="Admin" links={adminTabs} />{content}</RequireAuth>

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <CartProvider>
          <BrowserRouter>
            <PageChange />
            <div className="min-h-screen has-[nav]:pb-[calc(4rem+env(safe-area-inset-bottom))] md:has-[nav]:pb-0">
              <a href="#main" className="sr-only z-50 rounded-lg bg-white px-4 py-3 focus:not-sr-only focus:fixed focus:left-4 focus:top-4">Skip to content</a>
              <Navbar />
              <main id="main" tabIndex={-1} className="outline-none">
              <PageErrors>
              <Suspense fallback={<PageSkeleton />}>
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/login" element={<Login />} />
                <Route path="/outlets" element={<RequireAuth><Outlets /></RequireAuth>} />
                <Route path="/outlets/:outletId" element={<RequireAuth><OutletDetail /></RequireAuth>} />
                <Route path="/cart" element={<RequireAuth><CartPage /></RequireAuth>} />
                <Route path="/checkout" element={<RequireAuth><Checkout /></RequireAuth>} />
                <Route path="/student/orders" element={<RequireAuth><StudentOrders /></RequireAuth>} />
                <Route path="/student/orders/:orderId" element={<RequireAuth><OrderDetailPage /></RequireAuth>} />
                <Route path="/profile" element={<RequireAuth><Profile /></RequireAuth>} />
                <Route path="/help" element={<RequireAuth><Help /></RequireAuth>} />
                <Route path="/vendor" element={vendor(<VendorOrders />)} />
                <Route path="/vendor/menu" element={vendor(<VendorMenu />)} />
                <Route path="/vendor/day" element={vendor(<VendorDay />)} />
                <Route path="/vendor/feedback" element={vendor(<VendorFeedback />)} />
                <Route path="/vendor/settings" element={vendor(<VendorSettings />)} />
                <Route path="/vendor/orders/:orderId" element={vendor(<VendorOrderPage />)} />
                <Route path="/admin" element={admin(<AdminOutlets />)} />
                <Route path="/admin/results" element={admin(<AdminResults />)} />
                <Route path="/admin/users" element={admin(<AdminUsers />)} />
                <Route path="/admin/help" element={admin(<AdminHelp />)} />
                <Route path="/admin/history" element={admin(<AdminHistory />)} />
                <Route path="/admin/problems" element={admin(<AdminProblems />)} />
                <Route path="*" element={<EmptyState title="Page not found" hint="Check the address, or use the menu." />} />
              </Routes>
              </Suspense>
              </PageErrors>
              </main>
              <Footer />
            </div>
          </BrowserRouter>
        </CartProvider>
      </AuthProvider>
    </QueryClientProvider>
  )
}
