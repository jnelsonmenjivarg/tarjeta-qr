// pages/tarjetas.tsx
import React, { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/router'
import Layout from '../components/Layout'
import TarjetaPerfil from '../components/TarjetaPerfil'
import { useLanguage } from '../lib/i18n'
import {
  clearActiveSession,
  getActiveSession,
  getLocalUserCards,
  mergeUserCards,
  RolUsuario,
  updateLocalUserStatus,
} from '../lib/session'
import { Lang, PerfilData } from '../lib/types'

interface SessionUser {
  id_usuario: number | string
  usuario: string
  correo: string
  rol?: RolUsuario
  ip?: string
}

export default function TarjetasDirectoryPage() {
  const { lang, t } = useLanguage()
  const router = useRouter()
  const [sessionUser, setSessionUser] = useState<SessionUser | null>(null)
  const [authChecked, setAuthChecked] = useState(false)
  const [cards, setCards] = useState<PerfilData[]>([])
  const [selectedIndex, setSelectedIndex] = useState<number>(0)
  const [leftLang, setLeftLang] = useState<Lang>('es')
  const [loading, setLoading] = useState(true)
  const detailRef = useRef<HTMLDivElement>(null)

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
      setSelectedIndex(0)
      setLoading(true)

      const params = new URLSearchParams({
        usuario: parsedUser.usuario || '',
        correo: parsedUser.correo || '',
      })

      fetch(`/api/tarjetas?${params.toString()}`)
        .then((r) => r.json())
        .then((d) => {
          const apiCards = Array.isArray(d.cards) ? d.cards : []
          const merged = mergeUserCards(apiCards, localBackup)
          setCards(merged)
          setSelectedIndex(0)
          setLoading(false)
        })
        .catch(() => {
          setCards(localBackup)
          setSelectedIndex(0)
          setLoading(false)
        })
    }

    loadForCurrentUser()
    window.addEventListener('conectaqr-auth-change', loadForCurrentUser)
    return () => window.removeEventListener('conectaqr-auth-change', loadForCurrentUser)
  }, [])

  const handleSelectRow = (idx: number) => {
    setSelectedIndex(idx)
    if (detailRef.current) {
      detailRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    }
  }

  const toggleLanguageOrder = () => {
    setLeftLang((prev) => (prev === 'en' ? 'es' : 'en'))
  }

  const handleSelfDeactivate = async () => {
    if (!sessionUser) return
    const confirmMsg =
      lang === 'en'
        ? 'Are you sure you want to deactivate your account? To return later, you will need the Activation Form with a code sent to your email.'
        : '¿Seguro que deseas darte de baja? Si deseas volver después, deberás usar el Formulario de Activación enviando un código a tu correo registrado.'
    if (!window.confirm(confirmMsg)) return

    updateLocalUserStatus(sessionUser.correo, 'baja')
    updateLocalUserStatus(sessionUser.usuario, 'baja')
    try {
      await fetch('/api/admin/usuarios', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id_usuario: sessionUser.id_usuario,
          targetUsuario: sessionUser.usuario,
          actorUsuario: sessionUser.usuario,
          actorRol: sessionUser.rol || 'usuario',
          forceEstado: 'baja',
        }),
      })
    } catch {
      // ignore
    }
    clearActiveSession()
    await router.push('/acceso')
  }

  const selectedCard = cards[selectedIndex] || cards[0] || null

  const pageTitle = lang === 'en' ? 'My Digital Business Cards' : 'Mis Tarjetas Digitales'
  const pageSubtitle = sessionUser
    ? lang === 'en'
      ? `User: ${sessionUser.usuario} (${sessionUser.correo}) • Total cards: ${cards.length}`
      : `Usuario: ${sessionUser.usuario} (${sessionUser.correo}) • Total de tarjetas: ${cards.length}`
    : lang === 'en'
    ? 'Sign in to view and manage your own digital QR business cards.'
    : 'Inicia sesión para visualizar y gestionar únicamente tus propias tarjetas digitales QR.'

  const templateLabel = (tpl?: string) => {
    if (tpl === 'corporativa') return t.create.templates.corporativa
    if (tpl === 'oscura') return t.create.templates.oscura
    return t.create.templates.moderna
  }

  return (
    <Layout title={`${pageTitle} | ConectaQR`} description={pageSubtitle}>
      <div className="container" style={{ paddingTop: '36px' }}>
        {/* Barra compacta superior SOBRE las tarjetas: Título + Botón orden ES/EN + Botón Crear Nueva Tarjeta */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '14px', marginBottom: '22px' }}>
          <div>
            <h1 style={{ margin: '0 0 4px 0', fontSize: '28px' }}>{pageTitle}</h1>
            <p style={{ margin: 0, color: '#475569', fontSize: '14px' }}>{pageSubtitle}</p>
          </div>

          {sessionUser && (
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
              <button
                type="button"
                onClick={toggleLanguageOrder}
                className="btn btn-secondary"
                title={lang === 'en' ? 'Swap card language order' : 'Invertir orden de idiomas en las tarjetas'}
              >
                ⇄ {leftLang === 'en' ? '🇺🇸 Inglés / 🇸🇻 Español' : '🇸🇻 Español / 🇺🇸 Inglés'}
              </button>
              <Link href="/crear-tarjeta" className="btn btn-primary">
                ➕ {lang === 'en' ? 'Create New Digital Card' : 'Crear Nueva Tarjeta Digital'}
              </Link>
            </div>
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
            {loading && cards.length === 0 ? (
              <p>{t.card.loading}</p>
            ) : cards.length === 0 ? (
              <div className="card-box" style={{ textAlign: 'center', padding: '32px' }}>
                <p style={{ margin: '0 0 16px 0', color: '#475569', fontSize: '15px' }}>
                  {lang === 'en'
                    ? 'You have not created any cards under this user account yet.'
                    : 'Aún no tienes tarjetas creadas con este usuario.'}
                </p>
                <Link href="/crear-tarjeta" className="btn btn-primary">
                  ➕ {lang === 'en' ? 'Create New Digital Card' : 'Crear Nueva Tarjeta Digital'}
                </Link>
              </div>
            ) : (
              <>
                {/* ── 1. MAESTRO: Tabla / Lista compacta de tarjetas del usuario ── */}
                <div className="card-box" style={{ marginBottom: '24px', overflowX: 'auto' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
                    <h2 style={{ margin: 0, fontSize: '17px', color: '#0f172a' }}>
                      📋 {lang === 'en' ? 'Your Cards List (Click a row to load its design below)' : 'Listado de tus Tarjetas (Haz clic en cada línea para ver su diseño abajo)'}
                    </h2>
                    <span style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>
                      {lang === 'en' ? `${cards.length} card(s)` : `${cards.length} tarjeta(s)`}
                    </span>
                  </div>

                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13.5px' }}>
                    <thead>
                      <tr style={{ textAlign: 'left', borderBottom: '2px solid #cbd5e1', backgroundColor: '#f8fafc' }}>
                        <th style={{ padding: '10px 12px' }}>#</th>
                        <th style={{ padding: '10px 12px' }}>{lang === 'en' ? 'Name' : 'Nombre'}</th>
                        <th style={{ padding: '10px 12px' }}>{lang === 'en' ? 'Profession (ES / EN)' : 'Profesión (ES / EN)'}</th>
                        <th style={{ padding: '10px 12px' }}>{lang === 'en' ? 'Company' : 'Empresa'}</th>
                        <th style={{ padding: '10px 12px' }}>{lang === 'en' ? 'Template' : 'Plantilla'}</th>
                        <th style={{ padding: '10px 12px' }}>{lang === 'en' ? 'Origin' : 'Origen'}</th>
                        <th style={{ padding: '10px 12px', textAlign: 'right' }}>{lang === 'en' ? 'Action' : 'Acción'}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {cards.map((card, idx) => {
                        const isSelected = idx === selectedIndex
                        return (
                          <tr
                            key={card._id || card.slug || idx}
                            onClick={() => handleSelectRow(idx)}
                            style={{
                              cursor: 'pointer',
                              borderBottom: '1px solid #e2e8f0',
                              backgroundColor: isSelected ? '#e0f2fe' : '#ffffff',
                              transition: 'background-color 0.15s',
                            }}
                          >
                            <td style={{ padding: '10px 12px', fontWeight: 700, color: '#0369a1' }}>
                              #{idx + 1}
                            </td>
                            <td style={{ padding: '10px 12px', fontWeight: 700, color: '#0f172a' }}>
                              <div>{card.nombre}</div>
                              {card.nombreEn && card.nombreEn.trim() !== card.nombre.trim() && (
                                <div style={{ fontSize: '11.5px', fontWeight: 500, color: '#64748b' }}>🇺🇸 {card.nombreEn}</div>
                              )}
                            </td>
                            <td style={{ padding: '10px 12px', color: '#334155' }}>
                              <div>{card.profesion}</div>
                              {card.profesionEn && (
                                <div style={{ fontSize: '11.5px', color: '#64748b' }}>🇺🇸 {card.profesionEn}</div>
                              )}
                            </td>
                            <td style={{ padding: '10px 12px', color: '#475569' }}>
                              {card.empresa || '—'}
                            </td>
                            <td style={{ padding: '10px 12px' }}>
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 600 }}>
                                <span
                                  style={{
                                    width: '10px',
                                    height: '10px',
                                    borderRadius: '50%',
                                    backgroundColor: card.colorAcento || '#0284c7',
                                    display: 'inline-block',
                                  }}
                                />
                                {templateLabel(card.plantilla)}
                              </span>
                            </td>
                            <td style={{ padding: '10px 12px' }}>
                              <span
                                style={{
                                  fontSize: '11px',
                                  fontWeight: 700,
                                  padding: '3px 9px',
                                  borderRadius: '999px',
                                  backgroundColor: card.origen === 'sanity' ? '#ede9fe' : '#e0f2fe',
                                  color: card.origen === 'sanity' ? '#6d28d9' : '#0369a1',
                                }}
                              >
                                {card.origen === 'sanity' ? t.card.sourceSanity : t.card.sourceMysql}
                              </span>
                            </td>
                            <td style={{ padding: '10px 12px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                              <div style={{ display: 'inline-flex', gap: '6px', alignItems: 'center' }}>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    handleSelectRow(idx)
                                  }}
                                  className={`btn ${isSelected ? 'btn-primary' : 'btn-secondary'}`}
                                  style={{ padding: '5px 12px', fontSize: '12px' }}
                                >
                                  {isSelected
                                    ? lang === 'en'
                                      ? '✓ Selected'
                                      : '✓ Seleccionada'
                                    : lang === 'en'
                                    ? 'Select'
                                    : 'Seleccionar'}
                                </button>
                                {(card.slug || card._id) && (
                                  <Link
                                    href={`/crear-tarjeta?editar=${encodeURIComponent(card.slug || card._id || '')}`}
                                    onClick={(e) => e.stopPropagation()}
                                    className="btn btn-secondary"
                                    style={{ padding: '5px 11px', fontSize: '12px', textDecoration: 'none' }}
                                  >
                                    ✏️ {lang === 'en' ? 'Edit' : 'Modificar'}
                                  </Link>
                                )}
                              </div>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>

                {/* ── 2. DETALLE: Diseño de la tarjeta seleccionada con botón sobre las tarjetas para invertir Español / Inglés ── */}
                {selectedCard && (
                  <div ref={detailRef} className="card-box" style={{ marginBottom: '24px' }}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '10px',
                        marginBottom: '20px',
                        paddingBottom: '12px',
                        borderBottom: '1px solid #e2e8f0',
                      }}
                    >
                      <h2 style={{ margin: 0, fontSize: '19px', color: '#0f172a' }}>
                        🪪 {lang === 'en' ? `Card Design #${selectedIndex + 1}:` : `Diseño de Tarjeta #${selectedIndex + 1}:`} {selectedCard.nombre}
                      </h2>

                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        {(selectedCard.slug || selectedCard._id) && (
                          <Link
                            href={`/crear-tarjeta?editar=${encodeURIComponent(selectedCard.slug || selectedCard._id || '')}`}
                            className="btn btn-primary"
                            style={{ padding: '6px 12px', fontSize: '12.5px', textDecoration: 'none' }}
                          >
                            ✏️ {lang === 'en' ? 'Edit Card' : 'Modificar Tarjeta'}
                          </Link>
                        )}
                        <button
                          type="button"
                          onClick={toggleLanguageOrder}
                          className="btn btn-secondary"
                          style={{ padding: '6px 12px', fontSize: '12.5px' }}
                        >
                          ⇄ {leftLang === 'es' ? '🇸🇻 Español / 🇺🇸 Inglés' : '🇺🇸 Inglés / 🇸🇻 Español'}
                        </button>
                        <Link
                          href="/crear-tarjeta"
                          className="btn btn-secondary"
                          style={{ padding: '6px 12px', fontSize: '12.5px', textDecoration: 'none' }}
                        >
                          ➕ {lang === 'en' ? 'New Card' : 'Nueva Tarjeta'}
                        </Link>
                      </div>
                    </div>

                    <TarjetaPerfil perfil={selectedCard} showOpenLink sideBySide leftLang={leftLang} />
                  </div>
                )}
              </>
            )}

            {/* ── 3. DESPUÉS DE LAS TARJETAS: Datos de la sesión activa e IP registrada ── */}
            {sessionUser && (
              <div
                className="card-box"
                style={{
                  marginTop: '8px',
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
          </>
        )}
      </div>
    </Layout>
  )
}
