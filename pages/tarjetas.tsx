// pages/tarjetas.tsx
import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import Layout from '../components/Layout'
import TarjetaPerfil from '../components/TarjetaPerfil'
import { useLanguage } from '../lib/i18n'
import { PerfilData } from '../lib/types'

export default function TarjetasDirectoryPage() {
  const { t } = useLanguage()
  const [cards, setCards] = useState<PerfilData[]>([])
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 10000) // 10s timeout

    fetch('/api/tarjetas', { signal: controller.signal })
      .then((r) => r.json())
      .then((d) => {
        setCards(Array.isArray(d.cards) ? d.cards : [])
        setLoading(false)
      })
      .catch(() => setLoading(false))
      .finally(() => clearTimeout(timeout))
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

  return (
    <Layout title={t.seo.cardsTitle} description={t.seo.cardsDesc}>
      <div className="container" style={{ paddingTop: '36px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px', marginBottom: '24px' }}>
          <div>
            <h1 style={{ margin: '0 0 6px 0', fontSize: '30px' }}>{t.directory.title}</h1>
            <p style={{ margin: 0, color: '#475569' }}>{t.directory.subtitle}</p>
          </div>
          <Link href="/crear-tarjeta" className="btn btn-primary">
            {t.directory.createNew}
          </Link>
        </div>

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
          <p>{t.card.empty}</p>
        ) : (
          <div className="grid-2" style={{ gap: '28px' }}>
            {filtered.map((card, i) => (
              <div key={card._id || card.slug || i} className="card-box">
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '8px' }}>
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
      </div>
    </Layout>
  )
}
