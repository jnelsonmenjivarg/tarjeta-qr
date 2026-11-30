// pages/index.tsx
import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import Layout from '../components/Layout'
import TarjetaPerfil from '../components/TarjetaPerfil'
import ShareButtons from '../components/ShareButtons'
import { useLanguage } from '../lib/i18n'
import { PerfilData } from '../lib/types'

export default function HomePage() {
  const { t } = useLanguage()
  const [featured, setFeatured] = useState<PerfilData | null | undefined>(undefined)

  useEffect(() => {
    fetch('/api/tarjetas')
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.cards) && d.cards.length > 0) {
          setFeatured(d.cards[0])
        } else {
          setFeatured(undefined)
        }
      })
      .catch(() => setFeatured(undefined))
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
                🪪 {t.home.ctaExplore}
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
              {t.home.featuredTitle}
            </div>
            <TarjetaPerfil perfil={featured} showOpenLink />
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
