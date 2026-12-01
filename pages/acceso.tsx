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
  saveActiveSession,
  saveLocalLoginRecord,
  saveLocalUserRecord,
} from '../lib/session'

export default function AccesoPage() {
  const { lang, t } = useLanguage()
  const router = useRouter()
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [usuario, setUsuario] = useState('')
  const [correo, setCorreo] = useState('')
  const [password, setPassword] = useState('')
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    setInfoMsg('')
    setLoading(true)

    const cleanUser = usuario.trim()
    const cleanEmail = correo.trim().toLowerCase()

    try {
      if (mode === 'register') {
        const localExisting = getLocalUsersDb().find(
          (u) =>
            u.usuario.toLowerCase() === cleanUser.toLowerCase() ||
            u.correo.toLowerCase() === cleanEmail
        )
        if (localExisting) {
          setErrorMsg(
            lang === 'en'
              ? 'Username or email is already registered.'
              : 'El usuario o correo ya se encuentra registrado.'
          )
          setLoading(false)
          return
        }

        const res = await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ usuario: cleanUser, correo: cleanEmail, password }),
        })
        const data = await res.json()
        if (!res.ok) {
          setErrorMsg(data.error || 'Error')
          setLoading(false)
          return
        }

        const regUser = data.registered || {
          id_usuario: `u-${Date.now().toString(36)}`,
          usuario: cleanUser,
          correo: cleanEmail,
          estado: 'activo',
        }

        // Persist user permanently so Vercel serverless cold-starts never lose it
        saveLocalUserRecord({
          id_usuario: regUser.id_usuario,
          usuario: regUser.usuario,
          correo: regUser.correo,
          passwordPlain: password,
          estado: 'activo',
          fecha_alta: new Date().toISOString(),
          fecha_baja: null,
        })

        setPassword('')
        setCorreo('')
        setMode('login')
        setLoading(false)
        setInfoMsg(
          lang === 'en'
            ? `Account "${cleanUser}" registered! Now enter your password below to sign in.`
            : `¡Usuario "${cleanUser}" registrado! Ingresa tu contraseña abajo para iniciar sesión.`
        )
        return
      }

      // MODE === LOGIN
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ usuario: cleanUser, password }),
      })
      const data = await res.json()

      if (res.ok && data.user) {
        saveLocalUserRecord({
          id_usuario: data.user.id_usuario,
          usuario: data.user.usuario,
          correo: data.user.correo,
          passwordPlain: password,
          estado: 'activo',
          fecha_alta: new Date().toISOString(),
          fecha_baja: null,
        })
        saveLocalLoginRecord(data.user.usuario, data.ip || '127.0.0.1')
        const saved = saveActiveSession(data.user, data.ip)
        setActiveUser(saved)
        setPassword('')
        await routeAuthenticatedUser(data.user.usuario, data.user.correo)
        return
      }

      // Serverless cold-start fallback: check persistent local users DB
      const localMatch = getLocalUsersDb().find(
        (u) =>
          u.usuario.toLowerCase() === cleanUser.toLowerCase() ||
          u.correo.toLowerCase() === cleanUser.toLowerCase()
      )

      if (localMatch) {
        if (localMatch.estado === 'baja') {
          setErrorMsg(
            lang === 'en'
              ? 'This account is logically deactivated. Contact the administrator.'
              : 'Esta cuenta se encuentra dada de baja lógica. Contacta al administrador.'
          )
          setLoading(false)
          return
        }
        if (localMatch.passwordPlain && localMatch.passwordPlain === password) {
          const fallbackIp = 'Web-Client'
          saveLocalLoginRecord(localMatch.usuario, fallbackIp)
          const saved = saveActiveSession(
            {
              id_usuario: localMatch.id_usuario,
              usuario: localMatch.usuario,
              correo: localMatch.correo,
              estado: localMatch.estado,
            },
            fallbackIp
          )
          setActiveUser(saved)
          setPassword('')
          await routeAuthenticatedUser(localMatch.usuario, localMatch.correo)
          return
        }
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
      <div className="container" style={{ paddingTop: '36px', maxWidth: '540px' }}>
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
              ✅ {t.auth.loggedAs} <strong>{activeUser.usuario}</strong> ({activeUser.correo})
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
              <Link href="/crear-tarjeta" className="btn btn-secondary">
                ✨ {t.nav.create}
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
            <div style={{ display: 'flex', gap: '8px', marginBottom: '20px' }}>
              <button
                type="button"
                onClick={() => {
                  setMode('login')
                  setErrorMsg('')
                }}
                className={`btn ${mode === 'login' ? 'btn-primary' : 'btn-secondary'}`}
                style={{ flex: 1 }}
              >
                {t.auth.loginTab}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register')
                  setErrorMsg('')
                  setInfoMsg('')
                }}
                className={`btn ${mode === 'register' ? 'btn-primary' : 'btn-secondary'}`}
                style={{ flex: 1 }}
              >
                {t.auth.registerTab}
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
                {infoMsg}
              </div>
            )}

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
                  minLength={6}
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
            </form>
          </div>
        )}
      </div>
    </Layout>
  )
}
