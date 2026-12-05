// pages/tarjeta/[slug].tsx
import React from 'react'
import type { GetServerSideProps } from 'next'
import Link from 'next/link'
import Layout from '../../components/Layout'
import TarjetaPerfil from '../../components/TarjetaPerfil'
import ShareButtons from '../../components/ShareButtons'
import { client } from '../../lib/sanity.client'
import { PERFIL_BY_SLUG_QUERY } from '../../lib/queries'
import { ensureAppTables, getPool } from '../../lib/db'
import { getMemCards } from '../../lib/cloudStore'
import { useLanguage } from '../../lib/i18n'
import { PerfilData } from '../../lib/types'

interface Props {
  perfil: PerfilData | null
}

export default function TarjetaDetallePage({ perfil }: Props) {
  const { lang, t } = useLanguage()

  const displayName = perfil
    ? lang === 'en' && perfil.nombreEn?.trim()
      ? perfil.nombreEn
      : perfil.nombre
    : ''
  const title = perfil
    ? `${displayName} — ${lang === 'en' && perfil.profesionEn ? perfil.profesionEn : perfil.profesion} | ConectaQR`
    : t.seo.cardsTitle
  const desc = perfil
    ? (lang === 'en' && perfil.biografiaEn ? perfil.biografiaEn : perfil.biografia) || t.seo.cardsDesc
    : t.seo.cardsDesc

  return (
    <Layout title={title} description={desc}>
      <div className="container" style={{ paddingTop: '40px', maxWidth: '640px' }}>
        {!perfil ? (
          <div className="card-box" style={{ textAlign: 'center' }}>
            <h1 style={{ marginTop: 0 }}>{t.card.empty}</h1>
            <Link href="/crear-tarjeta" className="btn btn-primary">
              {t.home.ctaCreate}
            </Link>
          </div>
        ) : (
          <div className="card-box" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '20px' }}>
            <TarjetaPerfil perfil={perfil} />
            <div style={{ width: '100%', borderTop: '1px solid #e2e8f0', paddingTop: '16px', textAlign: 'center' }}>
              <div style={{ fontSize: '12px', fontWeight: 700, color: '#475569', marginBottom: '10px' }}>
                {t.home.shareTitle}
              </div>
              <div style={{ display: 'flex', justifyContent: 'center' }}>
                <ShareButtons title={`${displayName} - ${lang === 'en' && perfil.profesionEn ? perfil.profesionEn : perfil.profesion}`} />
              </div>
            </div>
          </div>
        )}
      </div>
    </Layout>
  )
}

export const getServerSideProps: GetServerSideProps<Props> = async ({ params }) => {
  const slug = String(params?.slug || '')
  if (!slug) return { props: { perfil: null } }

  // 0. Check runtime cloud cards first
  const memCard = getMemCards().find((c) => c.slug === slug || c._id === slug)
  if (memCard) {
    return { props: { perfil: memCard } }
  }

  // 1. Check MySQL wp_tarjetas_locales first
  try {
    await ensureAppTables()
    const pool = getPool()
    const [rows] = await pool.query<any[]>(
      'SELECT * FROM wp_tarjetas_locales WHERE slug = ? LIMIT 1',
      [slug]
    )
    if (rows.length > 0) {
      const r = rows[0]
      let redes = []
      try {
        redes = r.redes_json ? JSON.parse(r.redes_json) : []
      } catch {
        redes = []
      }
      return {
        props: {
          perfil: {
            _id: `mysql-${r.id_tarjeta}`,
            slug: r.slug,
            nombre: r.nombre,
            nombreEn: r.nombre_en || '',
            profesion: r.profesion,
            profesionEn: r.profesion_en || '',
            empresa: r.empresa || '',
            biografia: r.biografia || '',
            biografiaEn: r.biografia_en || '',
            correo: r.correo || '',
            telefono: r.telefono || '',
            sitioWeb: r.sitio_web || '',
            ubicacion: r.ubicacion || '',
            fotoUrl: r.foto_url || '',
            urlQr: r.url_qr || '',
            plantilla: r.plantilla || 'moderna',
            colorAcento: r.color_acento || '#0284c7',
            redesSociales: redes,
            origen: 'mysql',
          },
        },
      }
    }
  } catch (err) {
    console.error('SSR MySQL lookup error:', err)
  }

  // 2. Fallback to Sanity CMS
  try {
    const doc = await client.fetch(PERFIL_BY_SLUG_QUERY, { slug })
    if (doc) {
      return {
        props: {
          perfil: {
            ...doc,
            slug: doc.slug || doc._id,
            origen: 'sanity',
          },
        },
      }
    }
  } catch (err) {
    console.error('SSR Sanity lookup error:', err)
  }

  return { props: { perfil: null } }
}
