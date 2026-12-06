// pages/crear-tarjeta.tsx
import React, { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/router'
import Layout from '../components/Layout'
import TarjetaPerfil from '../components/TarjetaPerfil'
import { useLanguage } from '../lib/i18n'
import {
  getActiveSession,
  getLocalUserCards,
  mergeUserCards,
  saveLocalUserCard,
} from '../lib/session'
import { PerfilData, PlantillaTarjeta, RedSocial } from '../lib/types'

export default function CrearTarjetaPage() {
  const { lang, t } = useLanguage()
  const router = useRouter()
  const [sessionUser, setSessionUser] = useState<{ usuario: string; correo: string } | null>(null)
  const [authChecked, setAuthChecked] = useState(false)

  // Edit mode state
  const editSlug = typeof router.query.editar === 'string' ? router.query.editar.trim() : ''
  const isEditMode = Boolean(editSlug)
  const [editingCardId, setEditingCardId] = useState<string | undefined>(undefined)
  const [loadingEditCard, setLoadingEditCard] = useState(false)
  const loadedEditSlugRef = useRef<string>('')

  const [nombre, setNombre] = useState('')
  const [nombreEn, setNombreEn] = useState('')
  const [nombreEnEdited, setNombreEnEdited] = useState(false)
  const [profesion, setProfesion] = useState('')
  const [profesionEn, setProfesionEn] = useState('')
  const [profesionEnEdited, setProfesionEnEdited] = useState(false)
  const [empresa, setEmpresa] = useState('')
  const [biografia, setBiografia] = useState('')
  const [biografiaEn, setBiografiaEn] = useState('')
  const [biografiaEnEdited, setBiografiaEnEdited] = useState(false)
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

  const [translating, setTranslating] = useState(false)
  const [saving, setSaving] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [savedResult, setSavedResult] = useState<{ slug: string; origen: string } | null>(null)

  const translateText = async (text: string): Promise<string> => {
    const clean = text.trim()
    if (!clean) return ''
    try {
      const res = await fetch('/api/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: clean }),
      })
      if (!res.ok) return clean
      const data = await res.json()
      return typeof data.translated === 'string' && data.translated.trim() ? data.translated.trim() : clean
    } catch {
      return clean
    }
  }

  const translateAllToEnglish = async (
    srcNombre = nombre,
    srcProfesion = profesion,
    srcBiografia = biografia,
    forceAll = true
  ) => {
    if (forceAll || !nombreEnEdited) {
      setNombreEn(srcNombre)
      if (forceAll) setNombreEnEdited(false)
    }

    const fieldsToTranslate: Record<string, string> = {}
    if ((forceAll || !profesionEnEdited) && srcProfesion.trim()) {
      fieldsToTranslate.profesion = srcProfesion.trim()
    } else if (!srcProfesion.trim() && (forceAll || !profesionEnEdited)) {
      setProfesionEn('')
    }

    if ((forceAll || !biografiaEnEdited) && srcBiografia.trim()) {
      fieldsToTranslate.biografia = srcBiografia.trim()
    } else if (!srcBiografia.trim() && (forceAll || !biografiaEnEdited)) {
      setBiografiaEn('')
    }

    if (Object.keys(fieldsToTranslate).length === 0) return

    setTranslating(true)
    try {
      const res = await fetch('/api/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fields: fieldsToTranslate }),
      })
      if (res.ok) {
        const data = await res.json()
        const translated = data?.fields || {}
        if (translated.profesion !== undefined) {
          setProfesionEn(translated.profesion)
          if (forceAll) setProfesionEnEdited(false)
        }
        if (translated.biografia !== undefined) {
          setBiografiaEn(translated.biografia)
          if (forceAll) setBiografiaEnEdited(false)
        }
      }
    } catch {
      // ignore network error
    } finally {
      setTranslating(false)
    }
  }

  useEffect(() => {
    const sync = () => {
      const active = getActiveSession()
      setSessionUser(active ? { usuario: active.usuario, correo: active.correo } : null)
      if (active?.correo && !editSlug) setCorreo((prev) => prev || active.correo)
      setAuthChecked(true)
    }
    sync()
    window.addEventListener('conectaqr-auth-change', sync)
    return () => window.removeEventListener('conectaqr-auth-change', sync)
  }, [editSlug])

  // Load existing card when in edit mode (/crear-tarjeta?editar=<slug>)
  useEffect(() => {
    if (!router.isReady || !editSlug || !authChecked) return
    if (loadedEditSlugRef.current === editSlug) return

    const active = getActiveSession()
    if (!active) return

    let cancelled = false
    setLoadingEditCard(true)
    setErrorMsg('')

    const applyCardToForm = async (card: PerfilData) => {
      if (cancelled) return
      loadedEditSlugRef.current = editSlug
      setEditingCardId(card._id)
      const cNombre = card.nombre || ''
      const cNombreEn = card.nombreEn || cNombre
      const cProfesion = card.profesion || ''
      const cProfesionEn = card.profesionEn || ''
      const cBiografia = card.biografia || ''
      const cBiografiaEn = card.biografiaEn || ''

      setNombre(cNombre)
      setNombreEn(cNombreEn)
      setNombreEnEdited(Boolean(card.nombreEn && card.nombreEn.trim() !== cNombre.trim()))

      setProfesion(cProfesion)
      const hasDistinctProfEn = Boolean(
        cProfesionEn.trim() && cProfesionEn.trim().toLowerCase() !== cProfesion.trim().toLowerCase()
      )
      setProfesionEn(cProfesionEn)
      setProfesionEnEdited(hasDistinctProfEn)

      setBiografia(cBiografia)
      const hasDistinctBioEn = Boolean(
        cBiografiaEn.trim() && cBiografiaEn.trim().toLowerCase() !== cBiografia.trim().toLowerCase()
      )
      setBiografiaEn(cBiografiaEn)
      setBiografiaEnEdited(hasDistinctBioEn)

      setEmpresa(card.empresa || '')
      setCorreo(card.correo || active.correo || '')
      setTelefono(card.telefono || '')
      setSitioWeb(card.sitioWeb || '')
      setUbicacion(card.ubicacion || '')
      setFotoUrl(card.fotoUrl || '')
      setUrlQr(card.urlQr || '')
      setPlantilla((card.plantilla as PlantillaTarjeta) || 'moderna')
      setColorAcento(card.colorAcento || '#0284c7')
      setRedes(
        card.redesSociales && card.redesSociales.length > 0
          ? card.redesSociales
          : [
              { plataforma: 'LinkedIn', url: '' },
              { plataforma: 'WhatsApp', url: '' },
              { plataforma: 'Instagram', url: '' },
            ]
      )
      setLoadingEditCard(false)

      // Auto-translate English fields if they were empty or still untranslated Spanish
      if ((!hasDistinctProfEn && cProfesion.trim()) || (!hasDistinctBioEn && cBiografia.trim())) {
        const fieldsToTranslate: Record<string, string> = {}
        if (!hasDistinctProfEn && cProfesion.trim()) fieldsToTranslate.profesion = cProfesion.trim()
        if (!hasDistinctBioEn && cBiografia.trim()) fieldsToTranslate.biografia = cBiografia.trim()
        setTranslating(true)
        try {
          const tRes = await fetch('/api/translate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ fields: fieldsToTranslate }),
          })
          if (tRes.ok && !cancelled) {
            const tData = await tRes.json()
            if (tData?.fields?.profesion) setProfesionEn(tData.fields.profesion)
            if (tData?.fields?.biografia) setBiografiaEn(tData.fields.biografia)
          }
        } catch {
          // ignore
        } finally {
          if (!cancelled) setTranslating(false)
        }
      }
    }

    const loadCard = async () => {
      const localCards = getLocalUserCards(active.usuario)
      let apiCards: PerfilData[] = []
      try {
        const params = new URLSearchParams({
          usuario: active.usuario || '',
          correo: active.correo || '',
        })
        const res = await fetch(`/api/tarjetas?${params.toString()}`)
        const data = await res.json()
        if (Array.isArray(data.cards)) apiCards = data.cards
      } catch {
        // fallback to localCards
      }
      const merged = mergeUserCards(apiCards, localCards)
      const found = merged.find(
        (c) =>
          (c.slug && c.slug.toLowerCase() === editSlug.toLowerCase()) ||
          (c._id && c._id.toLowerCase() === editSlug.toLowerCase())
      )
      if (found) {
        await applyCardToForm(found)
      } else if (!cancelled) {
        setLoadingEditCard(false)
        setErrorMsg(
          lang === 'en'
            ? 'Could not find the requested card to edit.'
            : 'No se encontró la tarjeta solicitada para modificar.'
        )
      }
    }

    loadCard()
    return () => {
      cancelled = true
    }
  }, [router.isReady, editSlug, authChecked, lang])

  // Debounced auto-translation ES -> EN when typing Profesión in Spanish
  useEffect(() => {
    if (profesionEnEdited || loadingEditCard) return
    const clean = profesion.trim()
    if (!clean) {
      setProfesionEn('')
      return
    }
    let active = true
    const timer = setTimeout(async () => {
      setTranslating(true)
      const translated = await translateText(clean)
      if (active && !profesionEnEdited) {
        setProfesionEn(translated)
      }
      if (active) setTranslating(false)
    }, 500)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [profesion, profesionEnEdited, loadingEditCard])

  // Debounced auto-translation ES -> EN when typing Biografía in Spanish
  useEffect(() => {
    if (biografiaEnEdited || loadingEditCard) return
    const clean = biografia.trim()
    if (!clean) {
      setBiografiaEn('')
      return
    }
    let active = true
    const timer = setTimeout(async () => {
      setTranslating(true)
      const translated = await translateText(clean)
      if (active && !biografiaEnEdited) {
        setBiografiaEn(translated)
      }
      if (active) setTranslating(false)
    }, 550)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [biografia, biografiaEnEdited, loadingEditCard])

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

  const handleProfesionEnChange = (val: string) => {
    setProfesionEn(val)
    setProfesionEnEdited(true)
  }

  const handleBiografiaEnChange = (val: string) => {
    setBiografiaEn(val)
    setBiografiaEnEdited(true)
  }

  const previewPerfil: PerfilData = {
    slug: savedResult?.slug || editSlug || 'vista-previa',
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
      // Ensure English fields are translated before saving if empty
      let finalProfesionEn = profesionEn.trim()
      let finalBiografiaEn = biografiaEn.trim()

      if ((!finalProfesionEn && profesion.trim()) || (!finalBiografiaEn && biografia.trim())) {
        const missingFields: Record<string, string> = {}
        if (!finalProfesionEn && profesion.trim()) missingFields.profesion = profesion.trim()
        if (!finalBiografiaEn && biografia.trim()) missingFields.biografia = biografia.trim()
        try {
          const tRes = await fetch('/api/translate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ fields: missingFields }),
          })
          if (tRes.ok) {
            const tData = await tRes.json()
            if (!finalProfesionEn && tData?.fields?.profesion) {
              finalProfesionEn = tData.fields.profesion
              setProfesionEn(finalProfesionEn)
            }
            if (!finalBiografiaEn && tData?.fields?.biografia) {
              finalBiografiaEn = tData.fields.biografia
              setBiografiaEn(finalBiografiaEn)
            }
          }
        } catch {
          // Server will also translate on POST/PUT
        }
      }

      const finalNombreEn = nombreEn.trim() || nombre.trim()
      const cleanedRedes = redes.filter((r) => r.plataforma.trim() && r.url.trim())

      const res = await fetch('/api/tarjetas', {
        method: isEditMode ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(isEditMode ? { slug: editSlug, _id: editingCardId } : {}),
          nombre,
          nombreEn: finalNombreEn,
          profesion,
          profesionEn: finalProfesionEn,
          empresa,
          biografia,
          biografiaEn: finalBiografiaEn,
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
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setErrorMsg(data.error || 'Error al guardar la tarjeta')
      } else {
        const resolvedSlug = data.slug || editSlug
        saveLocalUserCard(sessionUser.usuario, {
          _id: data.id || editingCardId || resolvedSlug,
          slug: resolvedSlug,
          nombre,
          nombreEn: data.nombreEn || finalNombreEn,
          profesion,
          profesionEn: data.profesionEn || finalProfesionEn,
          empresa,
          biografia,
          biografiaEn: data.biografiaEn || finalBiografiaEn,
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
          updatedAt: Date.now(),
        })
        setSavedResult({ slug: resolvedSlug, origen: data.origen })
        await router.push('/tarjetas')
      }
    } catch {
      setErrorMsg('No se pudo conectar con el servidor.')
    } finally {
      setSaving(false)
    }
  }

  const pageHeading = isEditMode
    ? lang === 'en'
      ? 'Edit Digital Business Card'
      : 'Modificar Tarjeta de Presentación Digital'
    : t.create.title

  const pageSubheading = isEditMode
    ? lang === 'en'
      ? 'Update your Spanish and English details. Changes are previewed in real time and saved directly to your card.'
      : 'Modifica tus datos en Español e Inglés. La vista previa se actualiza en tiempo real y los cambios se guardan en tu tarjeta.'
    : t.create.subtitle

  return (
    <Layout title={`${pageHeading} | ConectaQR`} description={t.seo.createDesc}>
      <div className="container" style={{ paddingTop: '36px' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '12px',
            marginBottom: '8px',
          }}
        >
          <h1 style={{ margin: 0, fontSize: '30px' }}>{pageHeading}</h1>
          {isEditMode && (
            <Link href="/tarjetas" className="btn btn-secondary" style={{ fontSize: '13px', padding: '8px 14px' }}>
              ← {lang === 'en' ? 'Back to My Cards' : 'Volver a Mis Tarjetas'}
            </Link>
          )}
        </div>
        <p style={{ margin: '0 0 20px 0', color: '#475569' }}>{pageSubheading}</p>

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
            {isEditMode
              ? lang === 'en'
                ? `Editing card (${editSlug}) for user: ${sessionUser.usuario} (${sessionUser.correo})`
                : `Modificando tarjeta (${editSlug}) del usuario: ${sessionUser.usuario} (${sessionUser.correo})`
              : lang === 'en'
              ? `Creating private card for user: ${sessionUser.usuario} (${sessionUser.correo})`
              : `Creando tarjeta privada para el usuario: ${sessionUser.usuario} (${sessionUser.correo})`}
          </div>
        )}

        {loadingEditCard ? (
          <div className="card-box" style={{ textAlign: 'center', padding: '36px', color: '#475569' }}>
            {lang === 'en' ? 'Loading card data...' : 'Cargando datos de la tarjeta...'}
          </div>
        ) : (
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
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '8px',
                }}
              >
                <h2 style={{ margin: 0, fontSize: '17px', color: '#0369a1' }}>{t.create.sectionEn}</h2>
                <button
                  type="button"
                  disabled={translating || (!profesion.trim() && !biografia.trim() && !nombre.trim())}
                  onClick={() => translateAllToEnglish(nombre, profesion, biografia, true)}
                  className="btn btn-secondary"
                  style={{ padding: '5px 11px', fontSize: '12px' }}
                >
                  🌐{' '}
                  {translating
                    ? lang === 'en'
                      ? 'Translating...'
                      : 'Traduciendo...'
                    : lang === 'en'
                    ? 'Auto-translate from Spanish'
                    : 'Traducir desde Español'}
                </button>
              </div>
              <p style={{ margin: '-8px 0 0 0', fontSize: '12px', color: '#64748b' }}>
                {lang === 'en'
                  ? 'Fields translate automatically as you type in Spanish, and you can edit any English text freely.'
                  : 'Los campos se traducen automáticamente al escribir en español, pero puedes ajustarlos manualmente si lo deseas.'}
              </p>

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
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px', gap: '8px' }}>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 600 }}>
                    {t.create.fields.profesionEn}
                  </label>
                  {profesionEnEdited && profesion.trim() && (
                    <button
                      type="button"
                      onClick={async () => {
                        setProfesionEnEdited(false)
                        setTranslating(true)
                        const tr = await translateText(profesion)
                        setProfesionEn(tr)
                        setTranslating(false)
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
                      ↺ {lang === 'en' ? 'Translate from Spanish' : 'Traducir desde Español'}
                    </button>
                  )}
                </div>
                <input
                  className="input-field"
                  value={profesionEn}
                  onChange={(e) => handleProfesionEnChange(e.target.value)}
                  placeholder="e.g. Systems Engineer / Web Consultant"
                />
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px', gap: '8px' }}>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 600 }}>
                    {t.create.fields.biografiaEn}
                  </label>
                  {biografiaEnEdited && biografia.trim() && (
                    <button
                      type="button"
                      onClick={async () => {
                        setBiografiaEnEdited(false)
                        setTranslating(true)
                        const tr = await translateText(biografia)
                        setBiografiaEn(tr)
                        setTranslating(false)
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
                      ↺ {lang === 'en' ? 'Translate from Spanish' : 'Traducir desde Español'}
                    </button>
                  )}
                </div>
                <textarea
                  className="input-field"
                  rows={3}
                  value={biografiaEn}
                  onChange={(e) => handleBiografiaEnChange(e.target.value)}
                  placeholder="e.g. Born in Chalatenango..."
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

              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <button type="submit" disabled={saving} className="btn btn-primary" style={{ flex: 2, padding: '13px' }}>
                  {saving
                    ? t.create.saving
                    : isEditMode
                    ? lang === 'en'
                      ? '💾 Save Card Changes'
                      : '💾 Guardar Cambios de la Tarjeta'
                    : `🚀 ${t.create.submitBtn}`}
                </button>
                {isEditMode && (
                  <Link
                    href="/tarjetas"
                    className="btn btn-secondary"
                    style={{ flex: 1, padding: '13px', textAlign: 'center', textDecoration: 'none' }}
                  >
                    {lang === 'en' ? 'Cancel' : 'Cancelar'}
                  </Link>
                )}
              </div>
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
        )}
      </div>
    </Layout>
  )
}
