import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import Seo from '../components/Seo'
import Img from '../components/Img'
import ProductCard, { ProductGridSkeleton } from '../components/ProductCard'
import NewsletterSection from '../components/Newsletter'
import Team from '../components/Team'
import { Arrow } from '../components/Icons'
import { api } from '../lib/api'
import { inr } from '../lib/format'
import { useCart } from '../context/Cart'
import { useToast } from '../context/Toast'

export default function Home() {
  const [tab, setTab] = useState('all')
  const { add } = useCart()
  const toast = useToast()
  const featured = useQuery({ queryKey: ['featured'], queryFn: () => api('/products', { params: { featured: true, limit: 12 }, auth: false }) })
  const hero = useQuery({ queryKey: ['p', 'morning-ritualist-chai-mug'], queryFn: () => api('/products/morning-ritualist-chai-mug', { auth: false }) })
  const cats = useQuery({ queryKey: ['categories'], queryFn: () => api('/categories', { auth: false }), staleTime: 300_000 })

  const items = (featured.data?.items || []).filter((p) => tab === 'all' || (tab === 'mugs' ? p.category.slug === 'cups-kulhars' : p.category.slug !== 'cups-kulhars')).slice(0, 4)
  const h = hero.data

  return (
    <>
      <Seo description="Direct from generational artisan kilns in Khurja, Uttar Pradesh. High-fired at 1,200°C - hand-thrown mugs, dinner sets and platters, shipped shatter-proof across India." />
      <section className="hero">
        <div className="container hero-grid">
          <div>
            <span className="eyebrow rule">Est. 1388 Khurja pottery cluster</span>
            <h1>Earth, Water <em>&amp; Fire</em> Shaped for Mindful Living.</h1>
            <p className="lede">Direct from generational artisan kilns in Khurja, Uttar Pradesh. High-fired at 1,200°C for exceptional tactile density, safe culinary rituals, and timeless quiet luxury.</p>
            <div className="hero-cta">
              <Link to="/shop" className="btn">Shop curated kiln pieces</Link>
              <Link to="/guild" className="link">Read the provenance →</Link>
            </div>
            <div className="hero-stats">
              <div className="stat"><b>500+</b><span>Years heritage</span></div>
              <div className="stat"><b>1,200°C</b><span>Stone vitrified</span></div>
              <div className="stat"><b>₹0 Extra</b><span>Insured transit</span></div>
            </div>
          </div>
          <div className="hero-media">
            <Img id="f0" alt="The Morning Ritualist chai cup on a marble table beside a book and reading glasses" eager sizes="(max-width: 820px) 100vw, 50vw" />
            <div className="hero-tag">
              <div><small>Edition 01 • Available now</small><b>The Morning Ritualist Chai Cup</b></div>
              <div style={{ textAlign: 'right' }}>
                <span className="price">{h ? inr(h.price) : '₹1,450'}</span><br />
                <button className="link" style={{ fontSize: 9, border: 0 }} onClick={() => { add('morning-ritualist-chai-mug'); toast.success('Added to your bag', { action: { label: 'View bag', to: '/cart' } }) }}>+ Quick add</button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="perm-h" style={{ paddingTop: 24 }}>
        <div className="container">
          <div className="sec-head">
            <div><span className="eyebrow">Direct studio release</span><h2 id="perm-h">Permanent Studio Pieces</h2></div>
            <p>Wheel-thrown in limited Khurja batches. Each purchase includes artisan guild royalties and insured breakage warranty.</p>
            <div className="tabs" role="tablist" aria-label="Filter pieces">
              {[['all', 'All pieces'], ['mugs', 'Mugs'], ['dinner', 'Dinnerware']].map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{l}</button>)}
            </div>
          </div>
          {featured.isLoading ? <ProductGridSkeleton n={4} /> : <div className="grid-4">{items.map((p, i) => <ProductCard key={p.slug} p={p} eager={i < 2} />)}</div>}
          <div className="center" style={{ marginTop: 40 }}><Link to="/shop" className="btn btn-outline">View all pieces <Arrow size={14} /></Link></div>
        </div>
      </section>

      <section className="section bg-2" aria-labelledby="rit-h">
        <div className="container">
          <span className="eyebrow">Curated by vessel form</span>
          <h2 id="rit-h">Crafted for Daily Rituals</h2>
          <p className="lede" style={{ margin: '14px 0 40px' }}>Every category addresses a specific cadence of living — from dawn tea solitary moments to expansive family feasts.</p>
          <div className="grid-3">
            {(cats.data || []).slice(0, 3).map((c, i) => (
              <Link key={c.slug} to={`/shop?category=${c.slug}`} className="cat-card">
                <div className="cat-media"><Img id={c.cover_image} alt={c.name} sizes="(max-width: 820px) 100vw, 33vw" /></div>
                <span className="eyebrow" style={{ margin: 0, fontSize: 10 }}>Category 0{i + 1}</span>
                <h3>{c.name}</h3>
                <p>{c.tagline}</p>
                <div className="cat-card-foot"><b>From {inr(c.min_price)} to {inr(c.max_price)}</b><span className="link" style={{ border: 0 }}>Explore →</span></div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="pull">
        <div className="container">
          <span className="eyebrow">The essence of Maati</span>
          <blockquote>“Objects shaped by generational hands. Each vessel carries the slaking of Yamuna clay, barefoot kneading, and 1,200°C wood firings.”</blockquote>
          <small>100% Indian stoneware • Zero lead &amp; cadmium • Direct artisan guild royalties</small>
        </div>
      </section>

      <section className="section bg-2">
        <div className="container split">
          <figure className="frame" style={{ margin: 0, aspectRatio: '5/4' }}>
            <Img id="f21" alt="Wood-shelved Khurja showroom of hand-thrown stoneware" sizes="(max-width: 820px) 100vw, 55vw" />
            <figcaption>Khurja studio workshop • Master Harish Kumar</figcaption>
          </figure>
          <div>
            <span className="eyebrow">Master ceramicist</span>
            <h2>The Hands of <em>Harish Kumar</em></h2>
            <p className="lede" style={{ margin: '18px 0' }}>Born into the fourth generation of Khurja potters, Harish shapes alluvial clay with effortless intuition. His hands read the moisture gradient of raw earth before it touches the stone wheel, maintaining techniques passed down since 14th-century industrial workshops.</p>
            <blockquote className="master-quote" style={{ margin: '22px 0' }}>“Clay remembers the mood of the maker. If your breath is hurried, the vessel will crack during firing. We must sit in complete stillness.”</blockquote>
            <div className="meta-cols"><div><b>Khurja, UP</b><span>Provenance</span></div><div><b>4th generation</b><span>Guild lineage</span></div></div>
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="arc-h">
        <div className="container">
          <span className="eyebrow">The studio archive</span>
          <h2 id="arc-h">Where Heritage Meets <br />Conscious Design</h2>
          <p className="lede" style={{ margin: '16px 0 36px' }}>Inside the Khurja workshop as fresh kiln batches are unsealed. Local guild families verify vitrification, wall balance and natural pigment fidelity.</p>
          <div className="mosaic">
            <figure className="frame" style={{ margin: 0 }}><Img id="f7" alt="Maati team around the kiln inspection table surrounded by stoneware" sizes="(max-width: 820px) 100vw, 66vw" /><figcaption>Studio session 04 • Kiln inspection table</figcaption></figure>
            <figure className="frame" style={{ margin: 0 }}><Img id="f8" alt="Choosing pieces in the showroom aisle" sizes="(max-width: 820px) 100vw, 33vw" /></figure>
          </div>
          <div className="center" style={{ marginTop: 32 }}><Link to="/studio" className="link">Explore the archive</Link></div>
        </div>
      </section>

      <Team />
      <section className="section" style={{ paddingTop: 0 }}>
        <div className="container three-col">
          <div><span className="eyebrow">01 / Integrity</span><h3>100% Non-Toxic Glazes</h3><p>Vitrified lead-free and cadmium-free; perfectly safe for microwaves, dishwashers, and piping-hot chai.</p></div>
          <div><span className="eyebrow">02 / Guild equality</span><h3>Direct Artisan Royalties</h3><p>We eliminate predatory middlemen. Every vessel directly sustains 40+ traditional potters' families with fair, dignifying wages and healthcare support.</p></div>
          <div><span className="eyebrow">03 / Pan-India delivery</span><h3>Shatter-Proof Guarantee</h3><p>Packaged in zero-plastic biodegradable honeycomb paper sleeves. In the rare event of damage in transit, we dispatch an immediate replacement with zero hassle.</p></div>
        </div>
      </section>
      <NewsletterSection variant="ledger" />
    </>
  )
}
