import { Link, useSearchParams } from 'react-router-dom'
import Seo from '../components/Seo'
import { Loading } from '../components/Bits'
import { useAuth } from '../context/Auth'
import { Categories, Dashboard, Glazes, Orders, Products, Promos, Team, Workshops } from './admin/Sections'
import Inbox from './admin/Inbox'

const TABS = [['dashboard', 'Dashboard'], ['orders', 'Orders'], ['products', 'Products'], ['categories', 'Categories'], ['glazes', 'Glazes'], ['promos', 'Promo codes'], ['workshops', 'Workshops'], ['inbox', 'Inbox & reviews'], ['team', 'Team']]

export default function Admin() {
  const { user, loading } = useAuth()
  const [sp, setSp] = useSearchParams()
  const tab = TABS.some(([k]) => k === sp.get('tab')) ? sp.get('tab') : 'dashboard'
  const go = (t) => setSp({ tab: t })
  if (loading) return <Loading />
  if (!user) return (
    <div className="container section center"><Seo title="Admin" /><h1 style={{ fontSize: 36 }}>Admin sign-in required</h1>
      <Link to="/login" state={{ from: '/admin' }} className="btn" style={{ marginTop: 20 }}>Sign in</Link></div>
  )
  // UI gate only - every /api/admin route independently verifies the role on the server.
  if (user.app_metadata?.role !== 'admin') return (
    <div className="container section center"><Seo title="Admin" /><h1 style={{ fontSize: 36 }}>Admins only</h1>
      <p className="lede" style={{ margin: '12px auto 24px' }}>This account doesn't have access to the admin console.</p><Link to="/" className="btn">Back to the store</Link></div>
  )
  const view = {
    dashboard: <Dashboard go={go} />, orders: <Orders />, products: <Products />, categories: <Categories />, glazes: <Glazes />,
    promos: <Promos />, workshops: <Workshops />, inbox: <Inbox />, team: <Team />,
  }[tab]
  return (
    <div className="container adm">
      <Seo title="Admin console" />
      <aside className="adm-nav" aria-label="Admin sections">
        <span className="eyebrow">Admin console</span>
        {TABS.map(([k, l]) => <button key={k} aria-current={tab === k ? 'page' : undefined} onClick={() => go(k)}>{l}</button>)}
        <Link to="/" className="adm-back">← View store</Link>
      </aside>
      <div className="adm-main">{view}</div>
    </div>
  )
}
