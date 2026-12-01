// pages/api/auth/register.ts
import type { NextApiRequest, NextApiResponse } from 'next'
import { ensureAppTables, getPool } from '../../../lib/db'
import { getClientIp, hashPassword } from '../../../lib/auth'
import { registerCloudUser } from '../../../lib/cloudStore'

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })

  const usuario = String(req.body?.usuario || '').trim()
  const correo = String(req.body?.correo || '').trim().toLowerCase()
  const password = String(req.body?.password || '')

  if (!usuario || !correo || password.length < 6) {
    return res.status(400).json({
      error: 'Usuario, correo válido y contraseña de al menos 6 caracteres son obligatorios.',
    })
  }

  const passwordHash = hashPassword(password)
  const ip = getClientIp(req)

  try {
    await ensureAppTables()
    const pool = getPool()

    const [existing] = await pool.query<any[]>(
      'SELECT id_usuario FROM wp_control_usuarios WHERE usuario = ? OR correo = ? LIMIT 1',
      [usuario, correo]
    )
    if (existing.length > 0) {
      return res.status(409).json({ error: 'El usuario o correo ya se encuentra registrado.' })
    }

    const [insertRes] = await pool.query<any>(
      `INSERT INTO wp_control_usuarios (usuario, correo, password_hash, estado, fecha_alta)
       VALUES (?, ?, ?, 'activo', NOW())`,
      [usuario, correo, passwordHash]
    )

    await pool.query(
      `INSERT INTO wp_historial_logins (id_usuario, usuario, direccion_ip, fecha_acceso)
       VALUES (?, ?, ?, NOW())`,
      [insertRes.insertId, usuario, ip]
    )

    return res.status(201).json({
      ok: true,
      user: { id_usuario: insertRes.insertId, usuario, correo, estado: 'activo' },
      origen: 'mysql',
    })
  } catch {
    // Cloud fallback via Sanity when MySQL is unavailable (Vercel)
    try {
      const result = await registerCloudUser(usuario, correo, passwordHash, ip)
      if (result.conflict) {
        return res.status(409).json({ error: 'El usuario o correo ya se encuentra registrado.' })
      }
      if (result.error) {
        return res.status(500).json({ error: result.error })
      }
      return res.status(201).json({
        ok: true,
        user: result.user,
        origen: 'sanity',
      })
    } catch (cloudErr: any) {
      return res.status(500).json({ error: cloudErr?.message || 'Error al registrar usuario' })
    }
  }
}
