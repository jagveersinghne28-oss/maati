import { Link } from 'react-router-dom'
import Img from './Img'
import { Heart } from './Icons'
import { inr } from '../lib/format'
import { useCart } from '../context/Cart'
import { useWishlist } from '../context/Wishlist'
import { useToast } from '../context/Toast'

export default function ProductCard({ p, eager = false, sizes }) {
  const { add } = useCart()
  const wish = useWishlist()
  const toast = useToast()
  const liked = wish.has(p.slug)
  const sold = p.stock <= 0
  const reserve = /reserve|limited/i.test(p.badge || '')
  const quick = () => { add(p.slug, 1); toast.success(`${p.name} added to your bag`, { action: { label: 'View bag', to: '/cart' } }) }

  return (
    <article className="pcard">
      <Link to={`/product/${p.slug}`} className="pcard-media" aria-label={p.name}>
        {(p.badge || sold) && <span className={`pcard-badge ${sold ? 'sold' : reserve ? 'reserve' : ''}`}>{sold ? 'Sold out' : p.badge}</span>}
        <Img id={p.images[0]} alt={p.name} eager={eager} sizes={sizes} />
        {p.images[1] && <Img id={p.images[1]} alt="" className="alt" sizes={sizes} />}
      </Link>
      <button className={`icon-btn wish ${liked ? 'on' : ''}`} aria-pressed={liked} aria-label={liked ? `Remove ${p.name} from wishlist` : `Save ${p.name} to wishlist`}
        onClick={() => { const on = wish.toggle(p.slug); toast.show(on ? 'Saved to your wishlist' : 'Removed from wishlist') }}>
        <Heart filled={liked} size={18} />
      </button>
      {!sold && <button className="btn btn-sm pcard-quick" onClick={quick}>Quick add</button>}
      <div className="pcard-body">
        <div className="pcard-top">
          <Link to={`/product/${p.slug}`} className="pcard-name">{p.name}</Link>
          <span className="price" style={{ fontSize: 15, whiteSpace: 'nowrap' }}>{inr(p.price)}</span>
        </div>
        <span className="pcard-spec">{p.spec}</span>
      </div>
    </article>
  )
}

export function ProductGridSkeleton({ n = 8 }) {
  return (
    <div className="grid-4" aria-busy="true">
      {Array.from({ length: n }, (_, i) => (
        <div key={i}><div className="skeleton" style={{ aspectRatio: '3/4' }} /><div className="skeleton" style={{ height: 18, marginTop: 14, width: '70%' }} /></div>
      ))}
    </div>
  )
}
