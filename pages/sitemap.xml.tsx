// pages/sitemap.xml.tsx
import type { GetServerSideProps } from 'next'
import { DEFAULT_BLOG_POSTS } from '../lib/blogDefaults'
import { client } from '../lib/sanity.client'
import { ALL_PERFILES_QUERY } from '../lib/queries'

function SiteMap() {
  return null
}

export const getServerSideProps: GetServerSideProps = async ({ res, req }) => {
  const protocol = req.headers['x-forwarded-proto'] || 'http'
  const host = req.headers.host || 'localhost:3000'
  const baseUrl = `${protocol}://${host}`

  const staticRoutes = ['', '/tarjetas', '/crear-tarjeta', '/blog', '/contacto', '/acceso']
  const blogRoutes = DEFAULT_BLOG_POSTS.map((p) => `/blog/${p.slug}`)

  let cardRoutes: string[] = []
  try {
    const cards = await client.fetch(ALL_PERFILES_QUERY)
    if (Array.isArray(cards)) {
      cardRoutes = cards.map((c: any) => `/tarjeta/${c.slug || c._id}`)
    }
  } catch {
    // ignore
  }

  const urls = [...staticRoutes, ...blogRoutes, ...cardRoutes]
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (u) => `  <url>
    <loc>${baseUrl}${u}</loc>
    <changefreq>weekly</changefreq>
    <priority>${u === '' ? '1.0' : '0.8'}</priority>
  </url>`
  )
  .join('\n')}
</urlset>`

  res.setHeader('Content-Type', 'text/xml')
  res.write(xml)
  res.end()

  return { props: {} }
}

export default SiteMap
