// lib/session.ts
import { PerfilData } from './types'

export type RolUsuario = 'admin' | 'usuario'

export const SESSION_STORAGE_KEY = 'conectaqr_session_v3'
export const LEGACY_STORAGE_KEYS = ['conectaqr_user', 'conectaqr_session_v2']
const USER_CARDS_PREFIX = 'conectaqr_cards_'
const LOCAL_USERS_DB_KEY = 'conectaqr_users_db_v2'
const LOCAL_LOGINS_DB_KEY = 'conectaqr_logins_db_v2'
const LEGACY_DB_KEYS = ['conectaqr_users_db_v1', 'conectaqr_logins_db_v1']

export interface ActiveSessionUser {
  id_usuario: number | string
  usuario: string
  correo: string
  rol: RolUsuario
  estado: string
  ip?: string
  authenticatedAt: number
}

export interface StoredLocalUser {
  id_usuario: number | string
  usuario: string
  correo: string
  passwordPlain?: string
  rol: RolUsuario
  estado: 'activo' | 'baja'
  fecha_alta: string
  fecha_baja: string | null
}

export interface StoredLocalLogin {
  id_log: number | string
  usuario: string
  operacion?: string
  direccion_ip: string
  fecha_acceso: string
}

function purgeLegacyKeys() {
  if (typeof window === 'undefined') return
  try {
    for (const k of LEGACY_STORAGE_KEYS) {
      localStorage.removeItem(k)
      sessionStorage.removeItem(k)
    }
    for (const k of LEGACY_DB_KEYS) {
      localStorage.removeItem(k)
    }
  } catch {
    // ignore
  }
}

export function getActiveSession(): ActiveSessionUser | null {
  if (typeof window === 'undefined') return null
  purgeLegacyKeys()
  try {
    const raw = sessionStorage.getItem(SESSION_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed?.usuario || !parsed?.authenticatedAt) return null
    return {
      ...parsed,
      rol: parsed.rol === 'admin' ? 'admin' : 'usuario',
    }
  } catch {
    return null
  }
}

export function saveActiveSession(
  user: {
    id_usuario: number | string
    usuario: string
    correo: string
    rol?: RolUsuario
    estado: string
  },
  ip?: string
): ActiveSessionUser {
  purgeLegacyKeys()
  const sessionObj: ActiveSessionUser = {
    ...user,
    rol: user.rol === 'admin' ? 'admin' : 'usuario',
    ip,
    authenticatedAt: Date.now(),
  }
  if (typeof window !== 'undefined') {
    try {
      sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(sessionObj))
      window.dispatchEvent(new Event('conectaqr-auth-change'))
    } catch {
      // ignore
    }
  }
  return sessionObj
}

export function clearActiveSession(): void {
  purgeLegacyKeys()
  if (typeof window !== 'undefined') {
    try {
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
  purgeLegacyKeys()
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

export function updateLocalUserStatus(
  idOrEmailOrUser: string | number,
  nuevoEstado: 'activo' | 'baja',
  newPasswordPlain?: string
): void {
  if (typeof window === 'undefined') return
  try {
    const q = String(idOrEmailOrUser).toLowerCase()
    const list = getLocalUsersDb().map((u) => {
      if (
        String(u.id_usuario).toLowerCase() === q ||
        u.usuario.toLowerCase() === q ||
        u.correo.toLowerCase() === q
      ) {
        return {
          ...u,
          estado: nuevoEstado,
          fecha_baja: nuevoEstado === 'baja' ? new Date().toISOString() : null,
          ...(newPasswordPlain ? { passwordPlain: newPasswordPlain } : {}),
        }
      }
      return u
    })
    localStorage.setItem(LOCAL_USERS_DB_KEY, JSON.stringify(list))
  } catch {
    // ignore
  }
}

export function updateLocalUserPassword(
  idOrEmailOrUser: string | number,
  newPasswordPlain: string
): void {
  if (typeof window === 'undefined' || !newPasswordPlain) return
  try {
    const q = String(idOrEmailOrUser).toLowerCase()
    const list = getLocalUsersDb().map((u) => {
      if (
        String(u.id_usuario).toLowerCase() === q ||
        u.usuario.toLowerCase() === q ||
        u.correo.toLowerCase() === q
      ) {
        return {
          ...u,
          passwordPlain: newPasswordPlain,
        }
      }
      return u
    })
    localStorage.setItem(LOCAL_USERS_DB_KEY, JSON.stringify(list))
  } catch {
    // ignore
  }
}

export function updateLocalUserRole(idOrUser: string | number, nuevoRol: RolUsuario): void {
  if (typeof window === 'undefined') return
  try {
    const q = String(idOrUser).toLowerCase()
    const list = getLocalUsersDb().map((u) => {
      if (String(u.id_usuario).toLowerCase() === q || u.usuario.toLowerCase() === q) {
        return { ...u, rol: nuevoRol }
      }
      return u
    })
    localStorage.setItem(LOCAL_USERS_DB_KEY, JSON.stringify(list))
  } catch {
    // ignore
  }
}

export function getLocalLoginsDb(): StoredLocalLogin[] {
  if (typeof window === 'undefined') return []
  purgeLegacyKeys()
  try {
    const raw = localStorage.getItem(LOCAL_LOGINS_DB_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

export function saveLocalLoginRecord(
  usuario: string,
  ip: string,
  operacion: string = 'Inicio de sesión'
): void {
  if (typeof window === 'undefined') return
  try {
    const list = getLocalLoginsDb()
    list.unshift({
      id_log: list.length + 1,
      usuario,
      operacion,
      direccion_ip: ip || '127.0.0.1',
      fecha_acceso: new Date().toISOString(),
    })
    localStorage.setItem(LOCAL_LOGINS_DB_KEY, JSON.stringify(list.slice(0, 80)))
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
  const map = new Map<string, PerfilData>()
  const keyOf = (c: PerfilData) => (c.slug || c._id || `${c.nombre}-${c.profesion}`).toLowerCase()

  for (const c of apiCards) {
    map.set(keyOf(c), c)
  }
  for (const lc of localCards) {
    const k = keyOf(lc)
    const existing = map.get(k)
    if (!existing) {
      map.set(k, lc)
    } else if (lc.updatedAt && (!existing.updatedAt || lc.updatedAt >= existing.updatedAt)) {
      map.set(k, { ...existing, ...lc })
    }
  }
  return Array.from(map.values())
}
