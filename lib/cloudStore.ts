// lib/cloudStore.ts
import { client, getWriteClient } from './sanity.client'
import { PerfilData } from './types'

export interface CloudUsuario {
  _id: string
  id_usuario: string | number
  usuario: string
  correo: string
  password_hash?: string
  estado: 'activo' | 'baja'
  fecha_alta: string
  fecha_baja: string | null
}

export interface CloudLogin {
  _id: string
  id_log: string | number
  usuario: string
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
  var _memEstadoOverrides: Record<string, { estado: 'activo' | 'baja'; fecha_baja: string | null }> | undefined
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
  cards.unshift(card)
}

function getEstadoOverrides() {
  if (!global._memEstadoOverrides) global._memEstadoOverrides = {}
  return global._memEstadoOverrides
}

const DEMO_USERS: CloudUsuario[] = [
  {
    _id: 'demo-2',
    id_usuario: 2,
    usuario: 'pruebapresentacionfinal',
    correo: 'jnmg2407@gmail.com',
    estado: 'activo',
    fecha_alta: '2026-11-28T02:42:07.000Z',
    fecha_baja: null,
  },
  {
    _id: 'demo-1',
    id_usuario: 1,
    usuario: 'NelsonMenjivar',
    correo: 'nmenjiva@gmail.com',
    estado: 'activo',
    fecha_alta: '2026-11-23T03:14:17.000Z',
    fecha_baja: null,
  },
]

