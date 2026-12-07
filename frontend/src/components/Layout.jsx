import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { Bag, Close, Heart, Menu, Search, User } from './Icons'
import SearchOverlay from './SearchOverlay'
import { useAuth } from '../context/Auth'
import { useCart } from '../context/Cart'
import { useWishlist } from '../context/Wishlist'

const NAV = [['/shop', 'Shop All'], ['/categories', 'Categories'], ['/guild', 'Artisan Guild'], ['/studio', 'Studio Archive']]

function Header() {
  const [scrolled, setScrolled] = useState(false)
  const [search, setSearch] = useState(false)
  const [open, setOpen] = useState(false)
  const { user } = useAuth()
  const { count } = useCart()
  const wish = useWishlist()
  const { pathname } = useLocation()

  useEffect(() => { const on = () => setScrolled(window.scrollY > 4); on(); window.addEventListener('scroll', on, { passive: true }); return () => window.removeEventListener('scroll', on) }, [])
  useEffect(() => setOpen(false), [pathname])
  useEffect(() => {
    const on = (e) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearch(true) } }
    window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on)
  }, [])

  return (
    <>
      <div className="announce">Complimentary shipping across India on orders over ₹2,500 • Hand-thrown in Khurja</div>
      <header className={`header ${scrolled ? 'scrolled' : ''}`}>
        <div className="container header-in">
          <Link to="/" className="logo" aria-label="Maati home">Maati</Link>
          <nav className="nav" aria-label="Primary">
            {NAV.map(([to, label]) => <NavLink key={to} to={to} className={({ isActive }) => (isActive ? 'active' : '')}>{label}</NavLink>)}
          </nav>
          <div className="actions">
            <button className="icon-btn" onClick={() => setSearch(true)} aria-label="Search"><Search /></button>
            {user?.app_metadata?.role === 'admin' && <Link to="/admin" className="nav-admin">Admin</Link>}
            <Link to={user ? '/account' : '/login'} className="icon-btn" aria-label={user ? 'My account' : 'Sign in'}><User /></Link>
            <Link to="/wishlist" className="icon-btn" aria-label={`Wishlist, ${wish.count} items`}><Heart />{wish.count > 0 && <span className="badge">{wish.count}</span>}</Link>
            <Link to="/cart" className="icon-btn" aria-label={`Shopping bag, ${count} items`}><Bag />{count > 0 && <span className="badge">{count}</span>}</Link>
            <button className="icon-btn burger" onClick={() => setOpen((o) => !o)} aria-label="Menu" aria-expanded={open}>{open ? <Close /> : <Menu />}</button>
          </div>
        </div>
        {open && <nav className="mobile-nav" aria-label="Mobile">{NAV.map(([to, l]) => <Link key={to} to={to}>{l}</Link>)}<Link to={user ? '/account' : '/login'}>{user ? 'My account' : 'Sign in'}</Link><Link to="/track">Track order</Link></nav>}
      </header>
      {search && <SearchOverlay onClose={() => setSearch(false)} />}
    </>
  )
}

function Footer() {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <Link to="/" className="logo">Maati</Link>
            <p style={{ marginTop: 14 }}>Heirloom-grade stoneware, hand-thrown and kiln-fired in Khurja, Uttar Pradesh. Sustaining over 40 potters' families.</p>
            <div className="footer-pay"><span>UPI</span><span>Cards</span><span>NetBanking</span><span>EMI</span><span>COD</span></div>
          </div>
          <div><h4>Collections</h4><ul><li><Link to="/shop?category=cups-kulhars">Morning Cups</Link></li><li><Link to="/shop?category=dinner-sets">Dinner Sets</Link></li><li><Link to="/shop?category=serving-platters">Serving Platters</Link></li><li><Link to="/shop?category=studio-drops">Studio Drops</Link></li></ul></div>
          <div><h4>The Atelier</h4><ul><li><Link to="/guild">The Artisan Guild</Link></li><li><Link to="/studio">Studio Archive</Link></li><li><Link to="/studio#workshops">Workshops</Link></li><li><Link to="/contact">Bespoke Orders</Link></li></ul></div>
          <div><h4>Help</h4><ul><li><Link to="/track">Track your order</Link></li><li><Link to="/shipping-returns">Shipping & returns</Link></li><li><Link to="/care">Care & vitrification</Link></li><li><Link to="/contact">Contact us</Link></li></ul></div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} Maati Artisanal Ceramics. Hand-thrown in Khurja, India.</span>
          <span style={{ display: 'flex', gap: 18 }}><Link to="/privacy">Privacy</Link><Link to="/terms">Terms of Craft</Link><span>All prices in INR (₹)</span></span>
        </div>
      </div>
    </footer>
  )
}

export default function Layout() {
  const { pathname } = useLocation()
  useEffect(() => { if (!window.location.hash) window.scrollTo(0, 0) }, [pathname])
  return (
    <>
      <a href="#main" className="skip">Skip to content</a>
      <Header />
      <main id="main"><Outlet /></main>
      <Footer />
    </>
  )
}
