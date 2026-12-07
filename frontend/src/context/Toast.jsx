import { createContext, useCallback, useContext, useMemo, useState } from 'react'

const ToastCtx = createContext(null)
export const useToast = () => useContext(ToastCtx)

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const push = useCallback((message, { type = 'info', action } = {}) => {
    const id = crypto.randomUUID()
    setToasts((t) => [...t.slice(-2), { id, message, type, action }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4500)
  }, [])
  const api = useMemo(() => ({
    show: push,
    success: (m, o) => push(m, { ...o, type: 'success' }),
    error: (m, o) => push(m, { ...o, type: 'error' }),
  }), [push])
  return (
    <ToastCtx.Provider value={api}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.type}`}>
            <span>{t.message}</span>
            {t.action && <a href={t.action.to} className="toast-action">{t.action.label}</a>}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  )
}
