// pages/api/tarjetas.ts
import type { NextApiRequest, NextApiResponse } from 'next'
import { client, getWriteClient } from '../../lib/sanity.client'
import { ALL_PERFILES_QUERY } from '../../lib/queries'
import { ensureAppTables, getPool } from '../../lib/db'
import { slugify } from '../../lib/auth'
import { addMemCard, getMemCards, updateMemCard } from '../../lib/cloudStore'
import { PerfilData } from '../../lib/types'
import { translateEsToEn } from './translate'

async function fetchAllCards(): Promise<PerfilData[]> {
  let sanityCards: PerfilData[] = []
  try {
    const data = await client.fetch(ALL_PERFILES_QUERY)
    if (Array.isArray(data)) {
      sanityCards = data.map((item: any) => ({
        ...item,
        slug: item.slug || item._id,
        origen: 'sanity' as const,
      }))
    }
  } catch (err) {
    console.error('Sanity fetch error:', err)
  }

  let mysqlCards: PerfilData[] = []
  try {
    await ensureAppTables()
    const pool = getPool()
    const [rows] = await pool.query<any[]>(
      'SELECT * FROM wp_tarjetas_locales ORDER BY id_tarjeta DESC'
    )
    mysqlCards = rows.map((r) => {
      let redes = []
      try {
        redes = r.redes_json ? JSON.parse(r.redes_json) : []
      } catch {
        redes = []
      }
      return {
        _id: `mysql-${r.id_tarjeta}`,
        slug: r.slug,
        nombre: r.nombre,
        nombreEn: r.nombre_en || '',
        profesion: r.profesion,
        profesionEn: r.profesion_en || '',
        empresa: r.empresa || '',
        biografia: r.biografia || '',
        biografiaEn: r.biografia_en || '',
        correo: r.correo || '',
        telefono: r.telefono || '',
        sitioWeb: r.sitio_web || '',
        ubicacion: r.ubicacion || '',
        fotoUrl: r.foto_url || '',
        urlQr: r.url_qr || '',
        plantilla: (r.plantilla as any) || 'moderna',
        colorAcento: r.color_acento || '#0284c7',
        redesSociales: redes,
        propietario: r.propietario || '',
        propietarioCorreo: r.propietario_correo || '',
        origen: 'mysql' as const,
      }
    })
  } catch (err) {
    console.error('MySQL fetch cards error:', err)
  }

  const combined = [...getMemCards(), ...mysqlCards, ...sanityCards]
  const seen = new Set<string>()
  const deduped: PerfilData[] = []
  for (const c of combined) {
    const key = (c.slug || c._id || `${c.nombre}-${c.profesion}`).toLowerCase()
    if (!seen.has(key)) {
      seen.add(key)
      deduped.push(c)
    }
  }
  return deduped
}

