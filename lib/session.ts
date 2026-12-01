// lib/session.ts
export const SESSION_STORAGE_KEY = 'conectaqr_session_v2'
export const LEGACY_STORAGE_KEY = 'conectaqr_user'

export interface ActiveSessionUser {
  id_usuario: number | string
  usuario: string
  correo: string
  estado: string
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

export function saveActiveSession(user: {
  id_usuario: number | string
  usuario: string
  correo: string
  estado: string
}): ActiveSessionUser {
  const sessionObj: ActiveSessionUser = {
    ...user,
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
