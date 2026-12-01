// pages/index.tsx
import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import Layout from '../components/Layout'
import TarjetaPerfil from '../components/TarjetaPerfil'
import ShareButtons from '../components/ShareButtons'
import { useLanguage } from '../lib/i18n'
import { getActiveSession, getLocalUserCards, mergeUserCards } from '../lib/session'
import { PerfilData } from '../lib/types'

const DEMO_CARD: PerfilData = {
  slug: 'ejemplo-conectaqr',
  nombre: 'ConectaQR Demo',
  profesion: 'Tarjeta Digital Bilingüe con Código QR',
  profesionEn: 'Bilingual Digital QR Business Card',
  empresa: 'ConectaQR Plataforma Gratuita',
  biografia:
    'Ejemplo interactivo en Español. Inicia sesión para crear y administrar tus propias tarjetas privadas en Español e Inglés.',
  biografiaEn:
    'Interactive English sample. Sign in to create and manage your own private cards in English and Spanish.',
  correo: 'soporte@conectaqr.com',
  telefono: '+50370000000',
  ubicacion: 'Santa Tecla, El Salvador',
  sitioWeb: 'https://tarjeta-qr-kappa.vercel.app',
  plantilla: 'moderna',
  colorAcento: '#0284c7',
  redesSociales: [
    { plataforma: 'LinkedIn', url: 'https://www.linkedin.com' },
    { plataforma: 'Instagram', url: 'https://www.instagram.com' },
  ],
}

export default function HomePage() {
  const { lang, t } = useLanguage()
  const [featured, setFeatured] = useState<PerfilData>(DEMO_CARD)
  const [hasOwnCard, setHasOwnCard] = useState(false)

  useEffect(() => {
    const loadFeatured = () => {
      const savedUser = getActiveSession()
      if (!savedUser?.usuario && !savedUser?.correo) {
        setFeatured(DEMO_CARD)
        setHasOwnCard(false)
        return
      }

      const localBackup = getLocalUserCards(savedUser.usuario || '')
      const params = new URLSearchParams({
        usuario: savedUser.usuario || '',
        correo: savedUser.correo || '',
      })

      fetch(`/api/tarjetas?${params.toString()}`)
        .then((r) => r.json())
        .then((d) => {
          const apiCards = Array.isArray(d.cards) ? d.cards : []
          const merged = mergeUserCards(apiCards, localBackup)
          if (merged.length > 0) {
            setFeatured(merged[0])
            setHasOwnCard(true)
          } else {
            setFeatured(DEMO_CARD)
            setHasOwnCard(false)
          }
        })
        .catch(() => {
          if (localBackup.length > 0) {
            setFeatured(localBackup[0])
            setHasOwnCard(true)
          } else {
            setFeatured(DEMO_CARD)
            setHasOwnCard(false)
          }
        })
    }

    loadFeatured()
    window.addEventListener('conectaqr-auth-change', loadFeatured)
    return () => window.removeEventListener('conectaqr-auth-change', loadFeatured)
  }, [])

  return (
    <Layout title={t.seo.homeTitle} description={t.seo.homeDesc}>
      {/* Hero Section */}
      <section
        style={{
          background: 'linear-gradient(135deg, #eff6ff 0%, #f8fafc 55%, #e0f2fe 100%)',
          borderBottom: '1px solid #e2e8f0',
          padding: '54px 0',
        }}
      >
        <div className="container grid-2" style={{ alignItems: 'center', gap: '36px' }}>
          <div>
            <span
              style={{
                display: 'inline-block',
                backgroundColor: '#dbeafe',
                color: '#1e40af',
                padding: '6px 14px',
                borderRadius: '999px',
                fontSize: '12px',
                fontWeight: 700,
                marginBottom: '16px',
              }}
            >
              {t.home.badge}
            </span>

            <h1 style={{ fontSize: '36px', lineHeight: 1.18, margin: '0 0 16px 0', color: '#0f172a' }}>
              {t.home.heroTitle}
            </h1>

            <p style={{ fontSize: '16px', color: '#475569', margin: '0 0 26px 0' }}>
              {t.home.heroSubtitle}
            </p>

            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginBottom: '26px' }}>
              <Link href="/crear-tarjeta" className="btn btn-primary">
                ✨ {t.home.ctaCreate}
              </Link>
              <Link href="/tarjetas" className="btn btn-secondary">
                🪪 {lang === 'en' ? 'My Cards' : 'Mis Tarjetas'}
              </Link>
            </div>

            <div style={{ borderTop: '1px solid #cbd5e1', paddingTop: '16px' }}>
              <div style={{ fontSize: '12px', fontWeight: 700, color: '#475569', marginBottom: '8px' }}>
                {t.home.shareTitle}
              </div>
              <ShareButtons />
            </div>
          </div>

          <div className="card-box" style={{ backgroundColor: '#ffffff' }}>
            <div style={{ fontSize: '13px', fontWeight: 700, color: '#0284c7', textAlign: 'center', marginBottom: '10px' }}>
              {hasOwnCard
                ? lang === 'en'
                  ? 'Your latest digital card'
                  : 'Tu tarjeta digital más reciente'
                : lang === 'en'
                ? 'Interactive Bilingual Demo Card (ES / EN)'
                : 'Tarjeta Demostrativa Bilingüe (ES / EN)'}
            </div>
            <TarjetaPerfil perfil={featured} showOpenLink={hasOwnCard} />
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="container" style={{ paddingTop: '48px' }}>
        <h2 style={{ textAlign: 'center', fontSize: '26px', marginBottom: '28px', color: '#0f172a' }}>
          {t.home.featuresTitle}
        </h2>
        <div className="grid-2">
          {t.home.features.map((feat, idx) => (
            <div key={idx} className="card-box">
              <h3 style={{ margin: '0 0 8px 0', fontSize: '18px', color: '#0369a1' }}>{feat.title}</h3>
              <p style={{ margin: 0, fontSize: '14px', color: '#475569' }}>{feat.desc}</p>
            </div>
          ))}
        </div>
      </section>
    </Layout>
  )
}
