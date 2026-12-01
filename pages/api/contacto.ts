// pages/api/contacto.ts
import type { NextApiRequest, NextApiResponse } from 'next'
import { ensureAppTables, getPool } from '../../lib/db'
import { saveCloudContactMessage } from '../../lib/cloudStore'

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })

  const { nombre, correo, asunto, mensaje, idioma, website } = req.body || {}

  if (website) {
    return res.status(200).json({ ok: true })
  }

  if (!nombre?.trim() || !correo?.trim() || !mensaje?.trim()) {
    return res.status(400).json({ error: 'Nombre, correo y mensaje son obligatorios.' })
  }

  const cleanPayload = {
    nombre: String(nombre).trim(),
    correo: String(correo).trim(),
    asunto: String(asunto || 'Soporte ConectaQR').trim(),
    mensaje: String(mensaje).trim(),
    idioma: idioma === 'en' ? 'en' : 'es',
  }

  try {
    await ensureAppTables()
    const pool = getPool()
    await pool.query(
      `INSERT INTO wp_mensajes_contacto (nombre, correo, asunto, mensaje, idioma)
       VALUES (?, ?, ?, ?, ?)`,
      [
        cleanPayload.nombre,
        cleanPayload.correo,
        cleanPayload.asunto,
        cleanPayload.mensaje,
        cleanPayload.idioma,
      ]
    )
    return res.status(201).json({ ok: true, origen: 'mysql' })
  } catch {
    try {
      await saveCloudContactMessage(cleanPayload)
      return res.status(201).json({ ok: true, origen: 'sanity' })
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Error al guardar mensaje' })
    }
  }
}
