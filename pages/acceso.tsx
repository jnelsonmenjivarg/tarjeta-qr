// pages/acceso.tsx
import React, { useEffect, useState } from 'react'
import { useRouter } from 'next/router'
import Layout from '../components/Layout'
import { useLanguage } from '../lib/i18n'
import {
  getActiveSession,
  getLocalUserCards,
  mergeUserCards,
  saveActiveSession,
} from '../lib/session'

export default function AccesoPage() {
  const { lang, t } = useLanguage()
  const router = useRouter()
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [usuario, setUsuario] = useState('')
  const [correo, setCorreo] = useState('')
  const [password, setPassword] = useState('')
  const [redirecting, setRedirecting] = useState(false)
  const [infoMsg, setInfoMsg] = useState('')
  const [errorMsg, setErrorMsg] = useState('')
  const [loading, setLoading] = useState(false)

  const routeAuthenticatedUser = async (u: string, c: string) => {
    setRedirecting(true)
    try {
      const params = new URLSearchParams({ usuario: u || '', correo: c || '' })
      const res = await fetch(`/api/tarjetas?${params.toString()}`)
      const data = await res.json()
      const apiCards = Array.isArray(data.cards) ? data.cards : []
      const localCards = getLocalUserCards(u)
      const allMyCards = mergeUserCards(apiCards, localCards)

      if (allMyCards.length > 0) {
        await router.replace('/tarjetas')
      } else {
        await router.replace('/crear-tarjeta')
      }
    } catch {
      const localCards = getLocalUserCards(u)
      await router.replace(localCards.length > 0 ? '/tarjetas' : '/crear-tarjeta')
    }
  }

  useEffect(() => {
    const active = getActiveSession()
    if (active) {
      routeAuthenticatedUser(active.usuario, active.correo)
    }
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
        setLoading(false)
      } else if (mode === 'register') {
        setPassword('')
        setCorreo('')
        setMode('login')
        setLoading(false)
        setInfoMsg(
          lang === 'en'
            ? `Account "${usuario}" registered! Now enter your password below to sign in.`
            : `¡Usuario "${usuario}" registrado! Ingresa tu contraseña abajo para iniciar sesión.`
        )
      } else {
        saveActiveSession(data.user)
        await routeAuthenticatedUser(data.user.usuario, data.user.correo)
      }
    } catch {
      setErrorMsg(
        lang === 'en'
          ? 'Could not connect to authentication server.'
          : 'No se pudo conectar con el servidor.'
      )
      setLoading(false)
    }
  }

  return (
    <Layout title={t.seo.authTitle} description={t.seo.authDesc}>
      <div className="container" style={{ paddingTop: '36px', maxWidth: '520px' }}>
        {redirecting ? (
          <div className="card-box" style={{ textAlign: 'center', padding: '36px 24px' }}>
            <h2 style={{ marginTop: 0, fontSize: '20px', color: '#0284c7' }}>
              {lang === 'en' ? 'Redirecting to your cards...' : 'Redirigiendo a tus tarjetas...'}
            </h2>
          </div>
        ) : (
          <>
            <h1 style={{ margin: '0 0 8px 0', fontSize: '28px' }}>{t.auth.title}</h1>
            <p style={{ margin: '0 0 24px 0', color: '#475569', fontSize: '14px' }}>{t.auth.subtitle}</p>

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
          </>
        )}
      </div>
    </Layout>
  )
}
