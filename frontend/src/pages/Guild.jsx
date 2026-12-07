import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import Seo from '../components/Seo'
import Img from '../components/Img'
import NewsletterSection from '../components/Newsletter'
import Team from '../components/Team'
import { api } from '../lib/api'
import { inr } from '../lib/format'

export default function Guild() {
  const { data } = useQuery({ queryKey: ['guild-picks'], queryFn: () => api('/products', { auth: false, params: { featured: true, limit: 4 } }) })
  return (
    <>
      <Seo title="The Artisan Guild" description="Meet the Khurja potters' guild behind every Maati vessel - 72% of every vessel's value returns directly to the artisans." />
      <section className="section center" style={{ paddingBottom: 56 }}>
        <div className="container narrow" style={{ maxWidth: 820 }}>
          <span className="eyebrow">Est. 1388 Khurja pottery cluster</span>
          <h1>The Hands Behind <em style={{ color: 'var(--clay)' }}>Every Vessel</em></h1>
          <p className="lede" style={{ margin: '24px auto 0', maxWidth: '56ch' }}>Sustaining over 40 traditional potters' families in the heart of Uttar Pradesh. Through direct artisan guild royalties and unhurried studio patronage, we preserve 500+ years of living Khurja ceramic heritage.</p>
        </div>
      </section>
      <section className="section bg-2">
        <div className="container split rev">
          <figure className="frame" style={{ margin: 0, aspectRatio: '4/3' }}><Img id="f21" alt="The Khurja showroom floor" sizes="(max-width: 820px) 100vw, 50vw" /><figcaption>Harish Kumar's workshop • Khurja</figcaption></figure>
          <div>
            <span className="chip chip-sand">Master ceramicist spotlight</span>
            <h2 style={{ margin: '18px 0 10px' }}>The Hands of <em style={{ color: 'var(--clay)' }}>Harish Kumar</em></h2>
            <p className="muted" style={{ fontSize: 12, letterSpacing: '.04em' }}>4th-generation guild custodian • 42+ years crafting • 1,200°C high-fire</p>
            <blockquote className="master-quote">“Clay remembers the pace of the hands that shape it. When we rush the wheel, the vessel loses its stillness.”</blockquote>
            <Link to="/shop?sort=rating" className="link">View Harish Kumar's pieces →</Link>
          </div>
        </div>
      </section>
      <section className="section" style={{ paddingBottom: 24 }}>
        <div className="container three-col">
          <div><span className="eyebrow">01 / Purity</span><h3>100% Non-Toxic Glazes</h3><p>Every slip and mineral glaze is formulated in-house without lead or cadmium, vitrified at 1,200°C for daily culinary ritual.</p></div>
          <div><span className="eyebrow">02 / Patronage</span><h3>Direct Artisan Royalties (72% to Guild)</h3><p>Seventy-two percent of every vessel's value returns directly to the Khurja potters' collective, bypassing middlemen.</p></div>
          <div><span className="eyebrow">03 / Terroir</span><h3>10-Day Yamuna Clay Slaking</h3><p>Alluvial clay is soaked, sieved, and wedged over ten unhurried days to achieve a dense, resonant stoneware body.</p></div>
        </div>
      </section>
      <section className="section">
        <div className="container">
          <div className="sec-head"><div><span className="eyebrow">Curated collection</span><h2>Pieces Hand-Thrown by the Guild</h2></div><Link to="/studio" className="link">Explore full archive</Link></div>
          <div className="grid-4">{data?.items.map((p) => (
            <Link key={p.slug} to={`/product/${p.slug}`} className="pcard"><div className="pcard-media"><Img id={p.images[0]} alt={p.name} /></div><div className="pcard-body"><span className="pcard-name">{p.name}</span><span className="price" style={{ fontSize: 15 }}>{inr(p.price)}</span></div></Link>
          ))}</div>
        </div>
      </section>
      <Team />
      <NewsletterSection />
    </>
  )
}
