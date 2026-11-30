// pages/api/contacto.ts
import type { NextApiRequest, NextApiResponse } from 'next'
import { ensureAppTables, getPool } from '../../lib/db'

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })

  const { nombre, correo, asunto, mensaje, idioma, website } = req.body || {}

  // Honeypot anti-spam check (replaces Akismet for React forms)
  if (website) {
    return res.status(200).json({ ok: true })
  }

  if (!nombre?.trim() || !correo?.trim() || !mensaje?.trim()) {
    return res.status(400).json({ error: 'Nombre, correo y mensaje son obligatorios.' })
  }

  try {
    await ensureAppTables()
    const pool = getPool()
    await pool.query(
      `INSERT INTO wp_mensajes_contacto (nombre, correo, asunto, mensaje, idioma)
       VALUES (?, ?, ?, ?, ?)`,
      [
        String(nombre).trim(),
        String(correo).trim(),
        String(asunto || 'Soporte ConectaQR').trim(),
        String(mensaje).trim(),
        idioma === 'en' ? 'en' : 'es',
      ]
    )
    return res.status(201).json({ ok: true })
  } catch (err: any) {
    console.error('Contacto error:', err)
    return res.status(500).json({ error: err?.message || 'Error al guardar mensaje' })
  }
}
