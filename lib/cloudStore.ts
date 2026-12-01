// lib/cloudStore.ts
import { client, getWriteClient } from './sanity.client'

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

    const usuarios: CloudUsuario[] =
      Array.isArray(rawUsers) && rawUsers.length > 0
        ? rawUsers.map((u: any, idx: number) => ({
            _id: u._id,
            id_usuario: u._id,
            usuario: u.usuario,
            correo: u.correo,
            estado: u.estado === 'baja' ? 'baja' : 'activo',
            fecha_alta: u.fecha_alta || new Date().toISOString(),
            fecha_baja: u.fecha_baja || null,
          }))
        : DEMO_USERS

    const logins: CloudLogin[] =
      Array.isArray(rawLogins) && rawLogins.length > 0
        ? rawLogins.map((l: any, idx: number) => ({
            _id: l._id,
            id_log: rawLogins.length - idx,
            usuario: l.usuario,
            direccion_ip: l.direccion_ip || '0.0.0.0',
            fecha_acceso: l.fecha_acceso || new Date().toISOString(),
          }))
        : DEMO_LOGINS

    return { usuarios, logins }
  } catch {
    return { usuarios: DEMO_USERS, logins: DEMO_LOGINS }
  }
}

export async function toggleCloudUserEstado(idUsuario: string): Promise<'activo' | 'baja' | null> {
  const writeClient = getWriteClient()
  if (!writeClient) return null

  const doc = await client.fetch(
    `*[_type == "controlUsuario" && _id == $id][0]{ _id, estado }`,
    { id: idUsuario }
  )
  if (!doc) return null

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

export async function registerCloudUser(
  usuario: string,
  correo: string,
  passwordHash: string,
  ip: string
) {
  const existing = await client.fetch(
    `*[_type == "controlUsuario" && (usuario == $usuario || correo == $correo)][0]{ _id }`,
    { usuario, correo }
  )
  if (existing) {
    return { conflict: true }
  }

  const writeClient = getWriteClient()
  if (!writeClient) {
    return { error: 'Falta configurar SANITY_API_TOKEN en Vercel para registrar en la nube.' }
  }

  const now = new Date().toISOString()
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

export async function findCloudUserForLogin(usuarioOrCorreo: string) {
  return client.fetch(
    `*[_type == "controlUsuario" && (usuario == $u || correo == $u)][0]{
      _id,
      usuario,
      correo,
      password_hash,
      estado
    }`,
    { u: usuarioOrCorreo }
  )
}

export async function logCloudAccess(usuario: string, ip: string) {
  const writeClient = getWriteClient()
  if (!writeClient) return
  await writeClient.create({
    _type: 'historialLogin',
    usuario,
    direccion_ip: ip,
    fecha_acceso: new Date().toISOString(),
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
