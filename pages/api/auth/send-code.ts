// pages/api/auth/send-code.ts
import type { NextApiRequest, NextApiResponse } from 'next'
import { ensureAppTables, getPool } from '../../../lib/db'
import { generateActivationCode, signActivationToken } from '../../../lib/auth'
import { findCloudUserForLogin } from '../../../lib/cloudStore'
import { sendActivationCodeEmail } from '../../../lib/mailer'

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })

  const correo = String(req.body?.correo || '').trim().toLowerCase()
  const fallbackUser = String(req.body?.usuario || '').trim()

  if (!correo) {
    return res.status(400).json({ error: 'Ingresa el correo electrónico que tenías registrado.' })
  }

  let foundEmail = correo
  let foundUsername = fallbackUser || correo.split('@')[0]
  let verifiedDeactivatedInServer = false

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
    if (rows[0].estado === 'activo') {
      return res.status(400).json({
        error: 'Esta cuenta ya se encuentra activa. Puedes iniciar sesión directamente.',
      })
    }

    foundEmail = rows[0].correo
    foundUsername = rows[0].usuario
    verifiedDeactivatedInServer = true

    const code = generateActivationCode()
    const expiresAtMs = Date.now() + 15 * 60 * 1000
    await pool.query(
      'UPDATE wp_control_usuarios SET codigo_activacion = ?, codigo_expira = ? WHERE id_usuario = ?',
      [code, new Date(expiresAtMs), rows[0].id_usuario]
    )

    const mailRes = await sendActivationCodeEmail(foundEmail, foundUsername, code)
    const token = signActivationToken(foundEmail, code, expiresAtMs)

    return res.status(200).json({
      ok: true,
      correo: foundEmail,
      usuario: foundUsername,
      activationToken: token,
      sentViaSmtp: mailRes.sentViaSmtp,
      previewUrl: mailRes.previewUrl,
      // Included when real SMTP is not configured so testing on Vercel works seamlessly
      demoCode: mailRes.sentViaSmtp ? undefined : code,
    })
  } catch {
    // 2. Cloud / Serverless fallback
    try {
      const cloudUser = await findCloudUserForLogin(correo)
      if (cloudUser) {
        if (cloudUser.estado === 'activo') {
          return res.status(400).json({
            error: 'Esta cuenta ya se encuentra activa. Puedes iniciar sesión directamente.',
          })
        }
        foundEmail = cloudUser.correo
        foundUsername = cloudUser.usuario
        verifiedDeactivatedInServer = true
      }

      // Allow client-verified deactivated user when serverless memory rotated
      if (!verifiedDeactivatedInServer && !req.body?.clientVerifiedBaja) {
        return res.status(404).json({
          error: 'No se encontró una cuenta dada de baja con ese correo electrónico.',
        })
      }

      const code = generateActivationCode()
      const expiresAtMs = Date.now() + 15 * 60 * 1000
      const mailRes = await sendActivationCodeEmail(foundEmail, foundUsername, code)
      const token = signActivationToken(foundEmail, code, expiresAtMs)

      return res.status(200).json({
        ok: true,
        correo: foundEmail,
        usuario: foundUsername,
        activationToken: token,
        sentViaSmtp: mailRes.sentViaSmtp,
        previewUrl: mailRes.previewUrl,
        demoCode: mailRes.sentViaSmtp ? undefined : code,
      })
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Error al enviar código de activación' })
    }
  }
}