const DEMO_LOGINS: CloudLogin[] = [
  {
    _id: 'log-6',
    id_log: 6,
    usuario: 'NelsonMenjivar',
    direccion_ip: '::1',
    fecha_acceso: '2026-11-30T23:31:31.000Z',
  },
  {
    _id: 'log-3',
    id_log: 3,
    usuario: 'pruebapresentacionfinal',
    direccion_ip: '::1',
    fecha_acceso: '2026-11-28T02:42:07.000Z',
  },
  {
    _id: 'log-1',
    id_log: 1,
    usuario: 'NelsonMenjivar',
    direccion_ip: '::1',
    fecha_acceso: '2026-11-23T03:14:17.000Z',
  },
]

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
        estado,
        fecha_alta,
        fecha_baja
      }`
    )
    const rawLogins = await client.fetch(
      `*[_type == "historialLogin"] | order(fecha_acceso desc)[0...30] {
        _id,
        usuario,
        direccion_ip,
        fecha_acceso
      }`
    )

    const sanityUsers: CloudUsuario[] =
      Array.isArray(rawUsers) && rawUsers.length > 0
        ? rawUsers.map((u: any) => {
            const ov = overrides[String(u._id)]
            return {
              _id: u._id,
              id_usuario: u._id,
              usuario: u.usuario,
              correo: u.correo,
              estado: ov ? ov.estado : u.estado === 'baja' ? 'baja' : 'activo',
              fecha_alta: u.fecha_alta || new Date().toISOString(),
              fecha_baja: ov ? ov.fecha_baja : u.fecha_baja || null,
            }
          })
        : DEMO_USERS.map((u) => {
            const ov = overrides[String(u.id_usuario)]
            return ov ? { ...u, estado: ov.estado, fecha_baja: ov.fecha_baja } : u
          })

    const combinedUsers = [
      ...memUsers.map((u) => {
        const ov = overrides[String(u.id_usuario)]
        return ov ? { ...u, estado: ov.estado, fecha_baja: ov.fecha_baja } : u
      }),
      ...sanityUsers.filter(
        (su) => !memUsers.some((mu) => mu.usuario.toLowerCase() === su.usuario.toLowerCase())
      ),
    ]

    const baseLogins: CloudLogin[] =
      Array.isArray(rawLogins) && rawLogins.length > 0
        ? rawLogins.map((l: any, idx: number) => ({
            _id: l._id,
            id_log: rawLogins.length - idx,
            usuario: l.usuario,
            direccion_ip: l.direccion_ip || '0.0.0.0',
            fecha_acceso: l.fecha_acceso || new Date().toISOString(),
          }))
        : DEMO_LOGINS

    const combinedLogins = [...memLogs, ...baseLogins].slice(0, 30)

    return { usuarios: combinedUsers, logins: combinedLogins }
  } catch {
    return {
      usuarios: [...memUsers, ...DEMO_USERS],
      logins: [...memLogs, ...DEMO_LOGINS],
    }
  }
}

export async function toggleCloudUserEstado(idUsuario: string): Promise<'activo' | 'baja' | null> {
  const writeClient = getWriteClient()
  if (writeClient) {
    const doc = await client.fetch(
      `*[_type == "controlUsuario" && _id == $id][0]{ _id, estado }`,
      { id: idUsuario }
    )
    if (doc) {
      const nuevoEstado = doc.estado === 'activo' ? 'baja' : 'activo'
      await writeClient
        .patch(doc._id)
        .set({
          estado: nuevoEstado,
          fecha_baja: nuevoEstado === 'baja' ? new Date().toISOString() : null,
        })
        .commit()
      return nuevoEstado
    }
  }

  // Fallback in-memory toggle when SANITY_API_TOKEN is not configured
  const { usuarios } = await fetchCloudAdminData()
  const found = usuarios.find(
    (u) => String(u.id_usuario) === idUsuario || String(u._id) === idUsuario
  )
  if (!found) return null

  const nuevoEstado: 'activo' | 'baja' = found.estado === 'activo' ? 'baja' : 'activo'
  const overrides = getEstadoOverrides()
  overrides[String(found.id_usuario)] = {
    estado: nuevoEstado,
    fecha_baja: nuevoEstado === 'baja' ? new Date().toISOString() : null,
  }
  return nuevoEstado
}

export async function registerCloudUser(
  usuario: string,
  correo: string,
  passwordHash: string,
  ip: string
) {
  const memUsers = getMemUsuarios()
  if (
    memUsers.some(
      (u) =>
        u.usuario.toLowerCase() === usuario.toLowerCase() ||
        u.correo.toLowerCase() === correo.toLowerCase()
    )
  ) {
    return { conflict: true }
  }

  try {
    const existing = await client.fetch(
      `*[_type == "controlUsuario" && (usuario == $usuario || correo == $correo)][0]{ _id }`,
      { usuario, correo }
    )
    if (existing) {
      return { conflict: true }
    }
  } catch {
    // ignore read error
  }

  const now = new Date().toISOString()
  const writeClient = getWriteClient()

  if (writeClient) {
    const created = await writeClient.create({
      _type: 'controlUsuario',
      usuario,
      correo,
      password_hash: passwordHash,
      estado: 'activo',
      fecha_alta: now,
      fecha_baja: null,
    })

    await writeClient.create({
      _type: 'historialLogin',
      usuario,
      direccion_ip: ip,
      fecha_acceso: now,
    })

    return {
      user: {
        id_usuario: created._id,
        usuario,
        correo,
        estado: 'activo' as const,
      },
    }
  }

  // Fallback runtime registration when SANITY_API_TOKEN is not set in Vercel
  const memId = `cloud-${Date.now().toString(36)}`
  memUsers.unshift({
    _id: memId,
    id_usuario: memId,
    usuario,
    correo,
    password_hash: passwordHash,
    estado: 'activo',
    fecha_alta: now,
    fecha_baja: null,
  })

  const memLogs = getMemLogins()
  memLogs.unshift({
    _id: `log-${Date.now().toString(36)}`,
    id_log: `L-${memLogs.length + 10}`,
    usuario,
    direccion_ip: ip,
    fecha_acceso: now,
  })

  return {
    user: {
      id_usuario: memId,
      usuario,
      correo,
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
    return ov ? { ...memFound, estado: ov.estado } : memFound
  }

  const doc = await client.fetch(
    `*[_type == "controlUsuario" && (usuario == $u || correo == $u)][0]{
      _id,
      usuario,
      correo,
      password_hash,
      estado
    }`,
    { u: usuarioOrCorreo }
  )
  if (!doc) return null
  const ov = overrides[String(doc._id)]
  return ov ? { ...doc, estado: ov.estado } : doc
}

export async function logCloudAccess(usuario: string, ip: string) {
  const now = new Date().toISOString()
  const writeClient = getWriteClient()
  if (writeClient) {
    await writeClient.create({
      _type: 'historialLogin',
      usuario,
      direccion_ip: ip,
      fecha_acceso: now,
    })
    return
  }

  const memLogs = getMemLogins()
  memLogs.unshift({
    _id: `log-${Date.now().toString(36)}`,
    id_log: `L-${memLogs.length + 10}`,
    usuario,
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
