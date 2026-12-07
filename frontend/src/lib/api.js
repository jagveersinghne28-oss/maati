import { supabase } from './supabase'

const BASE = import.meta.env.VITE_API_URL || ''

export class ApiError extends Error {
  constructor(message, status) { super(message); this.status = status }
}

function messageFrom(body, status) {
  const d = body?.detail
  if (typeof d === 'string') return d
  if (Array.isArray(d) && d.length) {
    const e = d[0]
    const field = (e.loc || []).filter((x) => x !== 'body').slice(-1)[0]
    return `${field ? field + ': ' : ''}${(e.msg || '').replace(/^Value error, /, '')}`
  }
  if (status === 429) return 'Too many requests - please wait a moment and try again.'
  return 'Something went wrong. Please try again.'
}

export async function api(path, { method = 'GET', body, params, auth = true } = {}) {
  const url = new URL(BASE + '/api' + path, window.location.origin)
  if (params) for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, v)
  const headers = {}
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData
  if (body && !isForm) headers['Content-Type'] = 'application/json'
  if (auth) {
    const { data } = await supabase.auth.getSession()
    if (data.session) headers.Authorization = `Bearer ${data.session.access_token}`
  }
  let res
  try {
    res = await fetch(url, { method, headers, body: body ? (isForm ? body : JSON.stringify(body)) : undefined })
  } catch {
    throw new ApiError("Can't reach the server. Check your connection and try again.", 0)
  }
  const json = await res.json().catch(() => null)
  if (!res.ok) throw new ApiError(messageFrom(json, res.status), res.status)
  return json
}
