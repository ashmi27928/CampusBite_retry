import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { Navbar } from '@/components/Navbar'
import Landing from '@/pages/Landing'
import { Login } from '@/pages/Login'
import Outlets from '@/pages/Outlets'
import OutletDetail from '@/pages/OutletDetail'
import { CartPage } from '@/pages/Cart'
import { Checkout } from '@/pages/Checkout'
import { StudentOrders } from '@/pages/student/Orders'
import { OrderDetailPage } from '@/pages/student/OrderDetail'
import { VendorOrders, VendorOrderPage } from '@/pages/vendor/Orders'
import { VendorMenu } from '@/pages/vendor/Menu'
import { AdminOutlets } from '@/pages/admin/Outlets'
import { EmptyState } from '@/components/ui/EmptyState'
import { RequireAuth } from '@/components/RequireAuth'
import { AuthProvider } from '@/contexts/AuthContext'
import { CartProvider } from '@/contexts/CartContext'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const queryClient = new QueryClient()

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <CartProvider>
          <BrowserRouter>
            <div className="min-h-screen pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0">
              <a href="#main" className="sr-only z-50 rounded-lg bg-white px-4 py-3 focus:not-sr-only focus:fixed focus:left-4 focus:top-4">Skip to content</a>
              <Navbar />
              <main id="main">
              <Routes>
                <Route path="/" element={<Landing />} />
                <Route path="/login" element={<Login />} />
                <Route path="/outlets" element={<Outlets />} />
                <Route path="/outlets/:outletId" element={<OutletDetail />} />
                <Route path="/cart" element={<CartPage />} />
                <Route path="/checkout" element={<RequireAuth><Checkout /></RequireAuth>} />
                <Route path="/student/orders" element={<RequireAuth><StudentOrders /></RequireAuth>} />
                <Route path="/student/orders/:orderId" element={<RequireAuth><OrderDetailPage /></RequireAuth>} />
                <Route path="/vendor" element={<RequireAuth role="vendor"><VendorOrders /></RequireAuth>} />
                <Route path="/vendor/menu" element={<RequireAuth role="vendor"><VendorMenu /></RequireAuth>} />
                <Route path="/vendor/orders/:orderId" element={<RequireAuth role="vendor"><VendorOrderPage /></RequireAuth>} />
                <Route path="/admin" element={<RequireAuth role="admin"><AdminOutlets /></RequireAuth>} />
                <Route path="*" element={<EmptyState title="Page not found" hint="Check the address, or use the menu." />} />
              </Routes>
              </main>
            </div>
          </BrowserRouter>
        </CartProvider>
      </AuthProvider>
    </QueryClientProvider>
  )
}
