// pages/blog/index.tsx
import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import Layout from '../../components/Layout'
import ShareButtons from '../../components/ShareButtons'
import { useLanguage } from '../../lib/i18n'
import { DEFAULT_BLOG_POSTS } from '../../lib/blogDefaults'
import { ArticuloData } from '../../lib/types'

export default function BlogIndexPage() {
  const { lang, t } = useLanguage()
  const [posts, setPosts] = useState<ArticuloData[]>(DEFAULT_BLOG_POSTS)

  useEffect(() => {
    fetch('/api/blog')
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.posts) && d.posts.length > 0) {
          setPosts(d.posts)
        }
      })
      .catch(() => {})
  }, [])

  return (
    <Layout title={t.seo.blogTitle} description={t.seo.blogDesc}>
      <div className="container" style={{ paddingTop: '36px' }}>
        <h1 style={{ margin: '0 0 8px 0', fontSize: '30px' }}>{t.blog.title}</h1>
        <p style={{ margin: '0 0 28px 0', color: '#475569' }}>{t.blog.subtitle}</p>

        <div className="grid-3">
          {posts.map((post) => {
            const title = lang === 'en' ? post.tituloEn : post.tituloEs
            const summary = lang === 'en' ? post.resumenEn : post.resumenEs
            return (
              <article key={post.slug} className="card-box" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: '#0284c7', fontWeight: 700 }}>
                  <span>{post.categoria}</span>
                  <span>
                    {post.tiempoLectura} {t.blog.minutes}
                  </span>
                </div>
                <h2 style={{ margin: 0, fontSize: '19px', lineHeight: 1.3 }}>
                  <Link href={`/blog/${post.slug}`} style={{ textDecoration: 'none', color: '#0f172a' }}>
                    {title}
                  </Link>
                </h2>
                <p style={{ margin: 0, fontSize: '14px', color: '#475569', flex: 1 }}>{summary}</p>
                {post.palabraClave && (
                  <div style={{ fontSize: '11px', color: '#64748b' }}>
                    <strong>{t.blog.keywordLabel}</strong> {post.palabraClave}
                  </div>
                )}
                <Link href={`/blog/${post.slug}`} className="btn btn-secondary" style={{ width: '100%' }}>
                  {t.blog.readMore} →
                </Link>
              </article>
            )
          })}
        </div>

        <div className="card-box" style={{ marginTop: '32px' }}>
          <div style={{ fontSize: '13px', fontWeight: 700, marginBottom: '10px', color: '#334155' }}>
            {t.home.shareTitle}
          </div>
          <ShareButtons />
        </div>
      </div>
    </Layout>
  )
}
