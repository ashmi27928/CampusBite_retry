import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { Navbar } from '@/components/Navbar'
import { Landing } from '@/pages/Landing'
import { Login } from '@/pages/Login'
import { Register } from '@/pages/Register'
import { Outlets } from '@/pages/Outlets'
import OutletDetail from '@/pages/OutletDetail'
import { CartPage } from '@/pages/Cart'
import { Checkout } from '@/pages/Checkout'
import { StudentOrders } from '@/pages/student/Orders'
import { OrderDetailPage } from '@/pages/student/OrderDetail'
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
            <div className="min-h-screen bg-cream-50">
              <Navbar />
              <Routes>
                <Route path="/" element={<Landing />} />
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
                <Route path="/outlets" element={<Outlets />} />
                <Route path="/outlets/:outletId" element={<OutletDetail />} />
                <Route path="/cart" element={<CartPage />} />
                <Route path="/checkout" element={<Checkout />} />
                <Route path="/student/orders" element={<StudentOrders />} />
                <Route path="/student/orders/:orderId" element={<OrderDetailPage />} />
                <Route path="*" element={<Landing />} />
              </Routes>
            </div>
          </BrowserRouter>
        </CartProvider>
      </AuthProvider>
    </QueryClientProvider>
  )
}
