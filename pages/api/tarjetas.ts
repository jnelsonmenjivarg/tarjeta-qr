// pages/api/tarjetas.ts
import type { NextApiRequest, NextApiResponse } from 'next'
import { client, getWriteClient } from '../../lib/sanity.client'
import { ALL_PERFILES_QUERY } from '../../lib/queries'
import { ensureAppTables, getPool } from '../../lib/db'
import { slugify } from '../../lib/auth'
import { addMemCard, getMemCards } from '../../lib/cloudStore'
import { PerfilData } from '../../lib/types'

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
        origen: 'mysql' as const,
      }
    })
  } catch (err) {
    console.error('MySQL fetch cards error:', err)
  }

  return [...getMemCards(), ...mysqlCards, ...sanityCards]
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'GET') {
    const cards = await fetchAllCards()
    return res.status(200).json({ cards })
  }

  if (req.method === 'POST') {
    try {
      const body = req.body as PerfilData
      const nombre = (body.nombre || '').trim()
      const profesion = (body.profesion || '').trim()

      if (!nombre || !profesion) {
        return res.status(400).json({
          error: 'El nombre y la profesión en español son obligatorios.',
        })
      }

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
          slug: { _type: 'slug', current: uniqueSlug },
          profesion,
          profesionEn: (body.profesionEn || '').trim(),
          empresa: (body.empresa || '').trim(),
          biografia: (body.biografia || '').trim(),
          biografiaEn: (body.biografiaEn || '').trim(),
          correo: (body.correo || '').trim(),
          telefono: (body.telefono || '').trim(),
          sitioWeb: (body.sitioWeb || '').trim() || undefined,
          ubicacion: (body.ubicacion || '').trim(),
          urlQr: (body.urlQr || '').trim() || undefined,
          plantilla: body.plantilla || 'moderna',
          colorAcento: body.colorAcento || '#0284c7',
          destacado: true,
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
        })
      }

      // Fallback / Local persistence in MySQL tarjetas_qr when SANITY_API_TOKEN is not set
      try {
        await ensureAppTables()
        const pool = getPool()
        const [result] = await pool.query<any>(
          `INSERT INTO wp_tarjetas_locales
            (slug, nombre, profesion, profesion_en, empresa, biografia, biografia_en, correo, telefono, sitio_web, ubicacion, foto_url, url_qr, plantilla, color_acento, redes_json)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            uniqueSlug,
            nombre,
            profesion,
            (body.profesionEn || '').trim(),
            (body.empresa || '').trim(),
            (body.biografia || '').trim(),
            (body.biografiaEn || '').trim(),
            (body.correo || '').trim(),
            (body.telefono || '').trim(),
            (body.sitioWeb || '').trim(),
            (body.ubicacion || '').trim(),
            (body.fotoUrl || '').trim(),
            (body.urlQr || '').trim(),
            body.plantilla || 'moderna',
            body.colorAcento || '#0284c7',
            JSON.stringify(redes),
          ]
        )

        return res.status(201).json({
          ok: true,
          origen: 'mysql',
          slug: uniqueSlug,
          id: result.insertId,
        })
      } catch {
        // Cloud runtime fallback when neither SANITY_API_TOKEN nor MySQL is configured
        const memId = `cloud-card-${Date.now().toString(36)}`
        addMemCard({
          _id: memId,
          slug: uniqueSlug,
          nombre,
          profesion,
          profesionEn: (body.profesionEn || '').trim(),
          empresa: (body.empresa || '').trim(),
          biografia: (body.biografia || '').trim(),
          biografiaEn: (body.biografiaEn || '').trim(),
          correo: (body.correo || '').trim(),
          telefono: (body.telefono || '').trim(),
          sitioWeb: (body.sitioWeb || '').trim(),
          ubicacion: (body.ubicacion || '').trim(),
          fotoUrl: (body.fotoUrl || '').trim(),
          urlQr: (body.urlQr || '').trim(),
          plantilla: body.plantilla || 'moderna',
          colorAcento: body.colorAcento || '#0284c7',
          redesSociales: redes,
          origen: 'sanity',
        })
        return res.status(201).json({
          ok: true,
          origen: 'cloud',
          slug: uniqueSlug,
          id: memId,
        })
      }
    } catch (err: any) {
      console.error('Error creating card:', err)
      return res.status(500).json({ error: err?.message || 'Error interno al guardar la tarjeta' })
    }
  }

  return res.status(405).json({ error: 'Method not allowed' })
}
