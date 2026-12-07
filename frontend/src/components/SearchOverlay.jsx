import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import { imgSrc, inr } from '../lib/format'

export default function SearchOverlay({ onClose }) {
  const [q, setQ] = useState('')
  const [debounced, setDebounced] = useState('')
  const ref = useRef(null)
  const nav = useNavigate()

  useEffect(() => { ref.current?.focus() }, [])
  useEffect(() => { const t = setTimeout(() => setDebounced(q.trim()), 220); return () => clearTimeout(t) }, [q])
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = '' }
  }, [onClose])

  const { data, isFetching } = useQuery({
    queryKey: ['search', debounced], enabled: debounced.length >= 2,
    queryFn: () => api('/products', { params: { q: debounced, limit: 6 }, auth: false }),
  })

  const submit = (e) => { e.preventDefault(); if (q.trim()) { nav(`/shop?q=${encodeURIComponent(q.trim())}`); onClose() } }

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()} role="dialog" aria-modal="true" aria-label="Search">
      <div className="search-box">
        <form onSubmit={submit} role="search">
          <input ref={ref} className="search-input" placeholder="Search mugs, platters, glazes…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search products" />
        </form>
        <div className="search-results">
          {debounced.length < 2 && (
            <div className="search-tags">
              {['Mug', 'Dinner plate', 'Platter', 'Bowl', 'Fondue', 'Cobalt'].map((t) => (
                <button key={t} className="pill" onClick={() => setQ(t)}>{t}</button>
              ))}
            </div>
          )}
          {debounced.length >= 2 && data?.items.map((p) => (
            <Link key={p.slug} to={`/product/${p.slug}`} className="search-item" onClick={onClose}>
              <img src={imgSrc(p.images[0], 'w480')} alt="" loading="lazy" />
              <span style={{ flex: 1 }}><b>{p.name}</b><small className="muted">{p.category.name}</small></span>
              <span className="price" style={{ fontSize: 15 }}>{inr(p.price)}</span>
            </Link>
          ))}
          {debounced.length >= 2 && !isFetching && data?.items.length === 0 && <p className="search-empty">No pieces match “{debounced}”.</p>}
          {debounced.length >= 2 && data?.total > 6 && (
            <Link to={`/shop?q=${encodeURIComponent(debounced)}`} className="search-item" onClick={onClose}><b style={{ fontFamily: 'var(--sans)', fontSize: 13 }}>See all {data.total} results →</b></Link>
          )}
        </div>
      </div>
    </div>
  )
}
