// lib/mailer.ts
import nodemailer from 'nodemailer'

export interface SendActivationEmailResult {
  sentViaSmtp: boolean
  previewUrl?: string
}

async function sendTransactionalEmail(
  toEmail: string,
  subject: string,
  html: string
): Promise<SendActivationEmailResult> {
  const smtpHost = process.env.SMTP_HOST
  const smtpPort = Number(process.env.SMTP_PORT || 587)
  const smtpUser = process.env.SMTP_USER
  const smtpPass = process.env.SMTP_PASS

  // 1. Real SMTP if configured
  if (smtpHost && smtpUser && smtpPass) {
    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpPort === 465,
      auth: { user: smtpUser, pass: smtpPass },
    })

    await transporter.sendMail({
      from: `"ConectaQR Seguridad" <${smtpUser}>`,
      to: toEmail,
      subject,
      html,
    })

    return { sentViaSmtp: true }
  }

  // 2. Automatic Ethereal SMTP test inbox so real email HTML is generated & viewable via URL without credentials
  try {
    const testAccount = await nodemailer.createTestAccount()
    const transporter = nodemailer.createTransport({
      host: testAccount.smtp.host,
      port: testAccount.smtp.port,
      secure: testAccount.smtp.secure,
      auth: {
        user: testAccount.user,
        pass: testAccount.pass,
      },
    })

    const info = await transporter.sendMail({
      from: '"ConectaQR Seguridad" <no-reply@conectaqr.app>',
      to: toEmail,
      subject,
      html,
    })

    const preview = nodemailer.getTestMessageUrl(info)
    return {
      sentViaSmtp: false,
      previewUrl: typeof preview === 'string' ? preview : undefined,
    }
  } catch {
    return { sentViaSmtp: false }
  }
}

export async function sendActivationCodeEmail(
  toEmail: string,
  usuario: string,
  code: string
): Promise<SendActivationEmailResult> {
  const html = `
    <div style="font-family: Segoe UI, Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 14px;">
      <h2 style="color: #0f172a; margin-top: 0;">Reactivación de cuenta — ConectaQR</h2>
      <p style="color: #334155; font-size: 14px;">Hola <strong>${usuario}</strong>,</p>
      <p style="color: #334155; font-size: 14px;">Recibimos una solicitud para reactivar tu cuenta vinculada al correo <strong>${toEmail}</strong>. Ingresa el siguiente código de verificación de 6 dígitos en el formulario de activación:</p>
      <div style="margin: 20px 0; padding: 16px; background: #f0f9ff; border: 1px solid #bae6fd; border-radius: 10px; text-align: center; font-size: 28px; font-weight: 800; letter-spacing: 6px; color: #0369a1;">
        ${code}
      </div>
      <p style="color: #64748b; font-size: 12px;">Este código tiene validez de 15 minutos.</p>
    </div>
  `

  return sendTransactionalEmail(toEmail, `Código de activación ConectaQR: ${code}`, html)
}

export async function sendPasswordResetCodeEmail(
  toEmail: string,
  usuario: string,
  code: string
): Promise<SendActivationEmailResult> {
  const html = `
    <div style="font-family: Segoe UI, Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 14px;">
      <h2 style="color: #0f172a; margin-top: 0;">Recuperación de contraseña — ConectaQR</h2>
      <p style="color: #334155; font-size: 14px;">Hola <strong>${usuario}</strong>,</p>
      <p style="color: #334155; font-size: 14px;">Recibimos una solicitud para restablecer la contraseña de tu cuenta vinculada al correo <strong>${toEmail}</strong>. Ingresa el siguiente código de verificación de 6 dígitos para crear una nueva contraseña:</p>
      <div style="margin: 20px 0; padding: 16px; background: #f0f9ff; border: 1px solid #bae6fd; border-radius: 10px; text-align: center; font-size: 28px; font-weight: 800; letter-spacing: 6px; color: #0369a1;">
        ${code}
      </div>
      <p style="color: #64748b; font-size: 12px;">Este código expira en 15 minutos. Si no solicitaste este cambio, puedes ignorar este mensaje.</p>
    </div>
  `

  return sendTransactionalEmail(toEmail, `Recupera tu contraseña en ConectaQR: ${code}`, html)
}
