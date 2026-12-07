import { useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import Img from '../../components/Img'
import { Modal } from '../../components/Bits'
import { api } from '../../lib/api'
import { useToast } from '../../context/Toast'

export const useAdminList = (path, opts = {}) => useQuery({ queryKey: ['admin', path], queryFn: () => api(`/admin/${path}`), staleTime: 10_000, ...opts })

export function useAdminMutation(path, { invalidate = [path], onDone } = {}) {
  const qc = useQueryClient()
  const toast = useToast()
  return useMutation({
    mutationFn: ({ method, url = '', body }) => api(`/admin/${path}${url}`, { method, body }),
    onSuccess: (data) => { invalidate.forEach((k) => qc.invalidateQueries({ queryKey: ['admin', k] })); qc.invalidateQueries({ queryKey: ['products'] }); qc.invalidateQueries({ queryKey: ['categories'] }); onDone?.(data) },
    onError: (e) => toast.error(e.message),
  })
}

/** Multi/single image field: upload to storage, or reference an existing photo id (e.g. f12, 3060). */
export function ImageField({ value, onChange, multiple = true }) {
  const list = multiple ? value || [] : value ? [value] : []
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const [ref, setRef] = useState('')
  const input = useRef(null)
  const set = (arr) => onChange(multiple ? arr : arr[0] || null)

  const upload = async (files) => {
    setBusy(true)
    try {
      const added = []
      for (const f of files) {
        const fd = new FormData(); fd.append('file', f)
        added.push((await api('/admin/upload', { method: 'POST', body: fd })).id)
      }
      set(multiple ? [...list, ...added] : added.slice(-1))
    } catch (e) { toast.error(e.message) } finally { setBusy(false); if (input.current) input.current.value = '' }
  }
  const move = (i, d) => { const a = [...list]; const j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; set(a) }

  return (
    <div>
      <div className="adm-imgs">
        {list.map((id, i) => (
          <div key={id + i} className="adm-img">
            <Img id={id} alt="" sizes="96px" />
            <div className="adm-img-acts">
              {multiple && <button type="button" onClick={() => move(i, -1)} aria-label="Move earlier" disabled={i === 0}>‹</button>}
              <button type="button" onClick={() => set(list.filter((_, k) => k !== i))} aria-label="Remove image">✕</button>
              {multiple && <button type="button" onClick={() => move(i, 1)} aria-label="Move later" disabled={i === list.length - 1}>›</button>}
            </div>
            {i === 0 && multiple && <span className="adm-img-main">Main</span>}
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 10 }}>
        <label className="btn btn-outline btn-sm" style={{ cursor: 'pointer' }}>{busy ? 'Uploading…' : '+ Upload image'}
          <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple={multiple} hidden disabled={busy} onChange={(e) => e.target.files?.length && upload([...e.target.files])} />
        </label>
        <input className="input" style={{ width: 150, padding: '8px 12px' }} placeholder="or photo ID (f12, 3060)" value={ref} onChange={(e) => setRef(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (/^(\d{4}|f\d{1,3}|u:[0-9a-f]{32})$/.test(ref.trim())) { set([...list, ref.trim()]); setRef('') } else toast.error('Use an ID like f12, 3060 or u:…') } }} />
      </div>
    </div>
  )
}

const initial = (fields, row) => Object.fromEntries(fields.map((f) => {
  const v = row?.[f.key]
  if (f.type === 'lines') return [f.key, (v || []).join('\n')]
  if (f.type === 'checkbox') return [f.key, v ?? f.default ?? false]
  if (f.type === 'datetime') return [f.key, v ? new Date(v).toISOString().slice(0, 16) : '']
  return [f.key, v ?? f.default ?? (f.type === 'images' ? [] : '')]
}))

function toPayload(fields, v) {
  const out = {}
  for (const f of fields) {
    const x = v[f.key]
    if (f.type === 'number') out[f.key] = x === '' || x === null ? null : Number(x)
    else if (f.type === 'lines') out[f.key] = String(x).split('\n').map((s) => s.trim()).filter(Boolean)
    else if (f.type === 'datetime') out[f.key] = x ? new Date(x).toISOString() : null
    else if (f.type === 'select') out[f.key] = x === '' ? null : (f.numeric ? Number(x) : x)
    else out[f.key] = x
  }
  return out
}

export function FormModal({ title, fields, row, onSave, onClose, saving }) {
  const [v, setV] = useState(() => initial(fields, row))
  const set = (k) => (val) => setV((c) => ({ ...c, [k]: val }))
  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); onSave(toPayload(fields, v)) }}>
        <div className="adm-form">
          {fields.map((f) => (
            <div key={f.key} className={`field ${f.wide || ['textarea', 'lines', 'images', 'image'].includes(f.type) ? 'wide' : ''}`}>
              <label htmlFor={`f-${f.key}`}>{f.label}</label>
              {f.type === 'textarea' || f.type === 'lines' ? <textarea id={`f-${f.key}`} className="input" rows={f.rows || 4} value={v[f.key]} onChange={(e) => set(f.key)(e.target.value)} required={f.required} />
                : f.type === 'select' ? <select id={`f-${f.key}`} className="input" value={v[f.key] ?? ''} onChange={(e) => set(f.key)(e.target.value)} required={f.required}>{!f.required && <option value="">—</option>}{f.options.map(([val, lab]) => <option key={val} value={val}>{lab}</option>)}</select>
                : f.type === 'checkbox' ? <label className="check"><input id={`f-${f.key}`} type="checkbox" checked={!!v[f.key]} onChange={(e) => set(f.key)(e.target.checked)} />{f.checkLabel || 'Yes'}</label>
                : f.type === 'images' ? <ImageField value={v[f.key]} onChange={set(f.key)} />
                : f.type === 'image' ? <ImageField value={v[f.key]} onChange={set(f.key)} multiple={false} />
                : <input id={`f-${f.key}`} className="input" type={f.type === 'number' ? 'number' : f.type === 'datetime' ? 'datetime-local' : f.type === 'color' ? 'color' : 'text'}
                    value={v[f.key] ?? ''} onChange={(e) => set(f.key)(e.target.value)} required={f.required} min={f.min} step={f.step} readOnly={f.readOnly && !!row} />}
              {f.help && <span className="hint">{f.help}</span>}
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 10, marginTop: 8 }}><button className="btn" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button><button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button></div>
      </form>
    </Modal>
  )
}

