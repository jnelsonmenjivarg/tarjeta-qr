// lib/cloudStore.ts
import { client, getWriteClient } from './sanity.client'
import { PerfilData } from './types'

export type RolUsuario = 'admin' | 'usuario'

export interface CloudUsuario {
  _id: string
  id_usuario: string | number
  usuario: string
  correo: string
  password_hash?: string
  rol: RolUsuario
  estado: 'activo' | 'baja'
  fecha_alta: string
  fecha_baja: string | null
}

export interface CloudLogin {
  _id: string
  id_log: string | number
  usuario: string
  operacion: string
  direccion_ip: string
  fecha_acceso: string
}

declare global {
  // eslint-disable-next-line no-var
  var _memUsuarios: CloudUsuario[] | undefined
  // eslint-disable-next-line no-var
  var _memLogins: CloudLogin[] | undefined
  // eslint-disable-next-line no-var
  var _memCards: PerfilData[] | undefined
  // eslint-disable-next-line no-var
  var _memEstadoOverrides:
    | Record<
        string,
        {
          estado?: 'activo' | 'baja'
          fecha_baja?: string | null
          rol?: RolUsuario
          password_hash?: string
        }
      >
    | undefined
}

function getMemUsuarios(): CloudUsuario[] {
  if (!global._memUsuarios) global._memUsuarios = []
  return global._memUsuarios
}

function getMemLogins(): CloudLogin[] {
  if (!global._memLogins) global._memLogins = []
  return global._memLogins
}

export function getMemCards(): PerfilData[] {
  if (!global._memCards) global._memCards = []
  return global._memCards
}

export function addMemCard(card: PerfilData): void {
  const cards = getMemCards()
  const idx = cards.findIndex((c) => (card.slug && c.slug === card.slug) || (card._id && c._id === card._id))
  if (idx >= 0) {
    cards[idx] = card
  } else {
    cards.unshift(card)
  }
}

export function updateMemCard(slugOrId: string, card: PerfilData): void {
  const cards = getMemCards()
  const idx = cards.findIndex((c) => c.slug === slugOrId || c._id === slugOrId)
  if (idx >= 0) {
    cards[idx] = { ...cards[idx], ...card }
  } else {
    cards.unshift(card)
  }
}

function getEstadoOverrides() {
  if (!global._memEstadoOverrides) global._memEstadoOverrides = {}
  return global._memEstadoOverrides
}

export async function clearCloudAdminData(): Promise<void> {
  global._memUsuarios = []
  global._memLogins = []
  global._memEstadoOverrides = {}

  const writeClient = getWriteClient()
  if (writeClient) {
    await writeClient.delete({
      query: `*[_type in ["controlUsuario", "historialLogin"]]`,
    })
  }
}

export async function fetchCloudAdminData(): Promise<{
  usuarios: CloudUsuario[]
  logins: CloudLogin[]
}> {
  const memUsers = getMemUsuarios()
  const memLogs = getMemLogins()
  const overrides = getEstadoOverrides()

  try {
    const rawUsers = await client.fetch(
      `*[_type == "controlUsuario"] | order(_createdAt desc) {
        _id,
        usuario,
        correo,
        rol,
        estado,
        fecha_alta,
        fecha_baja
      }`
    )
    const rawLogins = await client.fetch(
      `*[_type == "historialLogin"] | order(fecha_acceso desc)[0...60] {
        _id,
        usuario,
        operacion,
        direccion_ip,
        fecha_acceso
      }`
    )

    const sanityUsers: CloudUsuario[] = Array.isArray(rawUsers)
      ? rawUsers.map((u: any) => {
          const ov = overrides[String(u._id)]
          return {
            _id: u._id,
            id_usuario: u._id,
            usuario: u.usuario,
            correo: u.correo,
            rol: ov?.rol || (u.rol === 'admin' ? 'admin' : 'usuario'),
            estado: ov?.estado ? ov.estado : u.estado === 'baja' ? 'baja' : 'activo',
            fecha_alta: u.fecha_alta || new Date().toISOString(),
            fecha_baja: ov?.fecha_baja !== undefined ? ov.fecha_baja : u.fecha_baja || null,
          }
        })
      : []

    const combinedUsers = [
      ...memUsers.map((u) => {
        const ov = overrides[String(u.id_usuario)]
        return {
          ...u,
          rol: ov?.rol || u.rol || 'usuario',
          estado: ov?.estado || u.estado,
          fecha_baja: ov?.fecha_baja !== undefined ? ov.fecha_baja : u.fecha_baja,
        }
      }),
      ...sanityUsers.filter(
        (su) => !memUsers.some((mu) => mu.usuario.toLowerCase() === su.usuario.toLowerCase())
      ),
    ]

    const baseLogins: CloudLogin[] = Array.isArray(rawLogins)
      ? rawLogins.map((l: any, idx: number) => ({
          _id: l._id,
          id_log: rawLogins.length - idx,
          usuario: l.usuario,
          operacion: l.operacion || 'Inicio de sesión',
          direccion_ip: l.direccion_ip || '0.0.0.0',
          fecha_acceso: l.fecha_acceso || new Date().toISOString(),
        }))
      : []

    const combinedLogins = [...memLogs, ...baseLogins].slice(0, 60)

    return { usuarios: combinedUsers, logins: combinedLogins }
  } catch {
    return {
      usuarios: [...memUsers],
      logins: [...memLogs],
    }
  }
}

