// pages/api/auth/activate.ts
import type { NextApiRequest, NextApiResponse } from 'next'
import { ensureAppTables, getPool } from '../../../lib/db'
import { hashPassword, verifyActivationToken } from '../../../lib/auth'
import { setCloudUserEstado } from '../../../lib/cloudStore'

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })

  const correo = String(req.body?.correo || '').trim().toLowerCase()
  const codigo = String(req.body?.codigo || '').trim()
  const activationToken = String(req.body?.activationToken || '').trim()
  const newPassword = String(req.body?.newPassword || '')

  if (!correo || !codigo) {
    return res.status(400).json({ error: 'Correo y código de activación son obligatorios.' })
  }

  // Cryptographically verify code + email + 15-min expiration
  const validToken = verifyActivationToken(correo, codigo, activationToken)
  if (!validToken) {
    return res.status(400).json({
      error: 'El código de activación es incorrecto o ha expirado.',
    })
  }

  const newHash = newPassword.length >= 6 ? hashPassword(newPassword) : undefined

  try {
    await ensureAppTables()
    const pool = getPool()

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

    return res.status(200).json({ ok: true, activated: true, origen: 'mysql' })
  } catch {
    try {
      await setCloudUserEstado(correo, 'activo', newHash)
      return res.status(200).json({ ok: true, activated: true, origen: 'sanity' })
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Error al reactivar la cuenta' })
    }
  }
}
