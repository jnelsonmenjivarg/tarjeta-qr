// pages/tarjetas.tsx
import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import Layout from '../components/Layout'
import TarjetaPerfil from '../components/TarjetaPerfil'
import { useLanguage } from '../lib/i18n'
import {
  getActiveSession,
  getLocalUserCards,
  mergeUserCards,
} from '../lib/session'
import { PerfilData } from '../lib/types'

interface SessionUser {
  id_usuario: number | string
  usuario: string
  correo: string
  ip?: string
}

export default function TarjetasDirectoryPage() {
  const { lang, t } = useLanguage()
  const [sessionUser, setSessionUser] = useState<SessionUser | null>(null)
  const [authChecked, setAuthChecked] = useState(false)
  const [cards, setCards] = useState<PerfilData[]>([])
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')

  useEffect(() => {
    const loadForCurrentUser = () => {
      const parsedUser = getActiveSession()
      setSessionUser(parsedUser)
      setAuthChecked(true)

      if (!parsedUser) {
        setCards([])
        setLoading(false)
        return
      }

      const localBackup = getLocalUserCards(parsedUser.usuario)
      setCards(localBackup)
      setLoading(true)

      const params = new URLSearchParams({
        usuario: parsedUser.usuario || '',
        correo: parsedUser.correo || '',
      })

      fetch(`/api/tarjetas?${params.toString()}`)
        .then((r) => r.json())
        .then((d) => {
          const apiCards = Array.isArray(d.cards) ? d.cards : []
          setCards(mergeUserCards(apiCards, localBackup))
          setLoading(false)
        })
        .catch(() => {
          setCards(localBackup)
          setLoading(false)
        })
    }

    loadForCurrentUser()
    window.addEventListener('conectaqr-auth-change', loadForCurrentUser)
    return () => window.removeEventListener('conectaqr-auth-change', loadForCurrentUser)
  }, [])

  const filtered = cards.filter((c) => {
    const q = query.trim().toLowerCase()
    if (!q) return true
    return (
      c.nombre?.toLowerCase().includes(q) ||
      c.profesion?.toLowerCase().includes(q) ||
      c.profesionEn?.toLowerCase().includes(q) ||
      c.empresa?.toLowerCase().includes(q)
    )
  })

  const pageTitle = lang === 'en' ? 'My Digital Business Cards' : 'Mis Tarjetas Digitales'
  const pageSubtitle = sessionUser
    ? lang === 'en'
      ? `User: ${sessionUser.usuario} (${sessionUser.correo}) • Total cards: ${cards.length}`
      : `Usuario: ${sessionUser.usuario} (${sessionUser.correo}) • Total de tarjetas: ${cards.length}`
    : lang === 'en'
    ? 'Sign in to view and manage your own digital QR business cards.'
    : 'Inicia sesión para visualizar y gestionar únicamente tus propias tarjetas digitales QR.'

  return (
    <Layout title={`${pageTitle} | ConectaQR`} description={pageSubtitle}>
      <div className="container" style={{ paddingTop: '36px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px', marginBottom: '24px' }}>
          <div>
            <h1 style={{ margin: '0 0 6px 0', fontSize: '30px' }}>{pageTitle}</h1>
            <p style={{ margin: 0, color: '#475569' }}>{pageSubtitle}</p>
          </div>
          {sessionUser && (
            <Link href="/crear-tarjeta" className="btn btn-primary">
              ➕ {lang === 'en' ? 'Create Another Card' : 'Crear otra tarjeta'}
            </Link>
          )}
        </div>

        {authChecked && !sessionUser ? (
          <div className="card-box" style={{ textAlign: 'center', padding: '36px 24px', maxWidth: '560px', margin: '0 auto' }}>
            <h2 style={{ marginTop: 0, fontSize: '22px', color: '#0f172a' }}>
              {lang === 'en' ? 'Private Cards Area' : 'Área Privada de Tarjetas por Usuario'}
            </h2>
            <p style={{ color: '#475569', fontSize: '15px', marginBottom: '20px' }}>
              {lang === 'en'
                ? 'For privacy, each user can only view the digital business cards created under their own account. Please sign in or create a free account to access yours.'
                : 'Por privacidad, cada usuario únicamente puede ver las tarjetas creadas con su propia cuenta. Inicia sesión o regístrate gratis para acceder a tus tarjetas.'}
            </p>
            <Link href="/acceso" className="btn btn-primary">
              🔐 {t.nav.auth}
            </Link>
          </div>
        ) : (
          <>
            {/* Datos de la sesión activa e IP registrada */}
            {sessionUser && (
              <div
                className="card-box"
                style={{
                  marginBottom: '24px',
                  border: '1px solid #bae6fd',
                  backgroundColor: '#f0f9ff',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                }}
              >
                <div style={{ fontSize: '15px', color: '#0f172a' }}>
                  ✅ {t.auth.loggedAs} <strong>{sessionUser.usuario}</strong> ({sessionUser.correo})
                </div>
                <div
                  style={{
                    padding: '9px 12px',
                    backgroundColor: '#dcfce7',
                    color: '#166534',
                    borderRadius: '8px',
                    fontSize: '13px',
                    fontWeight: 600,
                  }}
                >
                  {lang === 'en'
                    ? `Signed in successfully as ${sessionUser.usuario}.${sessionUser.ip ? ` IP logged (${sessionUser.ip}).` : ''}`
                    : `Sesión iniciada correctamente como ${sessionUser.usuario}.${sessionUser.ip ? ` IP registrada (${sessionUser.ip}).` : ''}`}
                </div>
              </div>
            )}

            {cards.length > 0 && (
              <input
                className="input-field"
                style={{ maxWidth: '420px', marginBottom: '28px' }}
                placeholder={t.directory.searchPlaceholder}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            )}

            {loading && cards.length === 0 ? (
              <p>{t.card.loading}</p>
            ) : (
              <div className="grid-2" style={{ gap: '28px', alignItems: 'stretch' }}>
                {filtered.map((card, i) => (
                  <div key={card._id || card.slug || i} className="card-box">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                      <span style={{ fontSize: '12px', color: '#0369a1', fontWeight: 700 }}>
                        🪪 #{i + 1} • {card.propietario || sessionUser?.usuario}
                      </span>
                      <span
                        style={{
                          fontSize: '11px',
                          fontWeight: 700,
                          padding: '3px 10px',
                          borderRadius: '999px',
                          backgroundColor: card.origen === 'sanity' ? '#ede9fe' : '#e0f2fe',
                          color: card.origen === 'sanity' ? '#6d28d9' : '#0369a1',
                        }}
                      >
                        {card.origen === 'sanity' ? t.card.sourceSanity : t.card.sourceMysql}
                      </span>
                    </div>
                    <TarjetaPerfil perfil={card} showOpenLink />
                  </div>
                ))}

                <Link
                  href="/crear-tarjeta"
                  className="card-box"
                  style={{
                    textDecoration: 'none',
                    border: '2px dashed #93c5fd',
                    backgroundColor: '#f8fafc',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    minHeight: '320px',
                    textAlign: 'center',
                    gap: '12px',
                  }}
                >
                  <div
                    style={{
                      width: '60px',
                      height: '60px',
                      borderRadius: '50%',
                      backgroundColor: '#dbeafe',
                      color: '#0284c7',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '28px',
                      fontWeight: 800,
                    }}
                  >
                    +
                  </div>
                  <div style={{ fontSize: '18px', fontWeight: 700, color: '#0f172a' }}>
                    {lang === 'en' ? 'Create New Digital Card' : 'Crear Nueva Tarjeta Digital'}
                  </div>
                  <div style={{ fontSize: '13px', color: '#475569', maxWidth: '280px' }}>
                    {lang === 'en'
                      ? 'You can create multiple bilingual QR cards under your account (e.g., personal, business, or consulting).'
                      : 'Puedes crear todas las tarjetas bilingües QR que necesites en tu cuenta (personal, empresa o consultoría).'}
                  </div>
                </Link>
              </div>
            )}
          </>
        )}
      </div>
    </Layout>
  )
}
