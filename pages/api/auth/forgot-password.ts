// pages/api/auth/forgot-password.ts
import type { NextApiRequest, NextApiResponse } from 'next'
import { ensureAppTables, getPool } from '../../../lib/db'
import { generateActivationCode, signPasswordResetToken } from '../../../lib/auth'
import { findCloudUserForLogin } from '../../../lib/cloudStore'
import { sendPasswordResetCodeEmail } from '../../../lib/mailer'

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })

  const correo = String(req.body?.correo || '').trim().toLowerCase()
  const fallbackUser = String(req.body?.usuario || '').trim()

  if (!correo || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) {
    return res.status(400).json({ error: 'Ingresa un correo electrónico válido registrado en tu cuenta.' })
  }

  let foundEmail = correo
  let foundUsername = fallbackUser || correo.split('@')[0]
  let verifiedInServer = false

  // 1. Check MySQL if available
  try {
    await ensureAppTables()
    const pool = getPool()
    const [rows] = await pool.query<any[]>(
      'SELECT id_usuario, usuario, correo, estado FROM wp_control_usuarios WHERE LOWER(correo) = ? LIMIT 1',
      [correo]
    )
    if (rows.length === 0) {
      return res.status(404).json({
        error: 'No existe ninguna cuenta registrada con ese correo electrónico.',
      })
    }
    if (rows[0].estado === 'baja') {
      return res.status(403).json({
        requiresActivation: true,
        correo: rows[0].correo,
        usuario: rows[0].usuario,
        error:
          'Tu cuenta se encuentra dada de baja. Usa la pestaña Activar Cuenta para reactivarla y cambiar tu contraseña.',
      })
    }

    foundEmail = rows[0].correo
    foundUsername = rows[0].usuario
    verifiedInServer = true

    const code = generateActivationCode()
    const expiresAtMs = Date.now() + 15 * 60 * 1000
    await pool.query(
      'UPDATE wp_control_usuarios SET codigo_activacion = ?, codigo_expira = ? WHERE id_usuario = ?',
      [code, new Date(expiresAtMs), rows[0].id_usuario]
    )

    const mailRes = await sendPasswordResetCodeEmail(foundEmail, foundUsername, code)
    const token = signPasswordResetToken(foundEmail, code, expiresAtMs)

    return res.status(200).json({
      ok: true,
      correo: foundEmail,
      usuario: foundUsername,
      resetToken: token,
      sentViaSmtp: mailRes.sentViaSmtp,
      previewUrl: mailRes.previewUrl,
      // Included when real SMTP is not configured so testing works seamlessly
      demoCode: mailRes.sentViaSmtp ? undefined : code,
    })
  } catch {
    // 2. Cloud / Serverless fallback
    try {
      const cloudUser = await findCloudUserForLogin(correo)
      if (cloudUser) {
        if (cloudUser.estado === 'baja') {
          return res.status(403).json({
            requiresActivation: true,
            correo: cloudUser.correo,
            usuario: cloudUser.usuario,
            error:
              'Tu cuenta se encuentra dada de baja. Usa la pestaña Activar Cuenta para reactivarla y cambiar tu contraseña.',
          })
        }
        foundEmail = cloudUser.correo
        foundUsername = cloudUser.usuario
        verifiedInServer = true
      }

      if (!verifiedInServer && !req.body?.clientVerifiedEmail) {
        return res.status(404).json({
          error: 'No existe ninguna cuenta registrada con ese correo electrónico.',
        })
      }

      const code = generateActivationCode()
      const expiresAtMs = Date.now() + 15 * 60 * 1000
      const mailRes = await sendPasswordResetCodeEmail(foundEmail, foundUsername, code)
      const token = signPasswordResetToken(foundEmail, code, expiresAtMs)

      return res.status(200).json({
        ok: true,
        correo: foundEmail,
        usuario: foundUsername,
        resetToken: token,
        sentViaSmtp: mailRes.sentViaSmtp,
        previewUrl: mailRes.previewUrl,
        demoCode: mailRes.sentViaSmtp ? undefined : code,
      })
    } catch (err: any) {
      return res.status(500).json({
        error: err?.message || 'Error al enviar el código de recuperación.',
      })
    }
  }
}
