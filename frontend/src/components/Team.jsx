import { useQuery } from '@tanstack/react-query'
import Img from './Img'
import { api } from '../lib/api'

export default function Team({ heading = 'The people behind Maati' }) {
  const { data } = useQuery({ queryKey: ['team'], queryFn: () => api('/team', { auth: false }), staleTime: 300_000 })
  if (!data?.length) return null
  return (
    <section className="section" aria-labelledby="team-h">
      <div className="container">
        <div className="sec-head"><div><span className="eyebrow">Studio team</span><h2 id="team-h">{heading}</h2></div>
          <p>Vishal, Jagveer and Sarthak work side-by-side with local guild families to verify vitrification, wall balance and natural pigment fidelity.</p></div>
        <div className="team-grid">
          {data.map((m) => (
            <article key={m.id} className="team-card">
              <div className="team-photo">{m.photo ? <Img id={m.photo} alt={m.name} sizes="(max-width: 820px) 50vw, 25vw" /> : <span aria-hidden>{m.name[0]}</span>}</div>
              <h3>{m.name}</h3><span className="muted">{m.role}</span>{m.bio && <p>{m.bio}</p>}
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
