import { Stars } from '../../components/Bits'
import { useToast } from '../../context/Toast'
import { api } from '../../lib/api'
import { useAdminList, useAdminMutation } from './parts'

const when = (d) => new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })

export default function Inbox() {
  const messages = useAdminList('messages')
  const reviews = useAdminList('reviews')
  const subs = useAdminList('subscribers')
  const toast = useToast()
  const dm = useAdminMutation('messages')
  const dr = useAdminMutation('reviews')
  const ds = useAdminMutation('subscribers')
  const csv = () => {
    const rows = ['email,source,subscribed_at', ...(subs.data || []).map((s) => `${s.email},${s.source || ''},${s.created_at}`)]
    const url = URL.createObjectURL(new Blob([rows.join('\n')], { type: 'text/csv' }))
    Object.assign(document.createElement('a'), { href: url, download: 'maati-subscribers.csv' }).click()
    URL.revokeObjectURL(url); toast.show('Exported')
  }
  return (
    <section>
      <div className="adm-head"><h2>Messages</h2></div>
      {messages.data?.map((m) => (
        <article key={m.id} className="adm-msg"><div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}><div><b style={{ color: 'var(--ink)' }}>{m.name}</b> · <a className="ulink" href={`mailto:${m.email}`}>{m.email}</a>{m.phone && ` · ${m.phone}`}<br /><small className="muted">{m.topic} · {when(m.created_at)}</small></div>
          <button className="danger adm-link" onClick={() => window.confirm('Delete this message?') && dm.mutate({ method: 'DELETE', url: `/${m.id}` })}>Delete</button></div><p style={{ margin: '10px 0 0' }}>{m.message}</p></article>
      ))}
      {!messages.data?.length && <p className="muted">No messages.</p>}
      <div className="adm-head" style={{ marginTop: 36 }}><h2>Reviews</h2></div>
      {reviews.data?.map((r) => (
        <article key={r.id} className="adm-msg"><div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}><div><Stars value={r.rating} /> <b style={{ color: 'var(--ink)' }}>{r.title}</b><br /><small className="muted">{r.author} on {r.product} · {when(r.created_at)}</small></div>
          <button className="danger adm-link" onClick={() => window.confirm('Delete this review?') && dr.mutate({ method: 'DELETE', url: `/${r.id}` })}>Delete</button></div>{r.body && <p style={{ margin: '8px 0 0' }}>{r.body}</p>}</article>
      ))}
      {!reviews.data?.length && <p className="muted">No reviews.</p>}
      <div className="adm-head" style={{ marginTop: 36 }}><h2>Newsletter subscribers ({subs.data?.length ?? 0})</h2><button className="btn btn-outline btn-sm" onClick={csv} disabled={!subs.data?.length}>Export CSV</button></div>
      <div className="adm-table-wrap"><table className="adm-table"><tbody>{subs.data?.map((s) => (
        <tr key={s.email}><td>{s.email}</td><td className="muted">{s.source}</td><td className="muted">{when(s.created_at)}</td>
          <td className="adm-acts"><button className="danger" onClick={() => window.confirm(`Remove ${s.email}?`) && api(`/admin/subscribers`, { method: 'DELETE', params: { email: s.email } }).then(() => ds.mutate({ method: 'GET' }))}>Remove</button></td></tr>
      ))}{!subs.data?.length && <tr><td className="muted" style={{ padding: 24 }}>No subscribers yet.</td></tr>}</tbody></table></div>
    </section>
  )
}
