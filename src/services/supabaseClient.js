import { createClient } from '@supabase/supabase-js'

let client
let sessionPromise

export function isSupabaseConfigured() {
  return Boolean(
    import.meta.env.VITE_SUPABASE_URL?.trim() &&
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim(),
  )
}

export function getSupabaseClient() {
  if (!isSupabaseConfigured()) {
    throw new Error(
      'Supabase não configurado. Defina VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY em .env.local.',
    )
  }

  if (!client) {
    client = createClient(
      import.meta.env.VITE_SUPABASE_URL.trim(),
      import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY.trim(),
      {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: false,
        },
      },
    )
  }

  return client
}

// Para o protótipo: sessão autenticada sem cadastro, senha ou e-mail.
// Uma sessão anônima não é recuperável após limpar os dados do navegador.
export async function ensureAnonymousSession() {
  if (!sessionPromise) {
    sessionPromise = (async () => {
      const supabase = getSupabaseClient()
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession()

      if (sessionError) throw sessionError
      if (sessionData.session?.user?.id) return sessionData.session.user.id

      const { data, error } = await supabase.auth.signInAnonymously()
      if (error) throw error
      if (!data.user?.id) {
        throw new Error('Não foi possível criar uma sessão anônima no Supabase.')
      }

      return data.user.id
    })().finally(() => {
      sessionPromise = null
    })
  }

  return sessionPromise
}
