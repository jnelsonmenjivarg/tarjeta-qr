// pages/api/auth/login.ts
import type { NextApiRequest, NextApiResponse } from 'next'
import { ensureAppTables, getPool } from '../../../lib/db'
import { getClientIp, verifyPassword } from '../../../lib/auth'
import { findCloudUserForLogin, logCloudAccess } from '../../../lib/cloudStore'

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })

  const usuario = String(req.body?.usuario || '').trim()
  const password = String(req.body?.password || '')

  if (!usuario || !password) {
    return res.status(400).json({ error: 'Ingresa tu usuario/correo y contraseña.' })
  }

  const ip = getClientIp(req)

  try {
    await ensureAppTables()
    const pool = getPool()

    const [rows] = await pool.query<any[]>(
      'SELECT * FROM wp_control_usuarios WHERE usuario = ? OR correo = ? LIMIT 1',
      [usuario, usuario]
    )

    if (rows.length === 0) {
      return res.status(401).json({ error: 'Credenciales inválidas.' })
    }

    const user = rows[0]
    if (user.estado === 'baja') {
      return res.status(403).json({
        error: 'Esta cuenta se encuentra dada de baja lógica. Contacta al administrador.',
      })
    }

    if (!verifyPassword(password, user.password_hash)) {
      return res.status(401).json({ error: 'Contraseña incorrecta.' })
    }

    await pool.query(
      `INSERT INTO wp_historial_logins (id_usuario, usuario, direccion_ip, fecha_acceso)
       VALUES (?, ?, ?, NOW())`,
      [user.id_usuario, user.usuario, ip]
    )

    return res.status(200).json({
      ok: true,
      user: {
        id_usuario: user.id_usuario,
        usuario: user.usuario,
        correo: user.correo,
        estado: user.estado,
      },
      ip,
      origen: 'mysql',
    })
  } catch {
    // Cloud fallback via Sanity when MySQL is unavailable (Vercel)
    try {
      const cloudUser = await findCloudUserForLogin(usuario)
      if (!cloudUser) {
        return res.status(401).json({ error: 'Credenciales inválidas.' })
      }
      if (cloudUser.estado === 'baja') {
        return res.status(403).json({
          error: 'Esta cuenta se encuentra dada de baja lógica. Contacta al administrador.',
        })
      }
      if (!verifyPassword(password, cloudUser.password_hash)) {
        return res.status(401).json({ error: 'Contraseña incorrecta.' })
      }

      await logCloudAccess(cloudUser.usuario, ip)

      return res.status(200).json({
        ok: true,
        user: {
          id_usuario: cloudUser._id,
          usuario: cloudUser.usuario,
          correo: cloudUser.correo,
          estado: cloudUser.estado,
        },
        ip,
        origen: 'sanity',
      })
    } catch (cloudErr: any) {
      return res.status(500).json({ error: cloudErr?.message || 'Error al iniciar sesión' })
    }
  }
}