export async function setCloudUserEstado(
  idOrEmailOrUser: string,
  nuevoEstado: 'activo' | 'baja',
  newPasswordHash?: string
): Promise<'activo' | 'baja' | null> {
  const lower = idOrEmailOrUser.trim().toLowerCase()
  const writeClient = getWriteClient()
  if (writeClient) {
    const doc = await client.fetch(
      `*[_type == "controlUsuario" && (_id == $q || lower(usuario) == $lower || lower(correo) == $lower)][0]{ _id }`,
      { q: idOrEmailOrUser, lower }
    )
    if (doc) {
      const patchData: any = {
        estado: nuevoEstado,
        fecha_baja: nuevoEstado === 'baja' ? new Date().toISOString() : null,
      }
      if (newPasswordHash) patchData.password_hash = newPasswordHash
      await writeClient.patch(doc._id).set(patchData).commit()
      return nuevoEstado
    }
  }

  const memUsers = getMemUsuarios()
  const idx = memUsers.findIndex(
    (u) =>
      String(u.id_usuario) === idOrEmailOrUser ||
      u.usuario.toLowerCase() === lower ||
      u.correo.toLowerCase() === lower
  )
  if (idx >= 0) {
    memUsers[idx].estado = nuevoEstado
    memUsers[idx].fecha_baja = nuevoEstado === 'baja' ? new Date().toISOString() : null
    if (newPasswordHash) memUsers[idx].password_hash = newPasswordHash
    return nuevoEstado
  }

  const { usuarios } = await fetchCloudAdminData()
  const found = usuarios.find(
    (u) =>
      String(u.id_usuario) === idOrEmailOrUser ||
      u.usuario.toLowerCase() === lower ||
      u.correo.toLowerCase() === lower
  )
  if (!found) return null

  const overrides = getEstadoOverrides()
  overrides[String(found.id_usuario)] = {
    ...overrides[String(found.id_usuario)],
    estado: nuevoEstado,
    fecha_baja: nuevoEstado === 'baja' ? new Date().toISOString() : null,
    ...(newPasswordHash ? { password_hash: newPasswordHash } : {}),
  }
  return nuevoEstado
}

export async function updateCloudUserPassword(
  emailOrUser: string,
  newPasswordHash: string
): Promise<boolean> {
  const lower = emailOrUser.trim().toLowerCase()
  let updated = false

  const writeClient = getWriteClient()
  if (writeClient) {
    try {
      const doc = await client.fetch(
        `*[_type == "controlUsuario" && (lower(correo) == $lower || lower(usuario) == $lower)][0]{ _id }`,
        { lower }
      )
      if (doc) {
        await writeClient.patch(doc._id).set({ password_hash: newPasswordHash }).commit()
        updated = true
      }
    } catch {
      // fallback to memory overrides below
    }
  }

  const memUsers = getMemUsuarios()
  const idx = memUsers.findIndex(
    (u) => u.correo.toLowerCase() === lower || u.usuario.toLowerCase() === lower
  )
  if (idx >= 0) {
    memUsers[idx].password_hash = newPasswordHash
    updated = true
  }

  const { usuarios } = await fetchCloudAdminData()
  const found = usuarios.find(
    (u) => u.correo.toLowerCase() === lower || u.usuario.toLowerCase() === lower
  )
  if (found) {
    const overrides = getEstadoOverrides()
    overrides[String(found.id_usuario)] = {
      ...overrides[String(found.id_usuario)],
      password_hash: newPasswordHash,
    }
    updated = true
  }

  return updated
}

export async function updateCloudUserRol(
  idUsuario: string,
  nuevoRol: RolUsuario
): Promise<RolUsuario | null> {
  const writeClient = getWriteClient()
  if (writeClient) {
    const doc = await client.fetch(
      `*[_type == "controlUsuario" && _id == $id][0]{ _id }`,
      { id: idUsuario }
    )
    if (doc) {
      await writeClient.patch(doc._id).set({ rol: nuevoRol }).commit()
      return nuevoRol
    }
  }

  const memUsers = getMemUsuarios()
  const foundMem = memUsers.find((u) => String(u.id_usuario) === idUsuario)
  if (foundMem) {
    foundMem.rol = nuevoRol
    return nuevoRol
  }

  const overrides = getEstadoOverrides()
  overrides[idUsuario] = {
    ...overrides[idUsuario],
    rol: nuevoRol,
  }
  return nuevoRol
}

