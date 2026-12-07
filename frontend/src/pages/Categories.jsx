import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import Seo from '../components/Seo'
import Img from '../components/Img'
import { NewsletterForm } from '../components/Newsletter'
import { api } from '../lib/api'
import { inr } from '../lib/format'

export default function Categories() {
  const cats = useQuery({ queryKey: ['categories'], queryFn: () => api('/categories', { auth: false }), staleTime: 300_000 })
  const glazes = useQuery({ queryKey: ['glazes'], queryFn: () => api('/glazes', { auth: false }), staleTime: 300_000 })
  const products = useQuery({ queryKey: ['cat-extras'], queryFn: () => api('/products', { auth: false, params: { limit: 100 } }) })
  const second = (slug) => products.data?.items.filter((p) => p.category.slug === slug)[1]?.images[0]

  return (
    <>
      <Seo title="Categories" description="Browse Maati by vessel form: morning cups, dinner sets, serving platters and experimental studio drops." />
      <div className="container">
        <header className="page-head">
          <span className="eyebrow">Curated by vessel form</span>
          <h1>Crafted for <em>Daily Rituals</em></h1>
          <p className="lede" style={{ maxWidth: '46ch' }}>Each vessel family in our Khurja studio is shaped around a distinct cadence of living — from the quiet warmth of dawn chai in unglazed kulhars to unhurried evening feasts gathered around hand-thrown stoneware.</p>
        </header>
        {(cats.data || []).map((c, i) => (
          <section key={c.slug} className={`cat-row ${i % 2 ? 'flip' : ''}`} aria-labelledby={`c-${c.slug}`}>
            {i % 2 === 0 ? (
              <div className="cat-media-pair"><div className="cat-media" style={{ aspectRatio: '3/4' }}><Img id={c.cover_image} alt={c.name} sizes="25vw" /></div><div className="cat-media" style={{ aspectRatio: '3/4' }}><Img id={c.cover_image_2 || second(c.slug) || c.cover_image} alt="" sizes="25vw" /></div></div>
            ) : (
              <div className="cat-media" style={{ aspectRatio: '1/1' }}><Img id={c.cover_image} alt={c.name} sizes="(max-width: 820px) 100vw, 50vw" /></div>
            )}
            <div className="cat-text">
              <div className="cat-meta">Category 0{i + 1}<i /><span>{c.count} vessels</span></div>
              <h2 id={`c-${c.slug}`}>{c.name.replace(c.italic, '')}<em>{c.italic}</em></h2>
              <p>{c.tagline} {c.description}</p>
              <div className="price-range"><div><small>Price range</small><b>From {inr(c.min_price)} to {inr(c.max_price)}</b></div><span className="chip">{c.price_note}</span></div>
              <Link to={`/shop?category=${c.slug}`} className="btn">Explore collection →</Link>
            </div>
          </section>
        ))}
      </div>
      <section className="section bg-2" style={{ marginTop: 56 }}>
        <div className="container">
          <div className="sec-head"><div><span className="eyebrow">Surface &amp; alchemy</span><h2>Browse by Glaze &amp; Firing</h2></div><p>Select a mineral finish to filter vessels across all categories by their tactile surface and kiln atmosphere.</p></div>
          <div className="glaze-grid">
            {(glazes.data || []).map((g) => (
              <Link key={g.slug} to={`/shop?glaze=${g.slug}`} className="glaze-card"><i style={{ background: g.swatch }} /><span><b>{g.name}</b><span>{g.count} pieces</span></span></Link>
            ))}
          </div>
        </div>
      </section>
      <section className="section"><div className="container"><div className="news-card">
        <div><span className="eyebrow">Studio dispatch</span><h2>Private Kiln <em>Openings</em></h2><p className="lede" style={{ marginTop: 12 }}>Receive quiet invitations forty-eight hours before each Khurja firing is unsealed, along with notes from our master potters.</p></div>
        <NewsletterForm source="categories" cta="Join the list" placeholder="Your email address" />
      </div></div></section>
    </>
  )
}
