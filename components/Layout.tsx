// components/Layout.tsx
import React, { useState } from 'react'
import Head from 'next/head'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { useLanguage } from '../lib/i18n'
import { clearActiveSession, getActiveSession } from '../lib/session'

interface LayoutProps {
  title: string
  description: string
  children: React.ReactNode
}

export default function Layout({ title, description, children }: LayoutProps) {
  const { lang, setLang, t } = useLanguage()
  const router = useRouter()
  const [menuOpen, setMenuOpen] = useState(false)
  const [loggedUser, setLoggedUser] = useState<string | null>(null)
  const [loggedRole, setLoggedRole] = useState<'admin' | 'usuario'>('usuario')

  const syncUser = () => {
    const active = getActiveSession()
    setLoggedUser(active?.usuario || null)
    setLoggedRole(active?.rol === 'admin' ? 'admin' : 'usuario')
  }

  React.useEffect(() => {
    syncUser()
    window.addEventListener('conectaqr-auth-change', syncUser)
    return () => window.removeEventListener('conectaqr-auth-change', syncUser)
  }, [router.asPath])

  const handleGlobalLogout = () => {
    clearActiveSession()
    setLoggedUser(null)
    router.push('/acceso')
  }

  const navLinks = [
    { href: '/', label: t.nav.home },
    { href: '/tarjetas', label: loggedUser ? (lang === 'en' ? 'My Cards' : 'Mis Tarjetas') : t.nav.cards },
    { href: '/crear-tarjeta', label: t.nav.create },
    { href: '/blog', label: t.nav.blog },
    { href: '/contacto', label: t.nav.contact },
    ...(!loggedUser ? [{ href: '/acceso', label: t.nav.auth }] : []),
    {
      href: '/admin',
      label: loggedUser
        ? loggedRole === 'admin'
          ? lang === 'en'
            ? 'Users & Roles (Admin)'
            : 'Usuarios y Roles (Admin)'
          : lang === 'en'
          ? 'My Account & History'
          : 'Mi Cuenta e Historial'
        : t.nav.admin,
    },
  ]

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Head>
        <title>{title}</title>
        <meta name="description" content={description} />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta property="og:title" content={title} />
        <meta property="og:description" content={description} />
        <meta property="og:type" content="website" />
      </Head>

      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 50,
          backgroundColor: 'rgba(255,255,255,0.95)',
          backdropFilter: 'blur(8px)',
          borderBottom: '1px solid #e2e8f0',
        }}
      >
        <div
          className="container"
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            paddingTop: '10px',
            paddingBottom: '10px',
          }}
        >
          {/* Línea superior: ConectaQR a la izquierda y Usuario conectado alineado de derecha a izquierda */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              flexWrap: 'wrap',
            }}
          >
            <Link href="/" style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div
                style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '10px',
                  background: 'linear-gradient(135deg, #0052D4, #0284c7)',
                  color: '#fff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 800,
                  fontSize: '15px',
                }}
              >
                QR
              </div>
              <div>
                <div style={{ fontWeight: 800, fontSize: '17px', color: '#0f172a', lineHeight: 1.1 }}>ConectaQR</div>
                <div style={{ fontSize: '11px', color: '#64748b' }}>{t.brandTagline}</div>
              </div>
            </Link>

            {loggedUser && (
              <Link
                href="/acceso"
                style={{
                  marginLeft: 'auto',
                  textDecoration: 'none',
                  backgroundColor: '#e0f2fe',
                  color: '#0369a1',
                  border: '1px solid #bae6fd',
                  padding: '5px 12px',
                  borderRadius: '8px',
                  fontSize: '12px',
                  fontWeight: 700,
                  textAlign: 'right',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <span>
                  👤 {lang === 'en' ? 'User' : 'Usuario'}: {loggedUser}
                </span>
                <span
                  style={{
                    fontSize: '10px',
                    padding: '1px 6px',
                    borderRadius: '999px',
                    backgroundColor: loggedRole === 'admin' ? '#fef3c7' : '#ffffff',
                    color: loggedRole === 'admin' ? '#92400e' : '#0369a1',
                  }}
                >
                  {loggedRole === 'admin' ? 'ADMIN' : lang === 'en' ? 'USER' : 'USUARIO'}
                </span>
              </Link>
            )}
          </div>

          {/* Línea de menú principal intacta y estable */}
          <nav style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            {navLinks.map((item, idx) => {
              const active =
                router.pathname === item.href ||
                (item.href !== '/' && router.pathname.startsWith(item.href))
              return (
                <Link
                  key={`${item.href}-${idx}`}
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  className={`nav-item${active ? ' active' : ''}`}
                >
                  {item.label}
                </Link>
              )
            })}

            <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '8px' }}>
              {loggedUser ? (
                <button
                  type="button"
                  onClick={handleGlobalLogout}
                  style={{
                    border: '1px solid #fecaca',
                    backgroundColor: '#fef2f2',
                    color: '#b91c1c',
                    padding: '6px 11px',
                    borderRadius: '8px',
                    fontSize: '12px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                  title={t.auth.logout}
                >
                  ⎋ {t.auth.logout}
                </button>
              ) : (
                <Link
                  href="/acceso"
                  style={{
                    textDecoration: 'none',
                    border: '1px solid #bbf7d0',
                    backgroundColor: '#f0fdf4',
                    color: '#15803d',
                    padding: '6px 11px',
                    borderRadius: '8px',
                    fontSize: '12px',
                    fontWeight: 700,
                  }}
                  title={t.auth.loginTab}
                >
                  🔐 {t.auth.loginTab}
                </Link>
              )}

              {/* Selector de idioma ES / EN */}
              <div
                role="group"
                aria-label="Language switcher"
                style={{
                  display: 'inline-flex',
                  border: '1px solid #cbd5e1',
                  borderRadius: '8px',
                  overflow: 'hidden',
                }}
              >
                <button
                  type="button"
                  onClick={() => setLang('es')}
                  style={{
                    border: 'none',
                    padding: '6px 10px',
                    fontSize: '12px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    backgroundColor: lang === 'es' ? '#0f172a' : '#ffffff',
                    color: lang === 'es' ? '#ffffff' : '#475569',
                  }}
                >
                  ES
                </button>
                <button
                  type="button"
                  onClick={() => setLang('en')}
                  style={{
                    border: 'none',
                    padding: '6px 10px',
                    fontSize: '12px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    backgroundColor: lang === 'en' ? '#0f172a' : '#ffffff',
                    color: lang === 'en' ? '#ffffff' : '#475569',
                  }}
                >
                  EN
                </button>
              </div>
            </div>
          </nav>
        </div>
        {menuOpen && <div />}
      </header>

      <main style={{ flex: 1, paddingBottom: '48px' }}>{children}</main>

      <footer
        style={{
          backgroundColor: '#0f172a',
          color: '#cbd5e1',
          padding: '28px 0',
          marginTop: 'auto',
          fontSize: '13px',
        }}
      >
        <div
          className="container"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          <div>
            <strong style={{ color: '#ffffff' }}>ConectaQR</strong> — {t.footer.rights}
          </div>
          <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
            <Link href={loggedUser ? '/tarjetas' : '/acceso'} style={{ color: '#7dd3fc', textDecoration: 'none' }}>
              {loggedUser ? `👤 ${loggedUser}` : `🔐 ${t.auth.loginTab}`}
            </Link>
            <Link href="/crear-tarjeta" style={{ color: '#7dd3fc', textDecoration: 'none' }}>
              {t.nav.create}
            </Link>
            <Link href="/blog" style={{ color: '#7dd3fc', textDecoration: 'none' }}>
              {t.nav.blog}
            </Link>
            <Link href="/sitemap.xml" style={{ color: '#7dd3fc', textDecoration: 'none' }}>
              Sitemap XML
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
