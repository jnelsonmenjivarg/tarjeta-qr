// pages/api/blog.ts
import type { NextApiRequest, NextApiResponse } from 'next'
import { client } from '../../lib/sanity.client'
import { ARTICULOS_QUERY } from '../../lib/queries'
import { DEFAULT_BLOG_POSTS } from '../../lib/blogDefaults'

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' })

  let sanityPosts = []
  try {
    const data = await client.fetch(ARTICULOS_QUERY)
    if (Array.isArray(data)) {
      sanityPosts = data.filter((p) => p?.slug && p?.tituloEs)
    }
  } catch (err) {
    console.error('Sanity blog fetch error:', err)
  }

  const seenSlugs = new Set(sanityPosts.map((p: any) => p.slug))
  const combined = [
    ...sanityPosts,
    ...DEFAULT_BLOG_POSTS.filter((p) => !seenSlugs.has(p.slug)),
  ]

  return res.status(200).json({ posts: combined })
}
