import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'

const KEY = 'maati.cart.v1'
const CartCtx = createContext(null)
export const useCart = () => useContext(CartCtx)

const read = () => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '[]')
    return Array.isArray(v) ? v.filter((i) => i && typeof i.slug === 'string' && i.qty > 0).slice(0, 40) : []
  } catch { return [] }
}

export function CartProvider({ children }) {
  const [items, setItems] = useState(read)
  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(items)) }, [items])
  useEffect(() => {
    const onStorage = (e) => e.key === KEY && setItems(read())
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const add = useCallback((slug, qty = 1) => setItems((cur) => {
    const found = cur.find((i) => i.slug === slug)
    return found ? cur.map((i) => (i.slug === slug ? { ...i, qty: Math.min(20, i.qty + qty) } : i)) : [...cur, { slug, qty }]
  }), [])
  const setQty = useCallback((slug, qty) => setItems((cur) =>
    qty <= 0 ? cur.filter((i) => i.slug !== slug) : cur.map((i) => (i.slug === slug ? { ...i, qty: Math.min(20, qty) } : i))), [])
  const remove = useCallback((slug) => setItems((cur) => cur.filter((i) => i.slug !== slug)), [])
  const clear = useCallback(() => setItems([]), [])

  const value = useMemo(() => ({
    items, add, setQty, remove, clear,
    count: items.reduce((n, i) => n + i.qty, 0),
  }), [items, add, setQty, remove, clear])
  return <CartCtx.Provider value={value}>{children}</CartCtx.Provider>
}
