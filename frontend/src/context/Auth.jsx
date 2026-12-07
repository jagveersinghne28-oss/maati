import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { api } from '../lib/api'

const AuthCtx = createContext(null)
export const useAuth = () => useContext(AuthCtx)

const SITE = import.meta.env.VITE_SITE_URL || window.location.origin

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setLoading(false) })
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s)
      if (event === 'SIGNED_IN') api('/me/claim-orders', { method: 'POST' }).catch(() => {})
    })
    return () => sub.subscription.unsubscribe()
  }, [])

  const user = session?.user ?? null
  const value = useMemo(() => ({
    user, session, loading,
    name: user?.user_metadata?.full_name || user?.user_metadata?.name || user?.email?.split('@')[0] || '',
    signIn: async (email, password) => {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) throw error
    },
    signUp: async ({ email, password, fullName, phone }) => {
      const { data, error } = await supabase.auth.signUp({
        email, password,
        options: { data: { full_name: fullName, phone }, emailRedirectTo: `${SITE}/auth/callback` },
      })
      if (error) throw error
      return { needsConfirmation: !data.session }
    },
    signInGoogle: async () => {
      const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${SITE}/auth/callback` } })
      if (error) throw error
    },
    sendOtp: async (email) => {
      const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: `${SITE}/auth/callback` } })
      if (error) throw error
    },
    verifyOtp: async (email, token) => {
      const { error } = await supabase.auth.verifyOtp({ email, token, type: 'email' })
      if (error) throw error
    },
    resetPassword: async (email) => {
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${SITE}/reset-password` })
      if (error) throw error
    },
    updatePassword: async (password) => {
      const { error } = await supabase.auth.updateUser({ password })
      if (error) throw error
    },
    signOut: async () => { await supabase.auth.signOut() },
  }), [user, session, loading])

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>
}
