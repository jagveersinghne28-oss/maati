import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import Seo from '../components/Seo'
import ProductCard, { ProductGridSkeleton } from '../components/ProductCard'
import { api } from '../lib/api'
import { useWishlist } from '../context/Wishlist'
import { useCart } from '../context/Cart'
import { useToast } from '../context/Toast'

export default function Wishlist() {
  const { slugs } = useWishlist()
  const { add } = useCart()
  const toast = useToast()
  const { data, isLoading } = useQuery({
    queryKey: ['wishlist-items', slugs], enabled: slugs.length > 0,
    queryFn: () => api('/products', { auth: false, params: { slugs: slugs.join(','), limit: 100 } }),
  })
  const items = (data?.items || []).filter((p) => slugs.includes(p.slug))
  return (
    <div className="container">
      <Seo title="Your Wishlist" />
      <header className="page-head">
        <span className="eyebrow">Saved for later</span><h1>Your <em>Wishlist</em></h1>
        <p className="lede">{slugs.length ? `${slugs.length} piece${slugs.length > 1 ? 's' : ''} you've set aside.` : 'Tap the heart on any piece to save it here.'}</p>
      </header>
      {slugs.length === 0 ? <div className="empty"><Link to="/shop" className="btn">Browse the collection</Link></div>
        : isLoading ? <ProductGridSkeleton n={4} />
        : <>
          <div style={{ marginBottom: 20 }}><button className="btn btn-outline btn-sm" onClick={() => { items.filter((p) => p.stock > 0).forEach((p) => add(p.slug)); toast.success('Available pieces added to your bag', { action: { label: 'View bag', to: '/cart' } }) }}>Add all to bag</button></div>
          <div className="grid-4" style={{ paddingBottom: 96 }}>{items.map((p) => <ProductCard key={p.slug} p={p} />)}</div>
        </>}
    </div>
  )
}
