// components/ShareButtons.tsx
import React, { useEffect, useState } from 'react'
import { useLanguage } from '../lib/i18n'

interface ShareButtonsProps {
  title?: string
  url?: string
}

export default function ShareButtons({ title, url }: ShareButtonsProps) {
  const { lang } = useLanguage()
  const [shareUrl, setShareUrl] = useState(url || 'http://localhost:3000')
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!url && typeof window !== 'undefined') {
      setShareUrl(window.location.href)
    } else if (url) {
      setShareUrl(url)
    }
  }, [url])

  const shareText =
    title ||
    (lang === 'es'
      ? 'Crea gratis tu tarjeta de presentación digital con código QR en ConectaQR'
      : 'Create your free digital QR business card on ConectaQR')

  const encodedUrl = encodeURIComponent(shareUrl)
  const encodedText = encodeURIComponent(shareText)

  const links = [
    {
      name: 'LinkedIn',
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`,
      bg: '#0a66c2',
    },
    {
      name: 'WhatsApp',
      href: `https://api.whatsapp.com/send?text=${encodedText}%20${encodedUrl}`,
      bg: '#16a34a',
    },
    {
      name: 'X / Twitter',
      href: `https://twitter.com/intent/tweet?text=${encodedText}&url=${encodedUrl}`,
      bg: '#0f172a',
    },
    {
      name: 'Facebook',
      href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
      bg: '#1877f2',
    },
  ]

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
      {links.map((item) => (
        <a
          key={item.name}
          href={item.href}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            backgroundColor: item.bg,
            color: '#ffffff',
            padding: '7px 14px',
            borderRadius: '999px',
            fontSize: '12px',
            fontWeight: 600,
            textDecoration: 'none',
          }}
        >
          {item.name}
        </a>
      ))}
      <button
        type="button"
        onClick={handleCopy}
        style={{
          backgroundColor: '#e2e8f0',
          color: '#0f172a',
          border: 'none',
          padding: '7px 14px',
          borderRadius: '999px',
          fontSize: '12px',
          fontWeight: 600,
          cursor: 'pointer',
        }}
      >
        {copied
          ? lang === 'es'
            ? '¡Copiado!'
            : 'Copied!'
          : lang === 'es'
          ? 'Copiar enlace'
          : 'Copy link'}
      </button>
    </div>
  )
}
