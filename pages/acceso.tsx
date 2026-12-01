// pages/acceso.tsx
import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import Layout from '../components/Layout'
import { useLanguage } from '../lib/i18n'
import {
  ActiveSessionUser,
  clearActiveSession,
  getActiveSession,
  saveActiveSession,
} from '../lib/session'

export default function AccesoPage() {
  const { lang, t } = useLanguage()
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [usuario, setUsuario] = useState('')
  const [correo, setCorreo] = useState('')
  const [password, setPassword] = useState('')
  const [user, setUser] = useState<ActiveSessionUser | null>(null)
  const [infoMsg, setInfoMsg] = useState('')
  const [errorMsg, setErrorMsg] = useState('')
  const [loading, setLoading] = useState(false)

  const syncFromStorage = () => {
    setUser(getActiveSession())
  }

  useEffect(() => {
    syncFromStorage()
    window.addEventListener('conectaqr-auth-change', syncFromStorage)
    return () => window.removeEventListener('conectaqr-auth-change', syncFromStorage)
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    setInfoMsg('')
    setLoading(true)

    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register'
      const payload = mode === 'login' ? { usuario, password } : { usuario, correo, password }
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok) {
        setErrorMsg(data.error || 'Error')
      } else if (mode === 'register') {
        // Registration ONLY creates the user; it does NOT auto-authenticate
        setPassword('')
        setCorreo('')
        setMode('login')
        setInfoMsg(
          lang === 'en'
            ? `Account "${usuario}" registered successfully! Now enter your password below to sign in.`
            : `¡Usuario "${usuario}" registrado correctamente! Ahora ingresa tu contraseña abajo para iniciar sesión.`
        )
      } else {
        const saved = saveActiveSession(data.user)
        setUser(saved)
        setPassword('')
        setInfoMsg(
          lang === 'en'
            ? `Signed in successfully as ${data.user.usuario}. IP logged (${data.ip}).`
            : `Sesión iniciada correctamente como ${data.user.usuario}. IP registrada (${data.ip}).`
        )
      }
    } catch {
      setErrorMsg(
        lang === 'en'
          ? 'Could not connect to authentication server.'
          : 'No se pudo conectar con el servidor.'
      )
    } finally {
      setLoading(false)
    }
  }

  const handleLogout = () => {
    clearActiveSession()
    setUser(null)
    setInfoMsg('')
    setErrorMsg('')
    setUsuario('')
    setCorreo('')
    setPassword('')
  }

  return (
    <Layout title={t.seo.authTitle} description={t.seo.authDesc}>
      <div className="container" style={{ paddingTop: '36px', maxWidth: '520px' }}>
        <h1 style={{ margin: '0 0 8px 0', fontSize: '28px' }}>{t.auth.title}</h1>
        <p style={{ margin: '0 0 24px 0', color: '#475569', fontSize: '14px' }}>{t.auth.subtitle}</p>

        {user && (
          <div
            className="card-box"
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
              marginBottom: '20px',
              border: '1px solid #bae6fd',
              backgroundColor: '#f0f9ff',
            }}
          >
            <div style={{ fontSize: '15px', color: '#0f172a' }}>
              ✅ {t.auth.loggedAs} <strong>{user.usuario}</strong> ({user.correo})
            </div>
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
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
        )}

        <div className="card-box">
          {user && (
            <div style={{ fontSize: '13px', fontWeight: 700, color: '#475569', marginBottom: '12px' }}>
              {lang === 'en'
                ? 'Switch to another account or register a new user:'
                : 'Cambiar a otra cuenta o registrar un nuevo usuario:'}
            </div>
          )}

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
      </div>
    </Layout>
  )
}
