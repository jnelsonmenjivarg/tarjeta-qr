// lib/sanity.client.ts
import { createClient } from '@sanity/client'
import { createImageUrlBuilder } from '@sanity/image-url'

export const sanityConfig = {
  projectId: process.env.NEXT_PUBLIC_SANITY_PROJECT_ID || 'is1jgv0a',
  dataset: process.env.NEXT_PUBLIC_SANITY_DATASET || 'production',
  apiVersion: '2026-08-16',
}

export const client = createClient({
  ...sanityConfig,
  useCdn: false,
})

export function getWriteClient() {
  const token = process.env.SANITY_API_TOKEN
  if (!token) return null
  return createClient({
    ...sanityConfig,
    useCdn: false,
    token,
  })
}

const builder = createImageUrlBuilder(client)

export function urlFor(source: any) {
  return builder.image(source)
}
