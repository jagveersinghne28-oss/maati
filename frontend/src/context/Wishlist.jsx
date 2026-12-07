import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { api } from '../lib/api'
import { useAuth } from './Auth'

const KEY = 'maati.wishlist.v1'
const WishCtx = createContext(null)
export const useWishlist = () => useContext(WishCtx)

const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]') } catch { return [] } }

/** Guests keep a local wishlist; on sign-in it is merged into the account and then stays in sync. */
export function WishlistProvider({ children }) {
  const { user } = useAuth()
  const [slugs, setSlugs] = useState(read)
  const syncedFor = useRef(null)

  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(slugs)) }, [slugs])

  useEffect(() => {
    if (!user || syncedFor.current === user.id) return
    syncedFor.current = user.id
    ;(async () => {
      try {
        await Promise.all(read().map((s) => api(`/me/wishlist/${s}`, { method: 'PUT' }).catch(() => {})))
        const list = await api('/me/wishlist')
        setSlugs(list.map((p) => p.slug))
      } catch { /* keep local */ }
    })()
    return undefined
  }, [user])
  useEffect(() => { if (!user) syncedFor.current = null }, [user])

  const has = useCallback((slug) => slugs.includes(slug), [slugs])
  const toggle = useCallback((slug) => {
    const exists = slugs.includes(slug)
    setSlugs((cur) => (exists ? cur.filter((s) => s !== slug) : [slug, ...cur]))
    if (user) api(`/me/wishlist/${slug}`, { method: exists ? 'DELETE' : 'PUT' }).catch(() => {})
    return !exists
  }, [slugs, user])

  const value = useMemo(() => ({ slugs, has, toggle, count: slugs.length }), [slugs, has, toggle])
  return <WishCtx.Provider value={value}>{children}</WishCtx.Provider>
}
