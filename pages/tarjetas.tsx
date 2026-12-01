// pages/tarjetas.tsx
import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import Layout from '../components/Layout'
import TarjetaPerfil from '../components/TarjetaPerfil'
import { useLanguage } from '../lib/i18n'
import { PerfilData } from '../lib/types'

interface SessionUser {
  id_usuario: number | string
  usuario: string
  correo: string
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
      let parsedUser: SessionUser | null = null
      try {
        const saved = localStorage.getItem('conectaqr_user')
        if (saved) parsedUser = JSON.parse(saved)
      } catch {
        // ignore
      }
      setSessionUser(parsedUser)
      setAuthChecked(true)

      if (!parsedUser) {
        setCards([])
        setLoading(false)
        return
      }

      setLoading(true)
      const params = new URLSearchParams({
        usuario: parsedUser.usuario || '',
        correo: parsedUser.correo || '',
      })

      fetch(`/api/tarjetas?${params.toString()}`)
        .then((r) => r.json())
        .then((d) => {
          setCards(Array.isArray(d.cards) ? d.cards : [])
          setLoading(false)
        })
        .catch(() => setLoading(false))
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
      ? `Showing private cards created by ${sessionUser.usuario} (${sessionUser.correo}).`
      : `Mostrando únicamente las tarjetas creadas por ${sessionUser.usuario} (${sessionUser.correo}).`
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
              {t.directory.createNew}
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
            <input
              className="input-field"
              style={{ maxWidth: '420px', marginBottom: '28px' }}
              placeholder={t.directory.searchPlaceholder}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />

            {loading ? (
              <p>{t.card.loading}</p>
            ) : filtered.length === 0 ? (
              <div className="card-box" style={{ textAlign: 'center', padding: '28px' }}>
                <p style={{ margin: '0 0 14px 0', color: '#475569' }}>
                  {lang === 'en'
                    ? 'You have not created any cards under this user account yet.'
                    : 'Aún no has creado tarjetas con este usuario.'}
                </p>
                <Link href="/crear-tarjeta" className="btn btn-primary">
                  {t.directory.createNew}
                </Link>
              </div>
            ) : (
              <div className="grid-2" style={{ gap: '28px' }}>
                {filtered.map((card, i) => (
                  <div key={card._id || card.slug || i} className="card-box">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                      <span style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>
                        👤 {card.propietario || sessionUser?.usuario}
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
              </div>
            )}
          </>
        )}
      </div>
    </Layout>
  )
}
