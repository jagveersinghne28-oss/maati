import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import { RequireAuth } from './components/Guards'
import { Loading } from './components/Bits'
import Home from './pages/Home'

const lazyPage = (f) => lazy(f)
const Shop = lazyPage(() => import('./pages/Shop'))
const Categories = lazyPage(() => import('./pages/Categories'))
const Product = lazyPage(() => import('./pages/Product'))
const Guild = lazyPage(() => import('./pages/Guild'))
const Studio = lazyPage(() => import('./pages/Studio'))
const Cart = lazyPage(() => import('./pages/Cart'))
const Checkout = lazyPage(() => import('./pages/Checkout'))
const Order = lazyPage(() => import('./pages/Order'))
const Track = lazyPage(() => import('./pages/Track'))
const Wishlist = lazyPage(() => import('./pages/Wishlist'))
const Account = lazyPage(() => import('./pages/Account'))
const Login = lazyPage(() => import('./pages/Login'))
const { AuthCallback, ForgotPassword, ResetPassword } = {
  AuthCallback: lazyPage(() => import('./pages/AuthPages').then((m) => ({ default: m.AuthCallback }))),
  ForgotPassword: lazyPage(() => import('./pages/AuthPages').then((m) => ({ default: m.ForgotPassword }))),
  ResetPassword: lazyPage(() => import('./pages/AuthPages').then((m) => ({ default: m.ResetPassword }))),
}
const Admin = lazyPage(() => import('./pages/Admin'))
const Contact = lazyPage(() => import('./pages/Contact'))
const Info = lazyPage(() => import('./pages/Info'))
const NotFound = lazyPage(() => import('./pages/NotFound'))

export default function App() {
  return (
    <Suspense fallback={<Loading />}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="shop" element={<Shop />} />
          <Route path="categories" element={<Categories />} />
          <Route path="product/:slug" element={<Product />} />
          <Route path="guild" element={<Guild />} />
          <Route path="studio" element={<Studio />} />
          <Route path="cart" element={<Cart />} />
          <Route path="checkout" element={<Checkout />} />
          <Route path="order/:number" element={<Order />} />
          <Route path="track" element={<Track />} />
          <Route path="wishlist" element={<Wishlist />} />
          <Route path="account" element={<RequireAuth><Account /></RequireAuth>} />
          <Route path="login" element={<Login />} />
          <Route path="auth/callback" element={<AuthCallback />} />
          <Route path="forgot-password" element={<ForgotPassword />} />
          <Route path="reset-password" element={<ResetPassword />} />
          <Route path="admin" element={<Admin />} />
          <Route path="contact" element={<Contact />} />
          <Route path="terms" element={<Info page="terms" />} />
          <Route path="privacy" element={<Info page="privacy" />} />
          <Route path="shipping-returns" element={<Info page="shipping" />} />
          <Route path="care" element={<Info page="care" />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </Suspense>
  )
}
