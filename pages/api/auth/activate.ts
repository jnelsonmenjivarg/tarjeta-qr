// pages/api/auth/activate.ts
import type { NextApiRequest, NextApiResponse } from 'next'
import { ensureAppTables, getPool } from '../../../lib/db'
import { getClientIp, hashPassword, verifyActivationToken } from '../../../lib/auth'
import { findCloudUserForLogin, logCloudAccess, setCloudUserEstado } from '../../../lib/cloudStore'

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })

  const correo = String(req.body?.correo || '').trim().toLowerCase()
  const codigo = String(req.body?.codigo || '').trim()
  const activationToken = String(req.body?.activationToken || '').trim()
  const newPassword = String(req.body?.newPassword || '')
  const fallbackUsuario = String(req.body?.usuario || '').trim()

  if (!correo || !codigo) {
    return res.status(400).json({ error: 'Correo y código de activación son obligatorios.' })
  }

  const validToken = verifyActivationToken(correo, codigo, activationToken)
  if (!validToken) {
    return res.status(400).json({
      error: 'El código de activación es incorrecto o ha expirado.',
    })
  }

  const newHash = newPassword.length >= 6 ? hashPassword(newPassword) : undefined
  const ip = getClientIp(req)

  try {
    await ensureAppTables()
    const pool = getPool()

    const [rows] = await pool.query<any[]>(
      'SELECT id_usuario, usuario FROM wp_control_usuarios WHERE LOWER(correo) = ? LIMIT 1',
      [correo]
    )

    if (newHash) {
      await pool.query(
        `UPDATE wp_control_usuarios
         SET estado = 'activo', fecha_baja = NULL, codigo_activacion = NULL, codigo_expira = NULL, password_hash = ?
         WHERE LOWER(correo) = ?`,
        [newHash, correo]
      )
    } else {
      await pool.query(
        `UPDATE wp_control_usuarios
         SET estado = 'activo', fecha_baja = NULL, codigo_activacion = NULL, codigo_expira = NULL
         WHERE LOWER(correo) = ?`,
        [correo]
      )
    }

    if (rows.length > 0) {
      await pool.query(
        `INSERT INTO wp_historial_logins (id_usuario, usuario, operacion, direccion_ip, fecha_acceso)
         VALUES (?, ?, 'Reactivación con código', ?, NOW())`,
        [rows[0].id_usuario, rows[0].usuario, ip]
      )
    }

    return res.status(200).json({
      ok: true,
      activated: true,
      usuario: rows[0]?.usuario || fallbackUsuario,
      ip,
      origen: 'mysql',
    })
  } catch {
    try {
      await setCloudUserEstado(correo, 'activo', newHash)
      const found = await findCloudUserForLogin(correo)
      const uname = found?.usuario || fallbackUsuario || correo.split('@')[0]
      await logCloudAccess(uname, ip, 'Reactivación con código')
      return res.status(200).json({ ok: true, activated: true, usuario: uname, ip, origen: 'sanity' })
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Error al reactivar la cuenta' })
    }
  }
}