export async function registerCloudUser(
  usuario: string,
  correo: string,
  passwordHash: string,
  requestedRol?: RolUsuario,
  ip: string = '127.0.0.1'
) {
  const lowerU = usuario.toLowerCase()
  const lowerC = correo.toLowerCase()

  const memUsers = getMemUsuarios()
  const memExisting = memUsers.find(
    (u) => u.usuario.toLowerCase() === lowerU || u.correo.toLowerCase() === lowerC
  )
  if (memExisting) {
    if (memExisting.estado === 'baja') {
      return { deactivated: true, existingEmail: memExisting.correo, existingUser: memExisting.usuario }
    }
    return { conflict: true }
  }

  let totalExistingCount = memUsers.length
  try {
    const existing = await client.fetch(
      `*[_type == "controlUsuario" && (lower(usuario) == $lowerU || lower(correo) == $lowerC)][0]{ _id, estado, correo, usuario }`,
      { lowerU, lowerC }
    )
    if (existing) {
      if (existing.estado === 'baja') {
        return { deactivated: true, existingEmail: existing.correo, existingUser: existing.usuario }
      }
      return { conflict: true }
    }
    const count = await client.fetch(`count(*[_type == "controlUsuario"])`)
    if (typeof count === 'number') totalExistingCount += count
  } catch {
    // ignore
  }

  const rol: RolUsuario = requestedRol === 'admin' ? 'admin' : 'usuario'

  const now = new Date().toISOString()
  const writeClient = getWriteClient()

  if (writeClient) {
    const created = await writeClient.create({
      _type: 'controlUsuario',
      usuario,
      correo,
      password_hash: passwordHash,
      rol,
      estado: 'activo',
      fecha_alta: now,
      fecha_baja: null,
    })

    await logCloudAccess(usuario, ip, 'Registro de cuenta')

    return {
      user: {
        id_usuario: created._id,
        usuario,
        correo,
        rol,
        estado: 'activo' as const,
      },
    }
  }

  const memId = `cloud-${Date.now().toString(36)}`
  memUsers.unshift({
    _id: memId,
    id_usuario: memId,
    usuario,
    correo,
    password_hash: passwordHash,
    rol,
    estado: 'activo',
    fecha_alta: now,
    fecha_baja: null,
  })

  await logCloudAccess(usuario, ip, 'Registro de cuenta')

  return {
    user: {
      id_usuario: memId,
      usuario,
      correo,
      rol,
      estado: 'activo' as const,
    },
  }
}

export async function findCloudUserForLogin(usuarioOrCorreo: string) {
  const lower = usuarioOrCorreo.toLowerCase()
  const overrides = getEstadoOverrides()

  const memFound = getMemUsuarios().find(
    (u) => u.usuario.toLowerCase() === lower || u.correo.toLowerCase() === lower
  )
  if (memFound) {
    const ov = overrides[String(memFound.id_usuario)]
    return {
      ...memFound,
      password_hash: ov?.password_hash || memFound.password_hash,
      rol: ov?.rol || memFound.rol || 'usuario',
      estado: ov?.estado || memFound.estado,
    }
  }

  const doc = await client.fetch(
    `*[_type == "controlUsuario" && (lower(usuario) == $lower || lower(correo) == $lower)][0]{
      _id,
      usuario,
      correo,
      password_hash,
      rol,
      estado
    }`,
    { lower }
  )
  if (!doc) return null
  const ov = overrides[String(doc._id)]
  return {
    ...doc,
    password_hash: ov?.password_hash || doc.password_hash,
    rol: ov?.rol || (doc.rol === 'admin' ? 'admin' : 'usuario'),
    estado: ov?.estado || doc.estado,
  }
}

export async function logCloudAccess(
  usuario: string,
  ip: string,
  operacion: string = 'Inicio de sesión'
) {
  const now = new Date().toISOString()
  const writeClient = getWriteClient()
  if (writeClient) {
    await writeClient.create({
      _type: 'historialLogin',
      usuario,
      operacion,
      direccion_ip: ip,
      fecha_acceso: now,
    })
    return
  }

  const memLogs = getMemLogins()
  memLogs.unshift({
    _id: `log-${Date.now().toString(36)}`,
    id_log: `L-${memLogs.length + 1}`,
    usuario,
    operacion,
    direccion_ip: ip,
    fecha_acceso: now,
  })
}

export async function saveCloudContactMessage(payload: {
  nombre: string
  correo: string
  asunto: string
  mensaje: string
  idioma: string
}) {
  const writeClient = getWriteClient()
  if (!writeClient) return true
  await writeClient.create({
    _type: 'mensajeContacto',
    ...payload,
    fecha_envio: new Date().toISOString(),
  })
  return true
}
