// pages/api/admin/usuarios.ts
import type { NextApiRequest, NextApiResponse } from 'next'
import { ensureAppTables, getPool } from '../../../lib/db'
import { fetchCloudAdminData, toggleCloudUserEstado } from '../../../lib/cloudStore'

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  // 1. Try local/configured MySQL first
  try {
    await ensureAppTables()
    const pool = getPool()

    if (req.method === 'GET') {
      const [usuarios] = await pool.query<any[]>(
        'SELECT id_usuario, usuario, correo, estado, fecha_alta, fecha_baja FROM wp_control_usuarios ORDER BY id_usuario DESC'
      )
      const [logins] = await pool.query<any[]>(
        'SELECT id_log, id_usuario, usuario, direccion_ip, fecha_acceso FROM wp_historial_logins ORDER BY id_log DESC LIMIT 30'
      )
      return res.status(200).json({ usuarios, logins, origen: 'mysql' })
    }

    if (req.method === 'PATCH') {
      const id = Number(req.body?.id_usuario)
      if (!id) return res.status(400).json({ error: 'id_usuario inválido' })

      const [rows] = await pool.query<any[]>(
        'SELECT estado FROM wp_control_usuarios WHERE id_usuario = ?',
        [id]
      )
      if (rows.length === 0) return res.status(404).json({ error: 'Usuario no encontrado' })

      const nuevoEstado = rows[0].estado === 'activo' ? 'baja' : 'activo'
      await pool.query(
        'UPDATE wp_control_usuarios SET estado = ?, fecha_baja = ? WHERE id_usuario = ?',
        [nuevoEstado, nuevoEstado === 'baja' ? new Date() : null, id]
      )

      return res.status(200).json({ ok: true, estado: nuevoEstado, origen: 'mysql' })
    }

    return res.status(405).json({ error: 'Method not allowed' })
  } catch (mysqlErr) {
    // 2. Automatic Cloud fallback (Sanity Cloud) when running on Vercel without MySQL
    try {
      if (req.method === 'GET') {
        const cloudData = await fetchCloudAdminData()
        return res.status(200).json({ ...cloudData, origen: 'sanity' })
      }

      if (req.method === 'PATCH') {
        const rawId = String(req.body?.id_usuario || '')
        if (!rawId) return res.status(400).json({ error: 'id_usuario inválido' })
        const nuevoEstado = await toggleCloudUserEstado(rawId)
        if (!nuevoEstado) {
          return res.status(400).json({
            error: 'Configura SANITY_API_TOKEN en Vercel para modificar estados en la nube.',
          })
        }
        return res.status(200).json({ ok: true, estado: nuevoEstado, origen: 'sanity' })
      }

      return res.status(405).json({ error: 'Method not allowed' })
    } catch (cloudErr: any) {
      console.error('Admin fallback error:', mysqlErr, cloudErr)
      return res.status(500).json({ error: cloudErr?.message || 'Error al consultar datos de usuarios' })
    }
  }
}
