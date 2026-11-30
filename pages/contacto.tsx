// pages/contacto.tsx
import React, { useState } from 'react'
import Layout from '../components/Layout'
import ShareButtons from '../components/ShareButtons'
import { useLanguage } from '../lib/i18n'

export default function ContactoPage() {
  const { lang, t } = useLanguage()
  const [nombre, setNombre] = useState('')
  const [correo, setCorreo] = useState('')
  const [asunto, setAsunto] = useState('')
  const [mensaje, setMensaje] = useState('')
  const [website, setWebsite] = useState('') // honeypot anti-spam
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    setSent(false)
    setSending(true)

    try {
      const res = await fetch('/api/contacto', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nombre, correo, asunto, mensaje, idioma: lang, website }),
      })
      const data = await res.json()
      if (!res.ok) {
        setErrorMsg(data.error || 'Error')
      } else {
        setSent(true)
        setNombre('')
        setCorreo('')
        setAsunto('')
        setMensaje('')
      }
    } catch {
      setErrorMsg('Error de red')
    } finally {
      setSending(false)
    }
  }

  return (
    <Layout title={t.seo.contactTitle} description={t.seo.contactDesc}>
      <div className="container" style={{ paddingTop: '36px', maxWidth: '680px' }}>
        <h1 style={{ margin: '0 0 8px 0', fontSize: '30px' }}>{t.contact.title}</h1>
        <p style={{ margin: '0 0 24px 0', color: '#475569' }}>{t.contact.subtitle}</p>

        <form onSubmit={handleSubmit} className="card-box" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {/* Campo oculto honeypot anti-spam */}
          <input
            type="text"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
            style={{ display: 'none' }}
            tabIndex={-1}
            autoComplete="off"
          />

          <div>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '4px' }}>
              {t.contact.name}
            </label>
            <input className="input-field" required value={nombre} onChange={(e) => setNombre(e.target.value)} />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '4px' }}>
              {t.contact.email}
            </label>
            <input type="email" className="input-field" required value={correo} onChange={(e) => setCorreo(e.target.value)} />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '4px' }}>
              {t.contact.subject}
            </label>
            <input className="input-field" required value={asunto} onChange={(e) => setAsunto(e.target.value)} />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '4px' }}>
              {t.contact.message}
            </label>
            <textarea className="input-field" rows={5} required value={mensaje} onChange={(e) => setMensaje(e.target.value)} />
          </div>

          {errorMsg && (
            <div style={{ padding: '10px', backgroundColor: '#fee2e2', color: '#991b1b', borderRadius: '8px', fontSize: '13px' }}>
              {errorMsg}
            </div>
          )}

          {sent && (
            <div style={{ padding: '10px', backgroundColor: '#dcfce7', color: '#166534', borderRadius: '8px', fontSize: '13px' }}>
              {t.contact.success}
            </div>
          )}

          <button type="submit" disabled={sending} className="btn btn-primary">
            {sending ? t.contact.sending : t.contact.send}
          </button>
        </form>

        <div className="card-box" style={{ marginTop: '24px' }}>
          <div style={{ fontSize: '13px', fontWeight: 700, marginBottom: '10px' }}>{t.home.shareTitle}</div>
          <ShareButtons />
        </div>
      </div>
    </Layout>
  )
}
