// pages/api/auth/register.ts
import type { NextApiRequest, NextApiResponse } from 'next'
import { ensureAppTables, getPool } from '../../../lib/db'
import { getClientIp, hashPassword } from '../../../lib/auth'
import { registerCloudUser, RolUsuario } from '../../../lib/cloudStore'

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })

  const usuario = String(req.body?.usuario || '').trim()
  const correo = String(req.body?.correo || '').trim().toLowerCase()
  const password = String(req.body?.password || '')
  const requestedRol: RolUsuario = req.body?.rol === 'admin' ? 'admin' : 'usuario'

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
      'SELECT id_usuario, usuario, correo, estado FROM wp_control_usuarios WHERE usuario = ? OR correo = ? LIMIT 1',
      [usuario, correo]
    )
    if (existing.length > 0) {
      const found = existing[0]
      if (found.estado === 'baja') {
        return res.status(403).json({
          requiresActivation: true,
          correo: found.correo,
          usuario: found.usuario,
          error:
            'Esta cuenta estuvo registrada y fue dada de baja. Usa el Formulario de Activación enviando un código a tu correo registrado.',
        })
      }
      return res.status(409).json({ error: 'El usuario o correo ya se encuentra registrado.' })
    }

    const [countRows] = await pool.query<any[]>(
      'SELECT COUNT(*) AS total FROM wp_control_usuarios'
    )
    const isFirst = Number(countRows?.[0]?.total || 0) === 0
    const rol: RolUsuario =
      requestedRol === 'admin' || isFirst || usuario.toLowerCase() === 'admin'
        ? 'admin'
        : 'usuario'

    const [insertRes] = await pool.query<any>(
      `INSERT INTO wp_control_usuarios (usuario, correo, password_hash, rol, estado, fecha_alta)
       VALUES (?, ?, ?, ?, 'activo', NOW())`,
      [usuario, correo, passwordHash, rol]
    )

    await pool.query(
      `INSERT INTO wp_historial_logins (id_usuario, usuario, operacion, direccion_ip, fecha_acceso)
       VALUES (?, ?, 'Registro de cuenta', ?, NOW())`,
      [insertRes.insertId, usuario, ip]
    )

    return res.status(201).json({
      ok: true,
      registered: { id_usuario: insertRes.insertId, usuario, correo, rol, estado: 'activo' },
      ip,
      origen: 'mysql',
    })
  } catch {
    try {
      const result = await registerCloudUser(usuario, correo, passwordHash, requestedRol, ip)
      if ((result as any).deactivated) {
        return res.status(403).json({
          requiresActivation: true,
          correo: (result as any).existingEmail || correo,
          usuario: (result as any).existingUser || usuario,
          error:
            'Esta cuenta estuvo registrada y fue dada de baja. Usa el Formulario de Activación enviando un código a tu correo registrado.',
        })
      }
      if (result.conflict) {
        return res.status(409).json({ error: 'El usuario o correo ya se encuentra registrado.' })
      }
      return res.status(201).json({
        ok: true,
        registered: result.user,
        ip,
        origen: 'sanity',
      })
    } catch (cloudErr: any) {
      return res.status(500).json({ error: cloudErr?.message || 'Error al registrar usuario' })
    }
  }
}
