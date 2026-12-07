import { Link } from 'react-router-dom'
import Seo from '../components/Seo'

export default function NotFound() {
  return (
    <div className="container notfound">
      <Seo title="Page not found" />
      <h1>404</h1>
      <h2>This vessel isn't on our shelves.</h2>
      <p className="muted" style={{ margin: '14px 0 28px' }}>The page you're looking for may have been moved or sold out of the kiln.</p>
      <Link to="/shop" className="btn">Browse the collection</Link>
    </div>
  )
}
