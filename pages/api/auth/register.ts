// pages/api/auth/register.ts
import type { NextApiRequest, NextApiResponse } from 'next'
import { ensureAppTables, getPool } from '../../../lib/db'
import { hashPassword } from '../../../lib/auth'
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

    return res.status(201).json({
      ok: true,
      registered: { id_usuario: insertRes.insertId, usuario, correo, estado: 'activo' },
      origen: 'mysql',
    })
  } catch {
    try {
      const result = await registerCloudUser(usuario, correo, passwordHash)
      if (result.conflict) {
        return res.status(409).json({ error: 'El usuario o correo ya se encuentra registrado.' })
      }
      return res.status(201).json({
        ok: true,
        registered: result.user,
        origen: 'sanity',
      })
    } catch (cloudErr: any) {
      return res.status(500).json({ error: cloudErr?.message || 'Error al registrar usuario' })
    }
  }
}
