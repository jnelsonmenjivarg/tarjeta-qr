// pages/crear-tarjeta.tsx
import React, { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/router'
import Layout from '../components/Layout'
import TarjetaPerfil from '../components/TarjetaPerfil'
import { useLanguage } from '../lib/i18n'
import { getActiveSession, saveLocalUserCard } from '../lib/session'
import { PerfilData, PlantillaTarjeta, RedSocial } from '../lib/types'

export default function CrearTarjetaPage() {
  const { lang, t } = useLanguage()
  const router = useRouter()
  const [sessionUser, setSessionUser] = useState<{ usuario: string; correo: string } | null>(null)
  const [authChecked, setAuthChecked] = useState(false)

  const [nombre, setNombre] = useState('')
  const [nombreEn, setNombreEn] = useState('')
  const [nombreEnEdited, setNombreEnEdited] = useState(false)
  const [profesion, setProfesion] = useState('')
  const [profesionEn, setProfesionEn] = useState('')
  const [empresa, setEmpresa] = useState('')
  const [biografia, setBiografia] = useState('')
  const [biografiaEn, setBiografiaEn] = useState('')
  const [correo, setCorreo] = useState('')
  const [telefono, setTelefono] = useState('')
  const [sitioWeb, setSitioWeb] = useState('')
  const [ubicacion, setUbicacion] = useState('')
  const [fotoUrl, setFotoUrl] = useState('')
  const [urlQr, setUrlQr] = useState('')
  const [plantilla, setPlantilla] = useState<PlantillaTarjeta>('moderna')
  const [colorAcento, setColorAcento] = useState('#0284c7')
  const [redes, setRedes] = useState<RedSocial[]>([
    { plataforma: 'LinkedIn', url: '' },
    { plataforma: 'WhatsApp', url: '' },
    { plataforma: 'Instagram', url: '' },
  ])

  const [saving, setSaving] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [savedResult, setSavedResult] = useState<{ slug: string; origen: string } | null>(null)

  React.useEffect(() => {
    const sync = () => {
      const active = getActiveSession()
      setSessionUser(active ? { usuario: active.usuario, correo: active.correo } : null)
      if (active?.correo) setCorreo((prev) => prev || active.correo)
      setAuthChecked(true)
    }
    sync()
    window.addEventListener('conectaqr-auth-change', sync)
    return () => window.removeEventListener('conectaqr-auth-change', sync)
  }, [])

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setFotoUrl(reader.result)
      }
    }
    reader.readAsDataURL(file)
  }

  const updateRed = (index: number, field: 'plataforma' | 'url', value: string) => {
    setRedes((prev) => prev.map((r, i) => (i === index ? { ...r, [field]: value } : r)))
  }

  const addRed = () => {
    setRedes((prev) => [...prev, { plataforma: '', url: '' }])
  }

  const removeRed = (index: number) => {
    setRedes((prev) => prev.filter((_, i) => i !== index))
  }

  const handleNombreChange = (val: string) => {
    setNombre(val)
    if (!nombreEnEdited) {
      setNombreEn(val)
    }
  }

  const handleNombreEnChange = (val: string) => {
    setNombreEn(val)
    if (val === nombre) {
      setNombreEnEdited(false)
    } else {
      setNombreEnEdited(true)
    }
  }

  const previewPerfil: PerfilData = {
    slug: savedResult?.slug || 'vista-previa',
    nombre: nombre || 'Tu Nombre Aquí',
    nombreEn: nombreEn || (nombre ? nombre : 'Your Name Here'),
    profesion: profesion || 'Tu Profesión (ES)',
    profesionEn: profesionEn || 'Your Profession (EN)',
    empresa,
    biografia:
      biografia ||
      'Escribe aquí una breve descripción profesional que aparecerá en tu tarjeta en español.',
    biografiaEn:
      biografiaEn ||
      'Write a concise professional summary here for the English version of your card.',
    correo,
    telefono,
    sitioWeb,
    ubicacion,
    fotoUrl,
    urlQr,
    plantilla,
    colorAcento,
    redesSociales: redes.filter((r) => r.plataforma.trim() && r.url.trim()),
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!sessionUser) {
      setErrorMsg(
        lang === 'en'
          ? 'Please sign in first so this card is linked exclusively to your account.'
          : 'Inicia sesión primero para que esta tarjeta quede vinculada únicamente a tu usuario.'
      )
      return
    }
    setErrorMsg('')
    setSavedResult(null)
    setSaving(true)

    try {
      const res = await fetch('/api/tarjetas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nombre,
          nombreEn: nombreEn.trim() || nombre.trim(),
          profesion,
          profesionEn,
          empresa,
          biografia,
          biografiaEn,
          correo,
          telefono,
          sitioWeb,
          ubicacion,
          fotoUrl,
          urlQr,
          plantilla,
          colorAcento,
          propietario: sessionUser.usuario,
          propietarioCorreo: sessionUser.correo,
          redesSociales: redes.filter((r) => r.plataforma.trim() && r.url.trim()),
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setErrorMsg(data.error || 'Error al guardar la tarjeta')
      } else {
        const cleanedRedes = redes.filter((r) => r.plataforma.trim() && r.url.trim())
        saveLocalUserCard(sessionUser.usuario, {
          _id: data.id || data.slug,
          slug: data.slug,
          nombre,
          nombreEn: nombreEn.trim() || nombre.trim(),
          profesion,
          profesionEn,
          empresa,
          biografia,
          biografiaEn,
          correo,
          telefono,
          sitioWeb,
          ubicacion,
          fotoUrl,
          urlQr,
          plantilla,
          colorAcento,
          propietario: sessionUser.usuario,
          propietarioCorreo: sessionUser.correo,
          redesSociales: cleanedRedes,
          origen: data.origen === 'mysql' ? 'mysql' : 'sanity',
        })
        setSavedResult({ slug: data.slug, origen: data.origen })
        await router.push('/tarjetas')
      }
    } catch {
      setErrorMsg('No se pudo conectar con el servidor.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Layout title={t.seo.createTitle} description={t.seo.createDesc}>
      <div className="container" style={{ paddingTop: '36px' }}>
        <h1 style={{ margin: '0 0 8px 0', fontSize: '30px' }}>{t.create.title}</h1>
        <p style={{ margin: '0 0 20px 0', color: '#475569' }}>{t.create.subtitle}</p>

        {authChecked && !sessionUser && (
          <div
            className="card-box"
            style={{
              marginBottom: '24px',
              backgroundColor: '#eff6ff',
              border: '1px solid #bfdbfe',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '12px',
            }}
          >
            <div style={{ fontSize: '14px', color: '#1e3a8a' }}>
              🔐{' '}
              {lang === 'en'
                ? 'Sign in or create an account so your saved cards are visible only to your user.'
                : 'Inicia sesión o regístrate para guardar tus tarjetas de forma privada bajo tu usuario.'}
            </div>
            <Link href="/acceso" className="btn btn-primary" style={{ padding: '7px 14px', fontSize: '13px' }}>
              {t.nav.auth}
            </Link>
          </div>
        )}

        {sessionUser && (
          <div style={{ marginBottom: '20px', fontSize: '13px', color: '#0369a1', fontWeight: 600 }}>
            👤{' '}
            {lang === 'en'
              ? `Creating private card for user: ${sessionUser.usuario} (${sessionUser.correo})`
              : `Creando tarjeta privada para el usuario: ${sessionUser.usuario} (${sessionUser.correo})`}
          </div>
        )}

        <div className="grid-2" style={{ alignItems: 'start', gap: '28px' }}>
          {/* Formulario */}
          <form onSubmit={handleSubmit} className="card-box" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <h2 style={{ margin: 0, fontSize: '17px', color: '#0369a1' }}>{t.create.sectionEs}</h2>

            <div>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '4px' }}>
                {t.create.fields.nombre}
              </label>
              <input
                className="input-field"
                required
                value={nombre}
                onChange={(e) => handleNombreChange(e.target.value)}
                placeholder="Ej: Nelson Menjivar"
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '4px' }}>
                {t.create.fields.profesion}
              </label>
              <input
                className="input-field"
                required
                value={profesion}
                onChange={(e) => setProfesion(e.target.value)}
                placeholder="Ej: Ingeniero de Sistemas / Consultor Web"
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '4px' }}>
                {t.create.fields.biografia}
              </label>
              <textarea
                className="input-field"
                rows={3}
                value={biografia}
                onChange={(e) => setBiografia(e.target.value)}
              />
            </div>

            <hr style={{ border: 'none', borderTop: '1px solid #e2e8f0', margin: '4px 0' }} />
            <h2 style={{ margin: 0, fontSize: '17px', color: '#0369a1' }}>{t.create.sectionEn}</h2>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px', gap: '8px' }}>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600 }}>
                  {t.create.fields.nombreEn}
                </label>
                {nombreEnEdited && nombre.trim() && (
                  <button
                    type="button"
                    onClick={() => {
                      setNombreEn(nombre)
                      setNombreEnEdited(false)
                    }}
                    style={{
                      background: 'none',
                      border: 'none',
                      padding: 0,
                      fontSize: '11.5px',
                      color: '#0284c7',
                      cursor: 'pointer',
                      fontWeight: 600,
                    }}
                  >
                    ↺ {lang === 'en' ? 'Sync from Spanish' : 'Sincronizar desde Español'}
                  </button>
                )}
              </div>
              <input
                className="input-field"
                value={nombreEn}
                onChange={(e) => handleNombreEnChange(e.target.value)}
                placeholder="e.g. Nelson Menjivar"
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '4px' }}>
                {t.create.fields.profesionEn}
              </label>
              <input
                className="input-field"
                value={profesionEn}
                onChange={(e) => setProfesionEn(e.target.value)}
                placeholder="e.g. Systems Engineer / Web Consultant"
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '4px' }}>
                {t.create.fields.biografiaEn}
              </label>
              <textarea
                className="input-field"
                rows={3}
                value={biografiaEn}
                onChange={(e) => setBiografiaEn(e.target.value)}
              />
            </div>

            <hr style={{ border: 'none', borderTop: '1px solid #e2e8f0', margin: '4px 0' }} />
            <h2 style={{ margin: 0, fontSize: '17px', color: '#0369a1' }}>{t.create.sectionContact}</h2>

            <div className="grid-2" style={{ gap: '12px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
                  {t.create.fields.empresa}
                </label>
                <input className="input-field" value={empresa} onChange={(e) => setEmpresa(e.target.value)} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
                  {t.create.fields.ubicacion}
                </label>
                <input className="input-field" value={ubicacion} onChange={(e) => setUbicacion(e.target.value)} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
                  {t.create.fields.correo}
                </label>
                <input type="email" className="input-field" value={correo} onChange={(e) => setCorreo(e.target.value)} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
                  {t.create.fields.telefono}
                </label>
                <input className="input-field" value={telefono} onChange={(e) => setTelefono(e.target.value)} />
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
                {t.create.fields.sitioWeb}
              </label>
              <input
                type="url"
                className="input-field"
                value={sitioWeb}
                onChange={(e) => setSitioWeb(e.target.value)}
                placeholder="https://..."
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
                {t.create.fields.fotoUrl}
              </label>
              <input
                className="input-field"
                value={fotoUrl.startsWith('data:') ? '' : fotoUrl}
                onChange={(e) => setFotoUrl(e.target.value)}
                placeholder="https://.../foto.jpg"
                style={{ marginBottom: '6px' }}
              />
              <label style={{ fontSize: '12px', color: '#0284c7', cursor: 'pointer', fontWeight: 600 }}>
                📁 {t.create.fields.uploadPhoto}{' '}
                <input type="file" accept="image/*" onChange={handlePhotoUpload} style={{ display: 'none' }} />
              </label>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
                {t.create.fields.urlQr}
              </label>
              <input
                type="url"
                className="input-field"
                value={urlQr}
                onChange={(e) => setUrlQr(e.target.value)}
                placeholder="https://..."
              />
            </div>

            <div className="grid-2" style={{ gap: '12px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
                  {t.create.fields.plantilla}
                </label>
                <select
                  className="input-field"
                  value={plantilla}
                  onChange={(e) => setPlantilla(e.target.value as PlantillaTarjeta)}
                >
                  <option value="moderna">{t.create.templates.moderna}</option>
                  <option value="corporativa">{t.create.templates.corporativa}</option>
                  <option value="oscura">{t.create.templates.oscura}</option>
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
                  {t.create.fields.colorAcento}
                </label>
                <input
                  type="color"
                  value={colorAcento}
                  onChange={(e) => setColorAcento(e.target.value)}
                  style={{ width: '100%', height: '40px', borderRadius: '8px', border: '1px solid #cbd5e1', cursor: 'pointer' }}
                />
              </div>
            </div>

            {/* Redes Sociales */}
            <div>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '6px' }}>
                {t.create.fields.socialLabel}
              </label>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {redes.map((red, idx) => (
                  <div key={idx} style={{ display: 'flex', gap: '8px' }}>
                    <input
                      className="input-field"
                      style={{ flex: 1 }}
                      placeholder={t.create.fields.platformPlaceholder}
                      value={red.plataforma}
                      onChange={(e) => updateRed(idx, 'plataforma', e.target.value)}
                    />
                    <input
                      className="input-field"
                      style={{ flex: 2 }}
                      placeholder={t.create.fields.urlPlaceholder}
                      value={red.url}
                      onChange={(e) => updateRed(idx, 'url', e.target.value)}
                    />
                    <button
                      type="button"
                      onClick={() => removeRed(idx)}
                      className="btn btn-secondary"
                      style={{ padding: '6px 12px' }}
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={addRed}
                className="btn btn-secondary"
                style={{ marginTop: '8px', fontSize: '12px', padding: '7px 12px' }}
              >
                {t.create.fields.addSocial}
              </button>
            </div>

            {errorMsg && (
              <div style={{ padding: '10px 14px', backgroundColor: '#fee2e2', color: '#991b1b', borderRadius: '8px', fontSize: '13px' }}>
                {errorMsg}
              </div>
            )}

            {savedResult && (
              <div style={{ padding: '12px 14px', backgroundColor: '#dcfce7', color: '#166534', borderRadius: '10px', fontSize: '13px' }}>
                <div style={{ fontWeight: 700, marginBottom: '6px' }}>
                  {t.create.savedMsg} ({savedResult.origen.toUpperCase()})
                </div>
                <Link href={`/tarjeta/${savedResult.slug}`} style={{ fontWeight: 700, color: '#15803d' }}>
                  → {t.create.openSaved} (/tarjeta/{savedResult.slug})
                </Link>
              </div>
            )}

            <button type="submit" disabled={saving} className="btn btn-primary" style={{ width: '100%', padding: '13px' }}>
              {saving ? t.create.saving : `🚀 ${t.create.submitBtn}`}
            </button>
          </form>

          {/* Vista Previa en Vivo */}
          <div className="card-box" style={{ position: 'sticky', top: '86px' }}>
            <h2 style={{ margin: '0 0 6px 0', fontSize: '18px', textAlign: 'center' }}>
              {t.create.previewTitle}
            </h2>
            <p style={{ margin: '0 0 18px 0', fontSize: '12px', color: '#64748b', textAlign: 'center' }}>
              {t.create.previewHint}
            </p>
            <TarjetaPerfil perfil={previewPerfil} />
          </div>
        </div>
      </div>
    </Layout>
  )
}