/** Generic list + add/edit/delete screen driven by a column/field config. */
export function CrudTable({ title, path, idKey = 'id', columns, fields, noun, wideModal = false, searchKeys = ['name'], hint }) {
  const list = useAdminList(path)
  const toast = useToast()
  const [edit, setEdit] = useState(null) // {} for new
  const [q, setQ] = useState('')
  const m = useAdminMutation(path, { onDone: (d) => { setEdit(null); if (d?.archived) toast.show('In use - archived instead of deleted'); else toast.success('Saved') } })
  const rows = (list.data || []).filter((r) => !q || searchKeys.some((k) => String(r[k] ?? '').toLowerCase().includes(q.toLowerCase())))
  const save = (body) => (edit[idKey] !== undefined ? m.mutate({ method: 'PUT', url: `/${edit[idKey]}`, body }) : m.mutate({ method: 'POST', body }))
  return (
    <section>
      <div className="adm-head"><div><h2>{title}</h2>{hint && <p className="muted" style={{ margin: 0, fontSize: 13 }}>{hint}</p>}</div>
        <div style={{ display: 'flex', gap: 10 }}><input className="input" style={{ width: 200, padding: '10px 14px' }} placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" /><button className="btn" onClick={() => setEdit({})}>+ Add {noun}</button></div></div>
      {list.isLoading ? <div className="skeleton" style={{ height: 200 }} /> : (
        <div className="adm-table-wrap"><table className="adm-table"><thead><tr>{columns.map((c) => <th key={c.key}>{c.label}</th>)}<th /></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r[idKey]}>{columns.map((c) => <td key={c.key}>{c.render ? c.render(r) : r[c.key]}</td>)}
              <td className="adm-acts"><button onClick={() => setEdit(r)}>Edit</button><button className="danger" onClick={() => window.confirm(`Delete this ${noun}?`) && m.mutate({ method: 'DELETE', url: `/${r[idKey]}` })}>Delete</button></td></tr>
          ))}{rows.length === 0 && <tr><td colSpan={columns.length + 1} className="muted" style={{ padding: 24, textAlign: 'center' }}>Nothing here yet.</td></tr>}</tbody></table></div>
      )}
      {edit && <FormModal title={edit[idKey] !== undefined ? `Edit ${noun}` : `Add ${noun}`} fields={fields} row={edit[idKey] !== undefined ? edit : null} saving={m.isPending} onSave={save} onClose={() => setEdit(null)} />}
    </section>
  )
}
