// pages/robots.txt.tsx
import type { GetServerSideProps } from 'next'

function RobotsTxt() {
  return null
}

export const getServerSideProps: GetServerSideProps = async ({ res, req }) => {
  const protocol = req.headers['x-forwarded-proto'] || 'http'
  const host = req.headers.host || 'localhost:3000'
  const baseUrl = `${protocol}://${host}`

  const content = `User-agent: *\nAllow: /\n\nSitemap: ${baseUrl}/sitemap.xml\n`

  res.setHeader('Content-Type', 'text/plain; charset=utf-8')
  res.write(content)
  res.end()

  return { props: {} }
}

export default RobotsTxt
