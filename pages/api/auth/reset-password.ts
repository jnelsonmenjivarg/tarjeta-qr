// pages/api/auth/reset-password.ts
import type { NextApiRequest, NextApiResponse } from 'next'
import { ensureAppTables, getPool } from '../../../lib/db'
import { getClientIp, hashPassword, verifyPasswordResetToken } from '../../../lib/auth'
import {
  findCloudUserForLogin,
  logCloudAccess,
  updateCloudUserPassword,
} from '../../../lib/cloudStore'

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })

  const correo = String(req.body?.correo || '').trim().toLowerCase()
  const codigo = String(req.body?.codigo || '').trim()
  const resetToken = String(req.body?.resetToken || '').trim()
  const newPassword = String(req.body?.newPassword || '')
  const fallbackUsuario = String(req.body?.usuario || '').trim()

  if (!correo || !codigo || !resetToken) {
    return res.status(400).json({ error: 'Correo y código de verificación son obligatorios.' })
  }

  if (newPassword.length < 6) {
    return res.status(400).json({ error: 'La nueva contraseña debe tener al menos 6 caracteres.' })
  }

  const validToken = verifyPasswordResetToken(correo, codigo, resetToken)
  if (!validToken) {
    return res.status(400).json({
      error: 'El código de recuperación es incorrecto o ha expirado.',
    })
  }

  const newHash = hashPassword(newPassword)
  const ip = getClientIp(req)

  try {
    await ensureAppTables()
    const pool = getPool()

    const [rows] = await pool.query<any[]>(
      'SELECT id_usuario, usuario, estado FROM wp_control_usuarios WHERE LOWER(correo) = ? LIMIT 1',
      [correo]
    )

    if (rows.length === 0) {
      return res.status(404).json({
        error: 'No existe ninguna cuenta registrada con ese correo electrónico.',
      })
    }

    await pool.query(
      `UPDATE wp_control_usuarios
       SET password_hash = ?, codigo_activacion = NULL, codigo_expira = NULL
       WHERE LOWER(correo) = ?`,
      [newHash, correo]
    )

    await pool.query(
      `INSERT INTO wp_historial_logins (id_usuario, usuario, operacion, direccion_ip, fecha_acceso)
       VALUES (?, ?, 'Recuperación de clave', ?, NOW())`,
      [rows[0].id_usuario, rows[0].usuario, ip]
    )

    return res.status(200).json({
      ok: true,
      reset: true,
      usuario: rows[0].usuario,
      correo,
      ip,
      origen: 'mysql',
    })
  } catch {
    try {
      await updateCloudUserPassword(correo, newHash)
      const found = await findCloudUserForLogin(correo)
      const uname = found?.usuario || fallbackUsuario || correo.split('@')[0]
      await logCloudAccess(uname, ip, 'Recuperación de clave')

      return res.status(200).json({
        ok: true,
        reset: true,
        usuario: uname,
        correo,
        ip,
        origen: 'sanity',
      })
    } catch (err: any) {
      return res.status(500).json({
        error: err?.message || 'Error al actualizar la contraseña.',
      })
    }
  }
}