function belongsToUser(card: PerfilData, usuario: string, correo: string): boolean {
  const u = usuario.trim().toLowerCase()
  const c = correo.trim().toLowerCase()
  if (!u && !c) return false

  const owner = (card.propietario || '').trim().toLowerCase()
  const ownerEmail = (card.propietarioCorreo || '').trim().toLowerCase()
  const cardEmail = (card.correo || '').trim().toLowerCase()

  if (owner) {
    if (u && owner === u) return true
    if (c && (owner === c || ownerEmail === c)) return true
    return false
  }

  // Legacy cards created before owner field existed: match by email if available
  if (c && (ownerEmail === c || cardEmail === c)) return true

  return false
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'GET') {
    const mode = String(req.query.mode || '')
    const usuario = String(req.query.usuario || '').trim()
    const correo = String(req.query.correo || '').trim()

    const allCards = await fetchAllCards()

    if (mode === 'featured') {
      if (usuario || correo) {
        const myCards = allCards.filter((card) => belongsToUser(card, usuario, correo))
        if (myCards.length > 0) {
          return res.status(200).json({ cards: [myCards[0]] })
        }
      }
      return res.status(200).json({ cards: allCards.length > 0 ? [allCards[0]] : [] })
    }

    // Strict per-user visibility: only return cards belonging to the logged-in user
    if (!usuario && !correo) {
      return res.status(200).json({ cards: [] })
    }

    const userCards = allCards.filter((card) => belongsToUser(card, usuario, correo))
    return res.status(200).json({ cards: userCards })
  }

  if (req.method === 'POST') {
    try {
      const body = req.body as PerfilData
      const nombre = (body.nombre || '').trim()
      const nombreEn = (body.nombreEn || '').trim() || nombre
      const profesion = (body.profesion || '').trim()
      const biografia = (body.biografia || '').trim()
      const propietario = (body.propietario || '').trim()
      const propietarioCorreo = (body.propietarioCorreo || '').trim().toLowerCase()

      if (!propietario) {
        return res.status(401).json({
          error: 'Debes iniciar sesión para crear y guardar tus tarjetas.',
        })
      }

      if (!nombre || !profesion) {
        return res.status(400).json({
          error: 'El nombre y la profesión en español son obligatorios.',
        })
      }

      const rawProfesionEn = (body.profesionEn || '').trim()
      const rawBiografiaEn = (body.biografiaEn || '').trim()
      const profesionEn = rawProfesionEn || (await translateEsToEn(profesion))
      const biografiaEn = rawBiografiaEn || (biografia ? await translateEsToEn(biografia) : '')

      const baseSlug = slugify(nombre) || 'tarjeta'
      const uniqueSlug = `${baseSlug}-${Date.now().toString(36)}`
      const redes = Array.isArray(body.redesSociales)
        ? body.redesSociales.filter((r) => r.plataforma?.trim() && r.url?.trim())
        : []

      const writeClient = getWriteClient()
      if (writeClient) {
        let fotografiaField: any = undefined
        if (body.fotoUrl && body.fotoUrl.startsWith('data:image/')) {
          const match = body.fotoUrl.match(/^data:(image\/\w+);base64,(.+)$/)
          if (match) {
            const buffer = Buffer.from(match[2], 'base64')
            const asset = await writeClient.assets.upload('image', buffer, {
              contentType: match[1],
              filename: `${uniqueSlug}.png`,
            })
            fotografiaField = {
              _type: 'image',
              asset: { _type: 'reference', _ref: asset._id },
            }
          }
        }

        const doc = await writeClient.create({
          _type: 'perfil',
          nombre,
          nombreEn,
          slug: { _type: 'slug', current: uniqueSlug },
          profesion,
          profesionEn,
          empresa: (body.empresa || '').trim(),
          biografia,
          biografiaEn,
          correo: (body.correo || '').trim(),
          telefono: (body.telefono || '').trim(),
          sitioWeb: (body.sitioWeb || '').trim() || undefined,
          ubicacion: (body.ubicacion || '').trim(),
          urlQr: (body.urlQr || '').trim() || undefined,
          plantilla: body.plantilla || 'moderna',
          colorAcento: body.colorAcento || '#0284c7',
          destacado: true,
          propietario,
          propietarioCorreo,
          ...(fotografiaField ? { fotografia: fotografiaField } : {}),
          redesSociales: redes.map((r, i) => ({
            _key: `red-${i}-${Date.now()}`,
            _type: 'redSocial',
            plataforma: r.plataforma.trim(),
            url: r.url.trim(),
          })),
        })

        return res.status(201).json({
          ok: true,
          origen: 'sanity',
          slug: uniqueSlug,
          id: doc._id,
          nombreEn,
          profesionEn,
          biografiaEn,
        })
      }

      // Fallback / Local persistence in MySQL tarjetas_qr when SANITY_API_TOKEN is not set
      try {
        await ensureAppTables()
        const pool = getPool()
        const [result] = await pool.query<any>(
          `INSERT INTO wp_tarjetas_locales
            (slug, nombre, nombre_en, profesion, profesion_en, empresa, biografia, biografia_en, correo, telefono, sitio_web, ubicacion, foto_url, url_qr, plantilla, color_acento, redes_json, propietario, propietario_correo)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            uniqueSlug,
            nombre,
            nombreEn,
            profesion,
            profesionEn,
            (body.empresa || '').trim(),
            biografia,
            biografiaEn,
            (body.correo || '').trim(),
            (body.telefono || '').trim(),
            (body.sitioWeb || '').trim(),
            (body.ubicacion || '').trim(),
            (body.fotoUrl || '').trim(),
            (body.urlQr || '').trim(),
            body.plantilla || 'moderna',
            body.colorAcento || '#0284c7',
            JSON.stringify(redes),
            propietario,
            propietarioCorreo,
          ]
        )

        return res.status(201).json({
          ok: true,
          origen: 'mysql',
          slug: uniqueSlug,
          id: result.insertId,
          nombreEn,
          profesionEn,
          biografiaEn,
        })
      } catch {
        // Cloud runtime fallback when neither SANITY_API_TOKEN nor MySQL is configured
        const memId = `cloud-card-${Date.now().toString(36)}`
        addMemCard({
          _id: memId,
          slug: uniqueSlug,
          nombre,
          nombreEn,
          profesion,
          profesionEn,
          empresa: (body.empresa || '').trim(),
          biografia,
          biografiaEn,
          correo: (body.correo || '').trim(),
          telefono: (body.telefono || '').trim(),
          sitioWeb: (body.sitioWeb || '').trim(),
          ubicacion: (body.ubicacion || '').trim(),
          fotoUrl: (body.fotoUrl || '').trim(),
          urlQr: (body.urlQr || '').trim(),
          plantilla: body.plantilla || 'moderna',
          colorAcento: body.colorAcento || '#0284c7',
          redesSociales: redes,
          propietario,
          propietarioCorreo,
          origen: 'sanity',
        })
        return res.status(201).json({
          ok: true,
          origen: 'cloud',
          slug: uniqueSlug,
          id: memId,
          nombreEn,
          profesionEn,
          biografiaEn,
        })
      }
    } catch (err: any) {
      console.error('Error creating card:', err)
      return res.status(500).json({ error: err?.message || 'Error interno al guardar la tarjeta' })
    }
  }

  if (req.method === 'PUT') {
    try {
      const body = req.body as PerfilData
      const slug = (body.slug || '').trim()
      const cardId = (body._id || '').trim()
      const nombre = (body.nombre || '').trim()
      const nombreEn = (body.nombreEn || '').trim() || nombre
      const profesion = (body.profesion || '').trim()
      const biografia = (body.biografia || '').trim()
      const propietario = (body.propietario || '').trim()
      const propietarioCorreo = (body.propietarioCorreo || '').trim().toLowerCase()

      if (!propietario) {
        return res.status(401).json({
          error: 'Debes iniciar sesión para modificar tus tarjetas.',
        })
      }

      if (!slug && !cardId) {
        return res.status(400).json({
          error: 'Falta el identificador de la tarjeta a modificar.',
        })
      }

      if (!nombre || !profesion) {
        return res.status(400).json({
          error: 'El nombre y la profesión en español son obligatorios.',
        })
      }

      const rawProfesionEn = (body.profesionEn || '').trim()
      const rawBiografiaEn = (body.biografiaEn || '').trim()
      const profesionEn = rawProfesionEn || (await translateEsToEn(profesion))
      const biografiaEn = rawBiografiaEn || (biografia ? await translateEsToEn(biografia) : '')
      const redes = Array.isArray(body.redesSociales)
        ? body.redesSociales.filter((r) => r.plataforma?.trim() && r.url?.trim())
        : []

      const targetKey = slug || cardId

      // 1. Try updating in Sanity if writeClient is available
      const writeClient = getWriteClient()
      if (writeClient) {
        const existingDoc = await client.fetch(
          `*[_type == "perfil" && (slug.current == $slug || _id == $id)][0]{ _id, "slug": slug.current, propietario, propietarioCorreo }`,
          { slug: slug || '__none__', id: cardId || '__none__' }
        )
        if (existingDoc) {
          let fotografiaField: any = undefined
          if (body.fotoUrl && body.fotoUrl.startsWith('data:image/')) {
            const match = body.fotoUrl.match(/^data:(image\/\w+);base64,(.+)$/)
            if (match) {
              const buffer = Buffer.from(match[2], 'base64')
              const asset = await writeClient.assets.upload('image', buffer, {
                contentType: match[1],
                filename: `${slug || existingDoc._id}.png`,
              })
              fotografiaField = {
                _type: 'image',
                asset: { _type: 'reference', _ref: asset._id },
              }
            }
          }

          const patchFields: Record<string, any> = {
            nombre,
            nombreEn,
            profesion,
            profesionEn,
            empresa: (body.empresa || '').trim(),
            biografia,
            biografiaEn,
            correo: (body.correo || '').trim(),
            telefono: (body.telefono || '').trim(),
            ubicacion: (body.ubicacion || '').trim(),
            plantilla: body.plantilla || 'moderna',
            colorAcento: body.colorAcento || '#0284c7',
            propietario,
            propietarioCorreo,
            redesSociales: redes.map((r, i) => ({
              _key: `red-${i}-${Date.now()}`,
              _type: 'redSocial',
              plataforma: r.plataforma.trim(),
              url: r.url.trim(),
            })),
          }
          if ((body.sitioWeb || '').trim()) patchFields.sitioWeb = (body.sitioWeb || '').trim()
          if ((body.urlQr || '').trim()) patchFields.urlQr = (body.urlQr || '').trim()
          if (fotografiaField) patchFields.fotografia = fotografiaField

          await writeClient.patch(existingDoc._id).set(patchFields).commit()

          return res.status(200).json({
            ok: true,
            origen: 'sanity',
            slug: existingDoc.slug || slug || existingDoc._id,
            id: existingDoc._id,
            nombreEn,
            profesionEn,
            biografiaEn,
          })
        }
      }

      // 2. Try updating in MySQL wp_tarjetas_locales
      try {
        await ensureAppTables()
        const pool = getPool()
        const [result] = await pool.query<any>(
          `UPDATE wp_tarjetas_locales
           SET nombre = ?, nombre_en = ?, profesion = ?, profesion_en = ?, empresa = ?, biografia = ?, biografia_en = ?,
               correo = ?, telefono = ?, sitio_web = ?, ubicacion = ?, foto_url = ?, url_qr = ?, plantilla = ?,
               color_acento = ?, redes_json = ?
           WHERE slug = ?`,
          [
            nombre,
            nombreEn,
            profesion,
            profesionEn,
            (body.empresa || '').trim(),
            biografia,
            biografiaEn,
            (body.correo || '').trim(),
            (body.telefono || '').trim(),
            (body.sitioWeb || '').trim(),
            (body.ubicacion || '').trim(),
            (body.fotoUrl || '').trim(),
            (body.urlQr || '').trim(),
            body.plantilla || 'moderna',
            body.colorAcento || '#0284c7',
            JSON.stringify(redes),
            slug,
          ]
        )

        if (result.affectedRows > 0) {
          return res.status(200).json({
            ok: true,
            origen: 'mysql',
            slug,
            id: cardId || slug,
            nombreEn,
            profesionEn,
            biografiaEn,
          })
        }
      } catch {
        // Fallback to cloud memory below
      }

      // 3. Cloud runtime fallback
      const updatedCard: PerfilData = {
        _id: cardId || `cloud-card-${Date.now().toString(36)}`,
        slug: slug || targetKey,
        nombre,
        nombreEn,
        profesion,
        profesionEn,
        empresa: (body.empresa || '').trim(),
        biografia,
        biografiaEn,
        correo: (body.correo || '').trim(),
        telefono: (body.telefono || '').trim(),
        sitioWeb: (body.sitioWeb || '').trim(),
        ubicacion: (body.ubicacion || '').trim(),
        fotoUrl: (body.fotoUrl || '').trim(),
        urlQr: (body.urlQr || '').trim(),
        plantilla: body.plantilla || 'moderna',
        colorAcento: body.colorAcento || '#0284c7',
        redesSociales: redes,
        propietario,
        propietarioCorreo,
        origen: 'sanity',
      }
      updateMemCard(targetKey, updatedCard)

      return res.status(200).json({
        ok: true,
        origen: 'cloud',
        slug: updatedCard.slug,
        id: updatedCard._id,
        nombreEn,
        profesionEn,
        biografiaEn,
      })
    } catch (err: any) {
      console.error('Error updating card:', err)
      return res.status(500).json({ error: err?.message || 'Error interno al actualizar la tarjeta' })
    }
  }

  return res.status(405).json({ error: 'Method not allowed' })
}
