// lib/session.ts
import { PerfilData } from './types'

export const SESSION_STORAGE_KEY = 'conectaqr_session_v2'
export const LEGACY_STORAGE_KEY = 'conectaqr_user'
const USER_CARDS_PREFIX = 'conectaqr_cards_'

export interface ActiveSessionUser {
  id_usuario: number | string
  usuario: string
  correo: string
  estado: string
  ip?: string
  authenticatedAt: number
}

export function getActiveSession(): ActiveSessionUser | null {
  if (typeof window === 'undefined') return null
  try {
    // Purge legacy unauthenticated localStorage key automatically
    if (sessionStorage.getItem(LEGACY_STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY)) {
      localStorage.removeItem(LEGACY_STORAGE_KEY)
      sessionStorage.removeItem(LEGACY_STORAGE_KEY)
    }

    const raw = sessionStorage.getItem(SESSION_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed?.usuario || !parsed?.authenticatedAt) return null
    return parsed
  } catch {
    return null
  }
}

export function saveActiveSession(
  user: {
    id_usuario: number | string
    usuario: string
    correo: string
    estado: string
  },
  ip?: string
): ActiveSessionUser {
  const sessionObj: ActiveSessionUser = {
    ...user,
    ip,
    authenticatedAt: Date.now(),
  }
  if (typeof window !== 'undefined') {
    try {
      localStorage.removeItem(LEGACY_STORAGE_KEY)
      sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(sessionObj))
      window.dispatchEvent(new Event('conectaqr-auth-change'))
    } catch {
      // ignore
    }
  }
  return sessionObj
}

export function clearActiveSession(): void {
  if (typeof window !== 'undefined') {
    try {
      localStorage.removeItem(LEGACY_STORAGE_KEY)
      sessionStorage.removeItem(SESSION_STORAGE_KEY)
      window.dispatchEvent(new Event('conectaqr-auth-change'))
    } catch {
      // ignore
    }
  }
}

export function getLocalUserCards(usuario: string): PerfilData[] {
  if (typeof window === 'undefined' || !usuario) return []
  try {
    const raw = localStorage.getItem(`${USER_CARDS_PREFIX}${usuario.toLowerCase()}`)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

export function saveLocalUserCard(usuario: string, card: PerfilData): void {
  if (typeof window === 'undefined' || !usuario) return
  try {
    const existing = getLocalUserCards(usuario)
    const filtered = existing.filter((c) => c.slug !== card.slug)
    filtered.unshift(card)
    localStorage.setItem(`${USER_CARDS_PREFIX}${usuario.toLowerCase()}`, JSON.stringify(filtered))
  } catch {
    // ignore
  }
}

export function mergeUserCards(apiCards: PerfilData[], localCards: PerfilData[]): PerfilData[] {
  const seen = new Set<string>()
  const result: PerfilData[] = []
  for (const c of [...apiCards, ...localCards]) {
    const key = c.slug || c._id || `${c.nombre}-${c.profesion}`
    if (!seen.has(key)) {
      seen.add(key)
      result.push(c)
    }
  }
  return result
}
