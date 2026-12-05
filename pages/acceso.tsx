// pages/acceso.tsx
import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/router'
import Layout from '../components/Layout'
import { useLanguage } from '../lib/i18n'
import {
  ActiveSessionUser,
  clearActiveSession,
  getActiveSession,
  getLocalUserCards,
  getLocalUsersDb,
  mergeUserCards,
  RolUsuario,
  saveActiveSession,
  saveLocalLoginRecord,
  saveLocalUserRecord,
  updateLocalUserPassword,
  updateLocalUserStatus,
} from '../lib/session'

export default function AccesoPage() {
  const { lang, t } = useLanguage()
  const router = useRouter()
  const [mode, setMode] = useState<'login' | 'register' | 'activate' | 'forgot'>('login')
  const [usuario, setUsuario] = useState('')
  const [correo, setCorreo] = useState('')
  const [password, setPassword] = useState('')

  // Activation flow states
  const [actEmail, setActEmail] = useState('')
  const [actCode, setActCode] = useState('')
  const [actToken, setActToken] = useState('')
  const [actNewPassword, setActNewPassword] = useState('')
  const [codeSent, setCodeSent] = useState(false)
  const [previewEmailUrl, setPreviewEmailUrl] = useState('')
  const [demoCodeHint, setDemoCodeHint] = useState('')

  // Forgot password flow states
  const [forgotEmail, setForgotEmail] = useState('')
  const [forgotCode, setForgotCode] = useState('')
  const [forgotToken, setForgotToken] = useState('')
  const [forgotNewPassword, setForgotNewPassword] = useState('')
  const [forgotConfirmPassword, setForgotConfirmPassword] = useState('')
  const [forgotCodeSent, setForgotCodeSent] = useState(false)

  const [activeUser, setActiveUser] = useState<ActiveSessionUser | null>(null)
  const [infoMsg, setInfoMsg] = useState('')
  const [errorMsg, setErrorMsg] = useState('')
  const [loading, setLoading] = useState(false)

  const syncSession = () => {
    setActiveUser(getActiveSession())
  }

  useEffect(() => {
    syncSession()
    window.addEventListener('conectaqr-auth-change', syncSession)
    return () => window.removeEventListener('conectaqr-auth-change', syncSession)
  }, [])

  const routeAuthenticatedUser = async (u: string, c: string) => {
    try {
      const params = new URLSearchParams({ usuario: u || '', correo: c || '' })
      const res = await fetch(`/api/tarjetas?${params.toString()}`)
      const data = await res.json()
      const apiCards = Array.isArray(data.cards) ? data.cards : []
      const localCards = getLocalUserCards(u)
      const allMyCards = mergeUserCards(apiCards, localCards)

      if (allMyCards.length > 0) {
        await router.push('/tarjetas')
      } else {
        await router.push('/crear-tarjeta')
      }
    } catch {
      const localCards = getLocalUserCards(u)
      await router.push(localCards.length > 0 ? '/tarjetas' : '/crear-tarjeta')
    }
  }

  const switchToActivationWithEmail = (emailToActivate: string, msg?: string) => {
    setMode('activate')
    setActEmail(emailToActivate)
    setCodeSent(false)
    setActCode('')
    setActToken('')
    setPreviewEmailUrl('')
    setDemoCodeHint('')
    setErrorMsg('')
    setInfoMsg(
      msg ||
        (lang === 'en'
          ? 'Your account was previously deactivated. Send a verification code to your registered email to reactivate it.'
          : 'Tu cuenta estuvo registrada y fue dada de baja. Solicita el código a tu correo registrado para reactivarla.')
    )
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    setInfoMsg('')
    setLoading(true)

    const cleanUser = usuario.trim()
    const cleanEmail = correo.trim().toLowerCase()

    try {
      if (mode === 'register') {
        const localUsers = getLocalUsersDb()
        const localExisting = localUsers.find(
          (u) =>
            u.usuario.toLowerCase() === cleanUser.toLowerCase() ||
            u.correo.toLowerCase() === cleanEmail
        )
        if (localExisting) {
          setLoading(false)
          if (localExisting.estado === 'baja') {
            switchToActivationWithEmail(localExisting.correo)
            return
          }
          setErrorMsg(
            lang === 'en'
              ? 'Username or email is already registered.'
              : 'El usuario o correo ya se encuentra registrado.'
          )
          return
        }

        const res = await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            usuario: cleanUser,
            correo: cleanEmail,
            password,
          }),
        })
        const data = await res.json()
        if (!res.ok) {
          setLoading(false)
          if (data.requiresActivation) {
            switchToActivationWithEmail(data.correo || cleanEmail, data.error)
            return
          }
          setErrorMsg(data.error || 'Error')
          return
        }

        // Every newly registered user ALWAYS starts as 'usuario'
        const assignedRole: RolUsuario = 'usuario'

        const regUser = data.registered || {
          id_usuario: `u-${Date.now().toString(36)}`,
          usuario: cleanUser,
          correo: cleanEmail,
          rol: assignedRole,
          estado: 'activo',
        }

        saveLocalUserRecord({
          id_usuario: regUser.id_usuario,
          usuario: regUser.usuario,
          correo: regUser.correo,
          passwordPlain: password,
          rol: assignedRole,
          estado: 'activo',
          fecha_alta: new Date().toISOString(),
          fecha_baja: null,
        })
        saveLocalLoginRecord(regUser.usuario, data.ip || 'Web-Client', 'Registro de cuenta')

        setPassword('')
        setCorreo('')
        setMode('login')
        setLoading(false)
        setInfoMsg(
          lang === 'en'
            ? `Account "${cleanUser}" (Role: User) registered! Enter your password below to sign in.`
            : `¡Usuario "${cleanUser}" (Rol: Usuario) registrado! Ingresa tu contraseña abajo para iniciar sesión.`
        )
        return
      }

      // MODE === LOGIN
      const localMatchPre = getLocalUsersDb().find(
        (u) =>
          u.usuario.toLowerCase() === cleanUser.toLowerCase() ||
          u.correo.toLowerCase() === cleanUser.toLowerCase()
      )
      if (localMatchPre && localMatchPre.estado === 'baja') {
        setLoading(false)
        switchToActivationWithEmail(localMatchPre.correo)
        return
      }

      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ usuario: cleanUser, password }),
      })
      const data = await res.json()

      if (!res.ok && data.requiresActivation) {
        setLoading(false)
        switchToActivationWithEmail(data.correo || cleanUser, data.error)
        return
      }

      if (res.ok && data.user) {
        const finalRole: RolUsuario =
          localMatchPre?.rol === 'admin' || data.user.rol === 'admin' ? 'admin' : 'usuario'

        saveLocalUserRecord({
          id_usuario: data.user.id_usuario,
          usuario: data.user.usuario,
          correo: data.user.correo,
          passwordPlain: password,
          rol: finalRole,
          estado: 'activo',
          fecha_alta: localMatchPre?.fecha_alta || new Date().toISOString(),
          fecha_baja: null,
        })
        saveLocalLoginRecord(data.user.usuario, data.ip || '127.0.0.1', 'Inicio de sesión')
        const saved = saveActiveSession({ ...data.user, rol: finalRole }, data.ip)
        setActiveUser(saved)
        setPassword('')
        if (finalRole === 'admin') {
          await router.push('/admin')
        } else {
          await routeAuthenticatedUser(data.user.usuario, data.user.correo)
        }
        return
      }

      if (localMatchPre && localMatchPre.passwordPlain === password) {
        const fallbackIp = 'Web-Client'
        saveLocalLoginRecord(localMatchPre.usuario, fallbackIp, 'Inicio de sesión')
        const saved = saveActiveSession(
          {
            id_usuario: localMatchPre.id_usuario,
            usuario: localMatchPre.usuario,
            correo: localMatchPre.correo,
            rol: localMatchPre.rol,
            estado: localMatchPre.estado,
          },
          fallbackIp
        )
        setActiveUser(saved)
        setPassword('')
        if (localMatchPre.rol === 'admin') {
          await router.push('/admin')
        } else {
          await routeAuthenticatedUser(localMatchPre.usuario, localMatchPre.correo)
        }
        return
      }

      setErrorMsg(data.error || (lang === 'en' ? 'Invalid credentials.' : 'Credenciales inválidas.'))
      setLoading(false)
    } catch {
      setErrorMsg(
        lang === 'en'
          ? 'Could not connect to authentication server.'
          : 'No se pudo conectar con el servidor.'
      )
      setLoading(false)
    }
  }

  const handleSendActivationCode = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    setInfoMsg('')
    setPreviewEmailUrl('')
    setDemoCodeHint('')
    setLoading(true)

    const cleanMail = actEmail.trim().toLowerCase()
    const localDeactivated = getLocalUsersDb().find(
      (u) => u.correo.toLowerCase() === cleanMail && u.estado === 'baja'
    )

    try {
      const res = await fetch('/api/auth/send-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          correo: cleanMail,
          usuario: localDeactivated?.usuario || '',
          clientVerifiedBaja: Boolean(localDeactivated),
        }),
      })
      const data = await res.json()
      setLoading(false)

      if (!res.ok) {
        setErrorMsg(data.error || 'No se pudo enviar el código.')
        return
      }

      setActToken(data.activationToken)
      setCodeSent(true)
      if (data.previewUrl) setPreviewEmailUrl(data.previewUrl)
      if (data.demoCode) setDemoCodeHint(data.demoCode)

      setInfoMsg(
        lang === 'en'
          ? `A 6-digit activation code was sent to ${cleanMail}. Enter it below to reactivate your account.`
          : `Se envió un código de 6 dígitos al correo registrado ${cleanMail}. Ingrésalo abajo para reactivar tu cuenta.`
      )
    } catch {
      setLoading(false)
      setErrorMsg(
        lang === 'en' ? 'Could not send verification code.' : 'Error al enviar el código de activación.'
      )
    }
  }

  const handleConfirmActivation = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    setInfoMsg('')
    setLoading(true)

    const cleanMail = actEmail.trim().toLowerCase()
    const localDeactivated = getLocalUsersDb().find((u) => u.correo.toLowerCase() === cleanMail)

    try {
      const res = await fetch('/api/auth/activate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          correo: cleanMail,
          usuario: localDeactivated?.usuario || '',
          codigo: actCode.trim(),
          activationToken: actToken,
          newPassword: actNewPassword,
        }),
      })
      const data = await res.json()
      setLoading(false)

      if (!res.ok) {
        setErrorMsg(data.error || 'Código inválido.')
        return
      }

      updateLocalUserStatus(cleanMail, 'activo', actNewPassword.length >= 6 ? actNewPassword : undefined)
      const restored = getLocalUsersDb().find((u) => u.correo.toLowerCase() === cleanMail)
      const restoredName = restored?.usuario || data.usuario || cleanMail
      saveLocalLoginRecord(restoredName, data.ip || 'Web-Client', 'Reactivación con código')

      if (restored?.usuario) setUsuario(restored.usuario)

      setCodeSent(false)
      setActCode('')
      setActNewPassword('')
      setPreviewEmailUrl('')
      setDemoCodeHint('')
      setMode('login')
      setInfoMsg(
        lang === 'en'
          ? 'Account reactivated successfully! You can now sign in with your password.'
          : '¡Cuenta reactivada con éxito! Ya puedes iniciar sesión con tu contraseña.'
      )
    } catch {
      setLoading(false)
      setErrorMsg(lang === 'en' ? 'Error reactivating account.' : 'Error al reactivar la cuenta.')
    }
  }

  const openForgotPasswordMode = () => {
    setMode('forgot')
    setForgotCodeSent(false)
    setForgotCode('')
    setForgotToken('')
    setForgotNewPassword('')
    setForgotConfirmPassword('')
    setPreviewEmailUrl('')
    setDemoCodeHint('')
    setErrorMsg('')
    setInfoMsg('')
    if (usuario.includes('@')) {
      setForgotEmail(usuario.trim())
    }
  }

  const handleSendResetCode = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    setInfoMsg('')
    setPreviewEmailUrl('')
    setDemoCodeHint('')
    setLoading(true)

    const cleanMail = forgotEmail.trim().toLowerCase()
    const localMatch = getLocalUsersDb().find((u) => u.correo.toLowerCase() === cleanMail)
    if (localMatch && localMatch.estado === 'baja') {
      setLoading(false)
      switchToActivationWithEmail(localMatch.correo)
      return
    }

    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          correo: cleanMail,
          usuario: localMatch?.usuario || '',
          clientVerifiedEmail: Boolean(localMatch),
        }),
      })
      const data = await res.json()
      setLoading(false)

      if (!res.ok) {
        if (data.requiresActivation) {
          switchToActivationWithEmail(data.correo || cleanMail, data.error)
          return
        }
        setErrorMsg(data.error || (lang === 'en' ? 'Could not send reset code.' : 'No se pudo enviar el código de recuperación.'))
        return
      }

      setForgotToken(data.resetToken)
      setForgotCodeSent(true)
      if (data.previewUrl) setPreviewEmailUrl(data.previewUrl)
      if (data.demoCode) setDemoCodeHint(data.demoCode)

      setInfoMsg(
        lang === 'en'
          ? `A 6-digit recovery code was sent to ${cleanMail}. Enter it below along with your new password.`
          : `Se envió un código de recuperación de 6 dígitos al correo ${cleanMail}. Ingrésalo abajo junto con tu nueva contraseña.`
      )
    } catch {
      setLoading(false)
      setErrorMsg(
        lang === 'en' ? 'Could not send recovery code.' : 'Error al enviar el código de recuperación.'
      )
    }
  }

  const handleConfirmPasswordReset = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    setInfoMsg('')

    if (forgotNewPassword.length < 6) {
      setErrorMsg(
        lang === 'en'
          ? 'New password must be at least 6 characters.'
          : 'La nueva contraseña debe tener al menos 6 caracteres.'
      )
      return
    }
    if (forgotNewPassword !== forgotConfirmPassword) {
      setErrorMsg(
        lang === 'en' ? 'Passwords do not match.' : 'Las contraseñas no coinciden.'
      )
      return
    }

    setLoading(true)
    const cleanMail = forgotEmail.trim().toLowerCase()
    const localMatch = getLocalUsersDb().find((u) => u.correo.toLowerCase() === cleanMail)

    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          correo: cleanMail,
          usuario: localMatch?.usuario || '',
          codigo: forgotCode.trim(),
          resetToken: forgotToken,
          newPassword: forgotNewPassword,
        }),
      })
      const data = await res.json()
      setLoading(false)

      if (!res.ok) {
        setErrorMsg(data.error || (lang === 'en' ? 'Invalid or expired code.' : 'Código inválido o expirado.'))
        return
      }

      updateLocalUserPassword(cleanMail, forgotNewPassword)
      if (data.usuario) {
        updateLocalUserPassword(data.usuario, forgotNewPassword)
      }
      const resolvedName = localMatch?.usuario || data.usuario || cleanMail
      saveLocalLoginRecord(resolvedName, data.ip || 'Web-Client', 'Recuperación de clave')

      setUsuario(localMatch?.usuario || data.usuario || cleanMail)
      setPassword('')
      setForgotCodeSent(false)
      setForgotCode('')
      setForgotToken('')
      setForgotNewPassword('')
      setForgotConfirmPassword('')
      setPreviewEmailUrl('')
      setDemoCodeHint('')
      setMode('login')
      setInfoMsg(
        lang === 'en'
          ? 'Password updated successfully! You can now sign in with your new password.'
          : '¡Contraseña restablecida con éxito! Ya puedes iniciar sesión con tu nueva clave.'
      )
    } catch {
      setLoading(false)
      setErrorMsg(
        lang === 'en' ? 'Error resetting password.' : 'Error al restablecer la contraseña.'
      )
    }
  }

  const handleLogout = () => {
    clearActiveSession()
    setActiveUser(null)
    setInfoMsg('')
    setErrorMsg('')
    setUsuario('')
    setCorreo('')
    setPassword('')
  }

  return (
    <Layout title={t.seo.authTitle} description={t.seo.authDesc}>
      <div className="container" style={{ paddingTop: '36px', maxWidth: '560px' }}>
        <h1 style={{ margin: '0 0 8px 0', fontSize: '28px' }}>{t.auth.title}</h1>
        <p style={{ margin: '0 0 24px 0', color: '#475569', fontSize: '14px' }}>{t.auth.subtitle}</p>

        {activeUser ? (
          <div
            className="card-box"
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '14px',
              border: '1px solid #bae6fd',
              backgroundColor: '#f0f9ff',
            }}
          >
            <div style={{ fontSize: '16px', color: '#0f172a' }}>
              ✅ {t.auth.loggedAs} <strong>{activeUser.usuario}</strong> ({activeUser.correo}) —{' '}
              <span style={{ fontWeight: 700, color: '#0369a1' }}>
                {activeUser.rol === 'admin' ? 'ADMINISTRADOR' : lang === 'en' ? 'USER' : 'USUARIO'}
              </span>
            </div>

            <div
              style={{
                padding: '10px 14px',
                backgroundColor: '#dcfce7',
                color: '#166534',
                borderRadius: '8px',
                fontSize: '13.5px',
                fontWeight: 500,
              }}
            >
              {lang === 'en'
                ? `Signed in successfully as ${activeUser.usuario}.${activeUser.ip ? ` IP logged (${activeUser.ip}).` : ''}`
                : `Sesión iniciada correctamente como ${activeUser.usuario}.${activeUser.ip ? ` IP registrada (${activeUser.ip}).` : ''}`}
            </div>

            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', paddingTop: '4px' }}>
              <Link href="/tarjetas" className="btn btn-primary">
                🪪 {lang === 'en' ? 'My Cards' : 'Mis Tarjetas'}
              </Link>
              <Link href="/admin" className="btn btn-secondary">
                ⚙️ {t.nav.admin}
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="btn"
                style={{ backgroundColor: '#dc2626', color: '#ffffff' }}
              >
                ⎋ {t.auth.logout}
              </button>
            </div>
          </div>
        ) : (
          <div className="card-box">
            {/* 3 Pestañas: Iniciar Sesión | Registrarse Gratis | Activar Cuenta */}
            <div style={{ display: 'flex', gap: '6px', marginBottom: '20px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => {
                  setMode('login')
                  setErrorMsg('')
                  setPreviewEmailUrl('')
                  setDemoCodeHint('')
                }}
                className={`btn ${mode === 'login' ? 'btn-primary' : 'btn-secondary'}`}
                style={{ flex: 1, padding: '10px 12px', fontSize: '13px' }}
              >
                {t.auth.loginTab}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register')
                  setErrorMsg('')
                  setInfoMsg('')
                  setPreviewEmailUrl('')
                  setDemoCodeHint('')
                }}
                className={`btn ${mode === 'register' ? 'btn-primary' : 'btn-secondary'}`}
                style={{ flex: 1, padding: '10px 12px', fontSize: '13px' }}
              >
                {t.auth.registerTab}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('activate')
                  setErrorMsg('')
                  setPreviewEmailUrl('')
                  setDemoCodeHint('')
                }}
                className={`btn ${mode === 'activate' ? 'btn-primary' : 'btn-secondary'}`}
                style={{ flex: 1, padding: '10px 12px', fontSize: '13px' }}
              >
                🔑 {lang === 'en' ? 'Activate Account' : 'Activar Cuenta'}
              </button>
            </div>

            {infoMsg && (
              <div
                style={{
                  padding: '10px 12px',
                  backgroundColor: '#dcfce7',
                  color: '#166534',
                  borderRadius: '8px',
                  fontSize: '13px',
                  marginBottom: '14px',
                }}
              >
                <div>{infoMsg}</div>
                {previewEmailUrl && (
                  <div style={{ marginTop: '6px' }}>
                    📧{' '}
                    <a
                      href={previewEmailUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ color: '#0369a1', fontWeight: 700 }}
                    >
                      {lang === 'en'
                        ? 'Open generated email message (Inbox Preview)'
                        : 'Abrir correo enviado en bandeja de prueba'}
                    </a>
                  </div>
                )}
                {demoCodeHint && (
                  <div style={{ marginTop: '6px', fontSize: '12.5px', color: '#1e3a8a', fontWeight: 700 }}>
                    🔑 {lang === 'en' ? 'Verification Code sent:' : 'Código enviado al correo:'}{' '}
                    <span style={{ letterSpacing: '2px', backgroundColor: '#ffffff', padding: '2px 8px', borderRadius: '6px' }}>
                      {demoCodeHint}
                    </span>
                  </div>
                )}
              </div>
            )}

            {mode === 'forgot' ? (
              !forgotCodeSent ? (
                <form onSubmit={handleSendResetCode} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <div style={{ fontWeight: 700, fontSize: '16px', color: '#0f172a' }}>
                    🔒 {lang === 'en' ? 'Recover your password' : 'Recuperar contraseña'}
                  </div>
                  <p style={{ margin: 0, fontSize: '13.5px', color: '#475569' }}>
                    {lang === 'en'
                      ? 'Enter the email address associated with your account. We will send a 6-digit verification code so you can set a new password.'
                      : 'Ingresa la cuenta de correo asociada a tu usuario. Te enviaremos un código de verificación de 6 dígitos para crear una nueva contraseña.'}
                  </p>
                  <div>
                    <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '4px' }}>
                      {lang === 'en' ? 'Registered Email Address' : 'Correo electrónico registrado'}
                    </label>
                    <input
                      type="email"
                      className="input-field"
                      required
                      placeholder="correo@ejemplo.com"
                      value={forgotEmail}
                      onChange={(e) => setForgotEmail(e.target.value)}
                    />
                  </div>

                  {errorMsg && (
                    <div style={{ padding: '10px', backgroundColor: '#fee2e2', color: '#991b1b', borderRadius: '8px', fontSize: '13px' }}>
                      {errorMsg}
                    </div>
                  )}

                  <button type="submit" disabled={loading} className="btn btn-primary">
                    📨 {lang === 'en' ? 'Send recovery code to email' : 'Enviar código de recuperación al correo'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login')
                      setErrorMsg('')
                      setInfoMsg('')
                    }}
                    className="btn btn-secondary"
                  >
                    ← {lang === 'en' ? 'Back to Sign In' : 'Volver a Iniciar Sesión'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleConfirmPasswordReset} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <div style={{ fontWeight: 700, fontSize: '16px', color: '#0f172a' }}>
                    🔒 {lang === 'en' ? 'Set your new password' : 'Crear nueva contraseña'}
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '4px' }}>
                      {lang === 'en' ? 'Account Email' : 'Cuenta de correo'}
                    </label>
                    <input type="email" className="input-field" value={forgotEmail} readOnly style={{ backgroundColor: '#f8fafc' }} />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '4px' }}>
                      {lang === 'en' ? '6-Digit Verification Code' : 'Código de verificación (6 dígitos)'}
                    </label>
                    <input
                      className="input-field"
                      required
                      maxLength={6}
                      placeholder="123456"
                      value={forgotCode}
                      onChange={(e) => setForgotCode(e.target.value)}
                      style={{ letterSpacing: '4px', fontWeight: 700, fontSize: '16px' }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '4px' }}>
                      {lang === 'en' ? 'New Password (min. 6 characters)' : 'Nueva contraseña (mín. 6 caracteres)'}
                    </label>
                    <input
                      type="password"
                      className="input-field"
                      required
                      minLength={6}
                      autoComplete="new-password"
                      value={forgotNewPassword}
                      onChange={(e) => setForgotNewPassword(e.target.value)}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '4px' }}>
                      {lang === 'en' ? 'Confirm New Password' : 'Confirmar nueva contraseña'}
                    </label>
                    <input
                      type="password"
                      className="input-field"
                      required
                      minLength={6}
                      autoComplete="new-password"
                      value={forgotConfirmPassword}
                      onChange={(e) => setForgotConfirmPassword(e.target.value)}
                    />
                  </div>

                  {errorMsg && (
                    <div style={{ padding: '10px', backgroundColor: '#fee2e2', color: '#991b1b', borderRadius: '8px', fontSize: '13px' }}>
                      {errorMsg}
                    </div>
                  )}

                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <button type="submit" disabled={loading} className="btn btn-primary" style={{ flex: 2 }}>
                      ✅ {lang === 'en' ? 'Save New Password' : 'Guardar nueva contraseña'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setForgotCodeSent(false)
                        setErrorMsg('')
                      }}
                      className="btn btn-secondary"
                      style={{ flex: 1 }}
                    >
                      {lang === 'en' ? 'Resend' : 'Reenviar'}
                    </button>
                  </div>
                </form>
              )
            ) : mode === 'activate' ? (
              !codeSent ? (
                <form onSubmit={handleSendActivationCode} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <p style={{ margin: 0, fontSize: '13.5px', color: '#475569' }}>
                    {lang === 'en'
                      ? 'If you previously deactivated your account, enter the email address you had registered. We will send you a 6-digit verification code to reactivate it.'
                      : 'Si te diste de baja anteriormente, ingresa el correo electrónico que tenías registrado. Enviaremos un código de 6 dígitos para reactivar tu cuenta.'}
                  </p>
                  <div>
                    <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '4px' }}>
                      {lang === 'en' ? 'Registered Email Address' : 'Correo electrónico registrado'}
                    </label>
                    <input
                      type="email"
                      className="input-field"
                      required
                      placeholder="correo@ejemplo.com"
                      value={actEmail}
                      onChange={(e) => setActEmail(e.target.value)}
                    />
                  </div>

                  {errorMsg && (
                    <div style={{ padding: '10px', backgroundColor: '#fee2e2', color: '#991b1b', borderRadius: '8px', fontSize: '13px' }}>
                      {errorMsg}
                    </div>
                  )}

                  <button type="submit" disabled={loading} className="btn btn-primary">
                    📨 {lang === 'en' ? 'Send Verification Code' : 'Enviar código de activación al correo'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleConfirmActivation} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '4px' }}>
                      {lang === 'en' ? 'Registered Email' : 'Correo registrado'}
                    </label>
                    <input type="email" className="input-field" value={actEmail} readOnly style={{ backgroundColor: '#f8fafc' }} />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '4px' }}>
                      {lang === 'en' ? '6-Digit Activation Code' : 'Código de activación (6 dígitos)'}
                    </label>
                    <input
                      className="input-field"
                      required
                      maxLength={6}
                      placeholder="123456"
                      value={actCode}
                      onChange={(e) => setActCode(e.target.value)}
                      style={{ letterSpacing: '4px', fontWeight: 700, fontSize: '16px' }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '4px' }}>
                      {lang === 'en'
                        ? 'New Password (optional — leave blank to keep previous)'
                        : 'Nueva contraseña (opcional — deja vacío para mantener la anterior)'}
                    </label>
                    <input
                      type="password"
                      className="input-field"
                      minLength={6}
                      autoComplete="new-password"
                      value={actNewPassword}
                      onChange={(e) => setActNewPassword(e.target.value)}
                    />
                  </div>

                  {errorMsg && (
                    <div style={{ padding: '10px', backgroundColor: '#fee2e2', color: '#991b1b', borderRadius: '8px', fontSize: '13px' }}>
                      {errorMsg}
                    </div>
                  )}

                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <button type="submit" disabled={loading} className="btn btn-primary" style={{ flex: 2 }}>
                      ✅ {lang === 'en' ? 'Verify Code & Reactivate Account' : 'Verificar código y reactivar cuenta'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setCodeSent(false)}
                      className="btn btn-secondary"
                      style={{ flex: 1 }}
                    >
                      {lang === 'en' ? 'Resend' : 'Reenviar'}
                    </button>
                  </div>
                </form>
              )
            ) : (
              /* ── FORMULARIO DE LOGIN / REGISTRO CON SELECTOR EXPLÍCITO DE ROL ── */
              <form onSubmit={handleSubmit} autoComplete="off" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '4px' }}>
                    {t.auth.username}
                  </label>
                  <input
                    className="input-field"
                    required
                    autoComplete="off"
                    value={usuario}
                    onChange={(e) => setUsuario(e.target.value)}
                  />
                </div>

                {mode === 'register' && (
                  <div>
                    <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '4px' }}>
                      {t.auth.email}
                    </label>
                    <input
                      type="email"
                      className="input-field"
                      required
                      autoComplete="off"
                      value={correo}
                      onChange={(e) => setCorreo(e.target.value)}
                    />
                  </div>
                )}

                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '4px' }}>
                    {t.auth.password}
                  </label>
                  <input
                    type="password"
                    className="input-field"
                    required
                    minLength={mode === 'register' ? 6 : 1}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>

                {errorMsg && (
                  <div style={{ padding: '10px', backgroundColor: '#fee2e2', color: '#991b1b', borderRadius: '8px', fontSize: '13px' }}>
                    {errorMsg}
                  </div>
                )}

                <button type="submit" disabled={loading} className="btn btn-primary">
                  {mode === 'login' ? t.auth.loginBtn : t.auth.registerBtn}
                </button>

                {mode === 'login' && (
                  <div style={{ textAlign: 'center', paddingTop: '4px' }}>
                    <button
                      type="button"
                      onClick={openForgotPasswordMode}
                      style={{
                        background: 'none',
                        border: 'none',
                        padding: '4px 6px',
                        color: '#0284c7',
                        fontSize: '13px',
                        fontWeight: 600,
                        cursor: 'pointer',
                        textDecoration: 'underline',
                      }}
                    >
                      🔒 {t.auth.forgotLink}
                    </button>
                  </div>
                )}
              </form>
            )}
          </div>
        )}
      </div>
    </Layout>
  )
}
