// lib/session.ts
import { PerfilData } from './types'

export const SESSION_STORAGE_KEY = 'conectaqr_session_v2'
export const LEGACY_STORAGE_KEY = 'conectaqr_user'
const USER_CARDS_PREFIX = 'conectaqr_cards_'
const LOCAL_USERS_DB_KEY = 'conectaqr_users_db_v1'
const LOCAL_LOGINS_DB_KEY = 'conectaqr_logins_db_v1'

export interface ActiveSessionUser {
  id_usuario: number | string
  usuario: string
  correo: string
  estado: string
  ip?: string
  authenticatedAt: number
}

export interface StoredLocalUser {
  id_usuario: number | string
  usuario: string
  correo: string
  passwordPlain?: string
  estado: 'activo' | 'baja'
  fecha_alta: string
  fecha_baja: string | null
}

export interface StoredLocalLogin {
  id_log: number | string
  usuario: string
  direccion_ip: string
  fecha_acceso: string
}

export function getActiveSession(): ActiveSessionUser | null {
  if (typeof window === 'undefined') return null
  try {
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

// ─── Persistencia local de respaldo para Usuarios e IPs en Vercel Serverless ───
export function getLocalUsersDb(): StoredLocalUser[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = localStorage.getItem(LOCAL_USERS_DB_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

export function saveLocalUserRecord(user: StoredLocalUser): void {
  if (typeof window === 'undefined') return
  try {
    const list = getLocalUsersDb()
    const filtered = list.filter(
      (u) =>
        u.usuario.toLowerCase() !== user.usuario.toLowerCase() &&
        u.correo.toLowerCase() !== user.correo.toLowerCase()
    )
    filtered.unshift(user)
    localStorage.setItem(LOCAL_USERS_DB_KEY, JSON.stringify(filtered))
  } catch {
    // ignore
  }
}

export function toggleLocalUserRecordEstado(idOrUsuario: string | number): 'activo' | 'baja' | null {
  if (typeof window === 'undefined') return null
  try {
    const list = getLocalUsersDb()
    let updated: 'activo' | 'baja' | null = null
    const next = list.map((u) => {
      if (String(u.id_usuario) === String(idOrUsuario) || u.usuario === String(idOrUsuario)) {
        const nuevo: 'activo' | 'baja' = u.estado === 'activo' ? 'baja' : 'activo'
        updated = nuevo
        return {
          ...u,
          estado: nuevo,
          fecha_baja: nuevo === 'baja' ? new Date().toISOString() : null,
        }
      }
      return u
    })
    if (updated) {
      localStorage.setItem(LOCAL_USERS_DB_KEY, JSON.stringify(next))
    }
    return updated
  } catch {
    return null
  }
}

export function getLocalLoginsDb(): StoredLocalLogin[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = localStorage.getItem(LOCAL_LOGINS_DB_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

export function saveLocalLoginRecord(usuario: string, ip: string): void {
  if (typeof window === 'undefined') return
  try {
    const list = getLocalLoginsDb()
    list.unshift({
      id_log: list.length + 1,
      usuario,
      direccion_ip: ip || '127.0.0.1',
      fecha_acceso: new Date().toISOString(),
    })
    localStorage.setItem(LOCAL_LOGINS_DB_KEY, JSON.stringify(list.slice(0, 50)))
  } catch {
    // ignore
  }
}

export function clearLocalUsersAndLoginsDb(): void {
  if (typeof window === 'undefined') return
  try {
    localStorage.removeItem(LOCAL_USERS_DB_KEY)
    localStorage.removeItem(LOCAL_LOGINS_DB_KEY)
  } catch {
    // ignore
  }
}

// ─── Tarjetas por usuario ───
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
