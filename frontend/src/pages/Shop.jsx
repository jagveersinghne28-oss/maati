import { useSearchParams } from 'react-router-dom'
import { useQuery, keepPreviousData } from '@tanstack/react-query'
import Seo from '../components/Seo'
import ProductCard, { ProductGridSkeleton } from '../components/ProductCard'
import NewsletterSection from '../components/Newsletter'
import { api } from '../lib/api'

const SORTS = [['featured', 'Curated / Kiln fresh'], ['newest', 'Newest'], ['price-asc', 'Price: low to high'], ['price-desc', 'Price: high to low'], ['rating', 'Top rated']]

export default function Shop() {
  const [sp, setSp] = useSearchParams()
  const category = sp.get('category') || ''
  const glaze = sp.get('glaze') || ''
  const sort = sp.get('sort') || 'featured'
  const ready = sp.get('ready') === '1'
  const q = sp.get('q') || ''
  const set = (k, v) => setSp((cur) => { const n = new URLSearchParams(cur); v ? n.set(k, v) : n.delete(k); return n }, { replace: true })

  const cats = useQuery({ queryKey: ['categories'], queryFn: () => api('/categories', { auth: false }), staleTime: 300_000 })
  const glazes = useQuery({ queryKey: ['glazes'], queryFn: () => api('/glazes', { auth: false }), staleTime: 300_000 })
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['products', { category, glaze, sort, ready, q }], placeholderData: keepPreviousData,
    queryFn: () => api('/products', { auth: false, params: { category, glaze, sort, ready: ready || undefined, q } }),
  })
  const total = (cats.data || []).reduce((n, c) => n + c.count, 0)
  const activeCat = cats.data?.find((c) => c.slug === category)
  const items = data?.items || []
  const half = Math.min(8, Math.ceil(items.length / 2))

  return (
    <>
      <Seo title={activeCat ? activeCat.name : q ? `Search: ${q}` : 'Shop All Studio Pieces'} description="Hand-thrown stoneware mugs, dinner plates, platters and studio drops from Khurja. Filter by category and glaze." />
      <div className="container">
        <header className="page-head">
          <span className="eyebrow">{activeCat ? 'Collection' : 'Permanent studio collection'}</span>
          <h1>{q ? <>Results for <em>“{q}”</em></> : activeCat ? <>{activeCat.name.split(' ').slice(0, -1).join(' ')} <em>{activeCat.name.split(' ').slice(-1)}</em></> : <>Shop All <em>Studio Pieces</em></>}</h1>
          <p className="lede">Wheel-thrown in small batches by master potters in Khurja using indigenous alluvial clay and mineral glazes, then vitrified at 1,200°C for quiet daily ritual.</p>
        </header>
        <div className="filters">
          <div className="pills" role="group" aria-label="Category">
            <button className="pill" aria-pressed={!category} onClick={() => set('category', '')}>All pieces ({total})</button>
            {(cats.data || []).map((c) => <button key={c.slug} className="pill" aria-pressed={category === c.slug} onClick={() => set('category', c.slug)}>{c.name}</button>)}
          </div>
          <div className="selects">
            <label>Glaze
              <select value={glaze} onChange={(e) => set('glaze', e.target.value)}>
                <option value="">All glazes</option>
                {(glazes.data || []).map((g) => <option key={g.slug} value={g.slug}>{g.name}</option>)}
              </select>
            </label>
            <label>Sort
              <select value={sort} onChange={(e) => set('sort', e.target.value === 'featured' ? '' : e.target.value)}>
                {SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </label>
            <button className="pill" aria-pressed={ready} onClick={() => set('ready', ready ? '' : '1')}>Ready to ship</button>
          </div>
        </div>
        {isError && <div className="alert alert-error">{error.message} <button className="ulink" onClick={() => refetch()}>Retry</button></div>}
        {isLoading ? <ProductGridSkeleton n={8} /> : items.length === 0 ? (
          <div className="empty"><h3>No pieces match these filters</h3><p className="muted">Try clearing a filter or searching for something else.</p><button className="btn" onClick={() => setSp({})}>Clear filters</button></div>
        ) : (
          <>
            <p className="hint" aria-live="polite" style={{ marginBottom: 16 }}>{data.total} piece{data.total === 1 ? '' : 's'}</p>
            <div className="grid-4">{items.slice(0, half).map((p, i) => <ProductCard key={p.slug} p={p} eager={i < 4} />)}</div>
            {items.length > half && (
              <>
                <div className="quote-band"><div className="container">
                  <span className="eyebrow">Khurja provenance • Master potter's note</span>
                  <blockquote>“Every vessel remembers the hand that centered it and the flame that tempered it. No two kiln openings ever sing the exact same note.”</blockquote>
                  <small className="muted" style={{ letterSpacing: '.14em', textTransform: 'uppercase', fontSize: 10 }}>— Harish Kumar, third-generation master potter, Khurja Guild</small>
                </div></div>
                <div className="grid-4">{items.slice(half).map((p) => <ProductCard key={p.slug} p={p} />)}</div>
              </>
            )}
          </>
        )}
      </div>
      <div style={{ height: 72 }} />
      <NewsletterSection />
    </>
  )
}
