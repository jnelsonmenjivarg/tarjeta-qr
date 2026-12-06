// components/TarjetaPerfil.tsx
// 2 pestañas: Español | English — cada una muestra la tarjeta completa en su idioma
import React, { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { client, urlFor } from '../lib/sanity.client'
import { PERFIL_QUERY } from '../lib/queries'
import { toPng } from 'html-to-image'
import { QRCodeSVG } from 'qrcode.react'
import { Lang, PerfilData } from '../lib/types'
import { useLanguage } from '../lib/i18n'

interface TarjetaPerfilProps {
  perfil?: PerfilData | null
  showOpenLink?: boolean
  sideBySide?: boolean
  leftLang?: Lang
}

const translationCache = new Map<string, string>()

export default function TarjetaPerfil({
  perfil: propPerfil,
  showOpenLink = false,
  sideBySide = false,
  leftLang = 'es',
}: TarjetaPerfilProps) {
  const { lang, t } = useLanguage()
  const [fetchedPerfil, setFetchedPerfil] = useState<PerfilData | null>(null)
  const [loading, setLoading] = useState<boolean>(!propPerfil)
  const [activeTab, setActiveTab] = useState<Lang>(lang)
  const [copied, setCopied] = useState(false)
  const [originUrl, setOriginUrl] = useState('http://localhost:3000')
  const [autoEn, setAutoEn] = useState<{ profesion?: string; biografia?: string }>({})
  const tarjetaRefEs = useRef<HTMLDivElement>(null)
  const tarjetaRefEn = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setActiveTab(lang)
  }, [lang])

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setOriginUrl(window.location.origin)
    }
  }, [])

  useEffect(() => {
    if (propPerfil !== undefined) {
      setLoading(false)
      return
    }
    const controller = new AbortController()
    client
      .fetch(PERFIL_QUERY)
      .then((data) => {
        setFetchedPerfil(data ? { ...data, origen: 'sanity' } : null)
        setLoading(false)
      })
      .catch((err) => {
        console.error('Error al obtener los datos de Sanity:', err)
        setLoading(false)
      })
    return () => controller.abort()
  }, [propPerfil])

  const perfil = propPerfil !== undefined ? propPerfil : fetchedPerfil

  // Auto-translate Spanish profession/bio for already-saved cards that lack English fields
  useEffect(() => {
    if (!perfil) return
    const esProf = (perfil.profesion || '').trim()
    const enProf = (perfil.profesionEn || '').trim()
    const esBio = (perfil.biografia || '').trim()
    const enBio = (perfil.biografiaEn || '').trim()

    const isPlaceholderProf = esProf === 'Tu Profesión (ES)'
    const isPlaceholderBio = esBio.startsWith('Escribe aquí una breve descripción profesional')

    const needProf = Boolean(
      esProf && !isPlaceholderProf && (!enProf || enProf.toLowerCase() === esProf.toLowerCase())
    )
    const needBio = Boolean(
      esBio && !isPlaceholderBio && (!enBio || enBio.toLowerCase() === esBio.toLowerCase())
    )

    if (!needProf && !needBio) {
      setAutoEn({})
      return
    }

    const fieldsToFetch: Record<string, string> = {}
    const nextLocal: { profesion?: string; biografia?: string } = {}

    if (needProf) {
      if (translationCache.has(esProf)) {
        nextLocal.profesion = translationCache.get(esProf)
      } else {
        fieldsToFetch.profesion = esProf
      }
    }
    if (needBio) {
      if (translationCache.has(esBio)) {
        nextLocal.biografia = translationCache.get(esBio)
      } else {
        fieldsToFetch.biografia = esBio
      }
    }

    if (Object.keys(nextLocal).length > 0) {
      setAutoEn(nextLocal)
    }

    if (Object.keys(fieldsToFetch).length === 0) return

    let cancelled = false
    fetch('/api/translate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields: fieldsToFetch }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data?.fields) return
        const resolved = { ...nextLocal }
        if (data.fields.profesion) {
          translationCache.set(esProf, data.fields.profesion)
          resolved.profesion = data.fields.profesion
        }
        if (data.fields.biografia) {
          translationCache.set(esBio, data.fields.biografia)
          resolved.biografia = data.fields.biografia
        }
        setAutoEn(resolved)
      })
      .catch(() => {
        // ignore
      })

    return () => {
      cancelled = true
    }
  }, [perfil?.profesion, perfil?.profesionEn, perfil?.biografia, perfil?.biografiaEn])

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '40px', color: '#475569' }}>
        {t.card.loading}
      </div>
    )
  }

  if (!perfil) {
    return (
      <div style={{ textAlign: 'center', padding: '40px', color: '#475569' }}>
        {t.card.empty}
      </div>
    )
  }

  const accent = perfil.colorAcento || '#0284c7'
  const template = perfil.plantilla || 'moderna'
  const isDark = template === 'oscura'

  const cardSlug = perfil.slug || perfil._id
  const shareableCardUrl = cardSlug ? `${originUrl}/tarjeta/${cardSlug}` : originUrl
  const enlaceQR = perfil.urlQr?.trim() || shareableCardUrl

  const getCardName = (cardLang: Lang) =>
    cardLang === 'en'
      ? perfil.nombreEn?.trim() || perfil.nombre?.trim() || 'Your Name Here'
      : perfil.nombre?.trim() || 'Tu Nombre Aquí'

  const cleanPhone = (perfil.telefono || '').replace(/[^\d]/g, '')
  const directWhatsappUrl = cleanPhone ? `https://wa.me/${cleanPhone}` : ''
  const shareWhatsappText =
    activeTab === 'en'
      ? `Check out ${getCardName('en')}'s digital QR card on ConectaQR: ${shareableCardUrl}`
      : `Mira la tarjeta digital QR de ${getCardName('es')} en ConectaQR: ${shareableCardUrl}`
  const shareWhatsappUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(shareWhatsappText)}`

  let avatarSrc: string | null = null
  if (perfil.fotoUrl) {
    avatarSrc = perfil.fotoUrl
  } else if (perfil.fotografia?.asset) {
    avatarSrc = urlFor(perfil.fotografia).width(240).height(240).url()
  }

  const headerStyle: React.CSSProperties =
    template === 'corporativa'
      ? { background: '#f1f5f9', borderBottom: `4px solid ${accent}` }
      : template === 'oscura'
      ? { background: `linear-gradient(135deg, #0f172a, ${accent})` }
      : { background: `linear-gradient(135deg, #0052D4, ${accent}, #6FB1FC)` }

  const dividerColor = isDark ? '#334155' : '#e2e8f0'
  const bioColor = isDark ? '#cbd5e1' : '#64748b'
  const contactBg = isDark ? '#1e293b' : '#f8fafc'
  const contactColor = isDark ? '#e2e8f0' : '#334155'

  const descargarTarjeta = async (cardLang: Lang) => {
    const ref = cardLang === 'es' ? tarjetaRefEs : tarjetaRefEn
    if (!ref.current) return
    try {
      const dataUrl = await toPng(ref.current, { cacheBust: true, pixelRatio: 2 })
      const link = document.createElement('a')
      const safeName = (getCardName(cardLang) || 'perfil').toLowerCase().replace(/\s+/g, '-')
      link.download = `tarjeta-${safeName}-${cardLang}.png`
      link.href = dataUrl
      link.click()
    } catch (err) {
      console.error('Error al generar la imagen de la tarjeta:', err)
    }
  }

  const getCardProfession = (cardLang: Lang) => {
    if (cardLang !== 'en') return perfil.profesion || ''
    const enProf = (perfil.profesionEn || '').trim()
    const esProf = (perfil.profesion || '').trim()
    if (enProf && enProf.toLowerCase() !== esProf.toLowerCase()) return enProf
    return autoEn.profesion || enProf || esProf
  }

  const getCardBiography = (cardLang: Lang) => {
    if (cardLang !== 'en') return perfil.biografia || ''
    const enBio = (perfil.biografiaEn || '').trim()
    const esBio = (perfil.biografia || '').trim()
    if (enBio && enBio.toLowerCase() !== esBio.toLowerCase()) return enBio
    return autoEn.biografia || enBio || esBio
  }

  const descargarVCard = (cardLang: Lang) => {
    const cardName = getCardName(cardLang)
    const prof = getCardProfession(cardLang)
    const bio = getCardBiography(cardLang)
    const lines = [
      'BEGIN:VCARD',
      'VERSION:3.0',
      `FN:${cardName || ''}`,
      perfil.empresa ? `ORG:${perfil.empresa}` : '',
      prof ? `TITLE:${prof}` : '',
      perfil.telefono ? `TEL;TYPE=CELL:${perfil.telefono}` : '',
      perfil.correo ? `EMAIL;TYPE=INTERNET:${perfil.correo}` : '',
      perfil.sitioWeb ? `URL:${perfil.sitioWeb}` : `URL:${enlaceQR}`,
      bio ? `NOTE:${bio.replace(/\n/g, ' ')}` : '',
      'END:VCARD',
    ]
      .filter(Boolean)
      .join('\r\n')

    const blob = new Blob([lines], { type: 'text/vcard;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    const safeName = (cardName || 'contacto').toLowerCase().replace(/\s+/g, '-')
    link.href = url
    link.download = `${safeName}-${cardLang}.vcf`
    link.click()
    URL.revokeObjectURL(url)
  }

  const copiarEnlace = async () => {
    try {
      await navigator.clipboard.writeText(shareableCardUrl)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // ignore
    }
  }

  // ─── Componente interno: una sola tarjeta en el idioma dado ───────────────
  const CardContent = ({
    cardLang,
    cardRef,
  }: {
    cardLang: Lang
    cardRef: React.RefObject<HTMLDivElement>
  }) => {
    const isEn = cardLang === 'en'
    const displayName = getCardName(cardLang)
    const profession = getCardProfession(cardLang)
    const biography = getCardBiography(cardLang)
    const flag = isEn ? '🇺🇸' : '🇸🇻'
    const langLabel = isEn ? 'EN' : 'ES'

    return (
      <div ref={cardRef}
        style={{
          width: '100%',
          maxWidth: '390px',
          borderRadius: '18px',
          overflow: 'hidden',
          boxShadow: '0 14px 30px rgba(15, 23, 42, 0.14)',
          backgroundColor: isDark ? '#0f172a' : '#ffffff',
          color: isDark ? '#f8fafc' : '#1e293b',
          border: isDark ? '1px solid #334155' : '1px solid #e2e8f0',
          textAlign: 'center',
        }}
      >
        {/* Banner superior con QR */}
        <div style={{ position: 'relative', height: '108px', ...headerStyle }}>
          <div
            style={{
              position: 'absolute',
              top: '12px',
              left: '14px',
              backgroundColor: 'rgba(15, 23, 42, 0.72)',
              color: '#ffffff',
              padding: '3px 9px',
              borderRadius: '999px',
              fontSize: '10px',
              fontWeight: 700,
              letterSpacing: '0.4px',
            }}
          >
            ConectaQR {flag} {langLabel}
          </div>
          <div
            style={{
              position: 'absolute',
              top: '12px',
              right: '12px',
              backgroundColor: '#ffffff',
              padding: '5px',
              borderRadius: '10px',
              boxShadow: '0 3px 10px rgba(0,0,0,0.2)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <QRCodeSVG value={enlaceQR} size={60} level="M" />
          </div>
        </div>

        {/* Contenido */}
        <div style={{ padding: '0 24px 26px 24px', marginTop: '-50px', position: 'relative' }}>
          {/* Avatar */}
          {avatarSrc ? (
            <img
              src={avatarSrc}
              alt={displayName || (isEn ? 'Profile photo' : 'Fotografía de perfil')}
              crossOrigin="anonymous"
              style={{
                width: '100px', height: '100px', borderRadius: '50%',
                border: `4px solid ${isDark ? '#1e293b' : '#ffffff'}`,
                objectFit: 'cover', boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                backgroundColor: '#ffffff',
              }}
            />
          ) : (
            <div
              style={{
                width: '100px', height: '100px', borderRadius: '50%',
                backgroundColor: accent, color: '#ffffff',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '36px', fontWeight: 800, margin: '0 auto',
                border: `4px solid ${isDark ? '#1e293b' : '#ffffff'}`,
              }}
            >
              {displayName ? displayName.charAt(0).toUpperCase() : 'U'}
            </div>
          )}

          {/* Nombre */}
          <h2 style={{ fontSize: '22px', color: isDark ? '#ffffff' : '#0f172a', margin: '12px 0 4px 0', fontWeight: 700 }}>
            {displayName}
          </h2>

          {/* Profesión */}
          {profession && (
            <p style={{
              fontSize: '13px', color: isDark ? '#38bdf8' : accent,
              margin: '0 0 4px 0', fontWeight: 700,
              textTransform: 'uppercase', letterSpacing: '0.6px',
            }}>
              {profession}
            </p>
          )}

          {perfil.empresa && (
            <div style={{ fontSize: '12px', color: isDark ? '#cbd5e1' : '#475569', marginBottom: '10px', fontWeight: 600 }}>
              {perfil.empresa}
            </div>
          )}

          {/* Biografía */}
          {biography && (
            <p style={{
              fontSize: '13px', color: bioColor,
              lineHeight: 1.5, margin: '10px 0 16px 0', whiteSpace: 'pre-line',
            }}>
              {biography}
            </p>
          )}

          {/* Datos de contacto */}
          {(perfil.correo || perfil.telefono || perfil.ubicacion || perfil.sitioWeb) && (
            <div style={{
              display: 'flex', flexDirection: 'column', gap: '5px',
              fontSize: '12px', color: contactColor, marginBottom: '14px',
              padding: '10px 12px', borderRadius: '10px',
              backgroundColor: contactBg, textAlign: 'left',
            }}>
              {perfil.correo && <div>✉ {perfil.correo}</div>}
              {perfil.telefono && (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                  <span>📞 {perfil.telefono}</span>
                  {directWhatsappUrl && (
                    <a
                      href={directWhatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        backgroundColor: '#16a34a',
                        color: '#ffffff',
                        padding: '2px 8px',
                        borderRadius: '999px',
                        fontSize: '11px',
                        fontWeight: 700,
                        textDecoration: 'none',
                      }}
                    >
                      💬 WhatsApp
                    </a>
                  )}
                </div>
              )}
              {perfil.ubicacion && <div>📍 {perfil.ubicacion}</div>}
              {perfil.sitioWeb && (
                <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  🌐 {perfil.sitioWeb}
                </div>
              )}
            </div>
          )}

          {/* Redes Sociales */}
          {perfil.redesSociales && perfil.redesSociales.length > 0 && (
            <div style={{ borderTop: `1px solid ${dividerColor}`, paddingTop: '14px' }}>
              <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', flexWrap: 'wrap' }}>
                {perfil.redesSociales.map((red, index) => (
                  <a key={index} href={red.url} target="_blank" rel="noopener noreferrer"
                    style={{
                      padding: '6px 13px', borderRadius: '20px',
                      backgroundColor: isDark ? '#1e293b' : '#f1f5f9',
                      color: isDark ? '#f8fafc' : '#0f172a',
                      fontSize: '12px', fontWeight: 600, textDecoration: 'none',
                    }}
                  >
                    {red.plataforma}
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    )
  }

  // ─── Estilos de las pestañas ──────────────────────────────────────────────
  const tabStyle = (tab: Lang): React.CSSProperties => ({
    flex: 1,
    padding: '10px 0',
    border: 'none',
    borderBottom: activeTab === tab ? `3px solid ${accent}` : '3px solid transparent',
    backgroundColor: 'transparent',
    color: activeTab === tab ? accent : '#64748b',
    fontWeight: activeTab === tab ? 700 : 500,
    fontSize: '14px',
    cursor: 'pointer',
    transition: 'all 0.2s',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '6px',
  })

  if (sideBySide) {
    const shareTextEn = `Check out ${getCardName('en')}'s digital QR card on ConectaQR: ${shareableCardUrl}`
    const shareTextEs = `Mira la tarjeta digital QR de ${getCardName('es')} en ConectaQR: ${shareableCardUrl}`
    const firstLang: Lang = leftLang
    const secondLang: Lang = leftLang === 'en' ? 'es' : 'en'

    const renderLangColumn = (colLang: Lang) => {
      const isColEn = colLang === 'en'
      const refToUse = isColEn ? tarjetaRefEn : tarjetaRefEs
      const shareTxt = isColEn ? shareTextEn : shareTextEs

      return (
        <div key={colLang} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%' }}>
          <div
            style={{
              fontWeight: 800,
              fontSize: '13px',
              color: '#0369a1',
              marginBottom: '12px',
              padding: '5px 14px',
              borderRadius: '999px',
              backgroundColor: '#e0f2fe',
            }}
          >
            {isColEn ? '🇺🇸 English' : '🇸🇻 Español'}
          </div>
          <CardContent cardLang={colLang} cardRef={refToUse} />
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '8px', marginTop: '14px' }}>
            <button type="button" onClick={() => descargarTarjeta(colLang)} className="btn btn-primary">
              📥 {isColEn ? 'Download PNG (EN)' : 'Descargar PNG (ES)'}
            </button>
            <button type="button" onClick={() => descargarVCard(colLang)} className="btn btn-secondary">
              📇 {isColEn ? 'Save vCard (EN)' : 'Guardar vCard (ES)'}
            </button>
            <a
              href={`https://api.whatsapp.com/send?text=${encodeURIComponent(shareTxt)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn"
              style={{ backgroundColor: '#16a34a', color: '#ffffff', textDecoration: 'none' }}
            >
              💬 {isColEn ? 'Share on WhatsApp' : 'Enviar por WhatsApp'}
            </a>
          </div>
        </div>
      )
    }

    return (
      <div style={{ width: '100%' }}>
        <div className="grid-2" style={{ gap: '28px', alignItems: 'start' }}>
          {renderLangColumn(firstLang)}
          {renderLangColumn(secondLang)}
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
            gap: '10px',
            flexWrap: 'wrap',
            marginTop: '20px',
            paddingTop: '16px',
            borderTop: '1px solid #e2e8f0',
          }}
        >
          {cardSlug && (
            <button type="button" onClick={copiarEnlace} className="btn btn-secondary">
              🔗 {copied ? t.card.copied : t.card.copyLink}
            </button>
          )}
          {showOpenLink && cardSlug && (
            <Link href={`/tarjeta/${cardSlug}`} className="btn btn-secondary">
              ↗ {t.card.viewCard}
            </Link>
          )}
        </div>
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%' }}>

      {/* ── PESTAÑAS ──────────────────────────────────────── */}
      <div
        style={{
          display: 'flex',
          width: '100%',
          maxWidth: '390px',
          borderBottom: `1px solid ${dividerColor}`,
          marginBottom: '16px',
          backgroundColor: isDark ? '#0f172a' : '#ffffff',
          borderRadius: '12px 12px 0 0',
          overflow: 'hidden',
        }}
      >
        <button type="button" style={tabStyle('es')} onClick={() => setActiveTab('es')}>
          🇸🇻 Español
        </button>
        <button type="button" style={tabStyle('en')} onClick={() => setActiveTab('en')}>
          🇺🇸 English
        </button>
      </div>

      {/* ── TARJETA ACTIVA ────────────────────────────────── */}
      {/* Ambas se renderizan (para poder capturar PNG de cualquiera), pero solo la activa es visible */}
      <div style={{ display: activeTab === 'es' ? 'block' : 'none', width: '100%', maxWidth: '390px' }}>
        <CardContent cardLang="es" cardRef={tarjetaRefEs} />
      </div>
      <div style={{ display: activeTab === 'en' ? 'block' : 'none', width: '100%', maxWidth: '390px' }}>
        <CardContent cardLang="en" cardRef={tarjetaRefEn} />
      </div>

      {/* ── BOTONES DE ACCIÓN ─────────────────────────────── */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'center',
          gap: '8px',
          marginTop: '16px',
        }}
      >
        <button type="button" onClick={() => descargarTarjeta(activeTab)} className="btn btn-primary">
          📥 {t.card.downloadPng} ({activeTab.toUpperCase()})
        </button>
        <button type="button" onClick={() => descargarVCard(activeTab)} className="btn btn-secondary">
          📇 {t.card.downloadVcf}
        </button>
        <a
          href={shareWhatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="btn"
          style={{
            backgroundColor: '#16a34a',
            color: '#ffffff',
            textDecoration: 'none',
          }}
        >
          💬 {activeTab === 'en' ? 'Share on WhatsApp' : 'Enviar por WhatsApp'}
        </a>
        {cardSlug && (
          <button type="button" onClick={copiarEnlace} className="btn btn-secondary">
            🔗 {copied ? t.card.copied : t.card.copyLink}
          </button>
        )}
        {showOpenLink && cardSlug && (
          <Link href={`/tarjeta/${cardSlug}`} className="btn btn-secondary">
            ↗ {t.card.viewCard}
          </Link>
        )}
      </div>
    </div>
  )
}
