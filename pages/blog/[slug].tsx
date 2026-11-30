// pages/blog/[slug].tsx
import React from 'react'
import type { GetServerSideProps } from 'next'
import Link from 'next/link'
import Layout from '../../components/Layout'
import ShareButtons from '../../components/ShareButtons'
import { useLanguage } from '../../lib/i18n'
import { client } from '../../lib/sanity.client'
import { ARTICULOS_QUERY } from '../../lib/queries'
import { DEFAULT_BLOG_POSTS } from '../../lib/blogDefaults'
import { ArticuloData } from '../../lib/types'

interface Props {
  post: ArticuloData | null
}

export default function BlogPostPage({ post }: Props) {
  const { lang, t } = useLanguage()

  if (!post) {
    return (
      <Layout title={t.seo.blogTitle} description={t.seo.blogDesc}>
        <div className="container" style={{ paddingTop: '40px' }}>
          <div className="card-box">
            <h1>404</h1>
            <Link href="/blog" className="btn btn-primary">
              ← {t.blog.backToBlog}
            </Link>
          </div>
        </div>
      </Layout>
    )
  }

  const title = lang === 'en' ? post.tituloEn : post.tituloEs
  const summary = lang === 'en' ? post.resumenEn : post.resumenEs
  const content = lang === 'en' ? post.contenidoEn : post.contenidoEs

  return (
    <Layout title={`${title} | ConectaQR`} description={summary}>
      <article className="container" style={{ paddingTop: '36px', maxWidth: '780px' }}>
        <Link href="/blog" style={{ fontSize: '13px', fontWeight: 600, color: '#0284c7', textDecoration: 'none' }}>
          ← {t.blog.backToBlog}
        </Link>

        <div className="card-box" style={{ marginTop: '14px' }}>
          <div style={{ display: 'flex', gap: '12px', fontSize: '12px', color: '#64748b', marginBottom: '10px', flexWrap: 'wrap' }}>
            <span style={{ color: '#0284c7', fontWeight: 700 }}>{post.categoria}</span>
            <span>• {post.fechaPublicacion}</span>
            <span>
              • {post.tiempoLectura} {t.blog.minutes}
            </span>
          </div>

          <h1 style={{ margin: '0 0 14px 0', fontSize: '28px', lineHeight: 1.25 }}>{title}</h1>
          <p style={{ fontSize: '16px', color: '#334155', fontWeight: 500, marginBottom: '20px' }}>{summary}</p>

          <div style={{ whiteSpace: 'pre-line', fontSize: '15px', color: '#1e293b', lineHeight: 1.75 }}>
            {content}
          </div>

          <div style={{ borderTop: '1px solid #e2e8f0', marginTop: '28px', paddingTop: '18px' }}>
            <div style={{ fontSize: '13px', fontWeight: 700, marginBottom: '10px' }}>{t.home.shareTitle}</div>
            <ShareButtons title={title} />
          </div>
        </div>
      </article>
    </Layout>
  )
}

export const getServerSideProps: GetServerSideProps<Props> = async ({ params }) => {
  const slug = String(params?.slug || '')
  try {
    const sanityPosts = await client.fetch(ARTICULOS_QUERY)
    if (Array.isArray(sanityPosts)) {
      const found = sanityPosts.find((p: any) => p?.slug === slug)
      if (found) return { props: { post: found } }
    }
  } catch {
    // fallback to defaults
  }

  const localFound = DEFAULT_BLOG_POSTS.find((p) => p.slug === slug) || null
  return { props: { post: localFound } }
}
