// pages/api/admin/usuarios.ts
import type { NextApiRequest, NextApiResponse } from 'next'
import { ensureAppTables, getPool } from '../../../lib/db'
import { getClientIp } from '../../../lib/auth'
import {
  clearCloudAdminData,
  fetchCloudAdminData,
  logCloudAccess,
  RolUsuario,
  setCloudUserEstado,
  updateCloudUserRol,
} from '../../../lib/cloudStore'

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const actorUsuario = String(req.body?.actorUsuario || req.query?.actorUsuario || '').trim()
  const actorRol = String(req.body?.actorRol || req.query?.actorRol || 'usuario') as RolUsuario
  const ip = getClientIp(req)

  try {
    await ensureAppTables()
    const pool = getPool()

    if (req.method === 'GET') {
      if (actorRol === 'admin') {
        const [usuarios] = await pool.query<any[]>(
          'SELECT id_usuario, usuario, correo, rol, estado, fecha_alta, fecha_baja FROM wp_control_usuarios ORDER BY id_usuario DESC'
        )
        const [logins] = await pool.query<any[]>(
          'SELECT id_log, id_usuario, usuario, operacion, direccion_ip, fecha_acceso FROM wp_historial_logins ORDER BY id_log DESC LIMIT 60'
        )
        return res.status(200).json({ usuarios, logins, origen: 'mysql' })
      }

      if (!actorUsuario) {
        return res.status(200).json({ usuarios: [], logins: [], origen: 'mysql' })
      }

      const [usuarios] = await pool.query<any[]>(
        'SELECT id_usuario, usuario, correo, rol, estado, fecha_alta, fecha_baja FROM wp_control_usuarios WHERE LOWER(usuario) = LOWER(?)',
        [actorUsuario]
      )
      const [logins] = await pool.query<any[]>(
        'SELECT id_log, id_usuario, usuario, operacion, direccion_ip, fecha_acceso FROM wp_historial_logins WHERE LOWER(usuario) = LOWER(?) ORDER BY id_log DESC LIMIT 60',
        [actorUsuario]
      )
      return res.status(200).json({ usuarios, logins, origen: 'mysql' })
    }

    if (req.method === 'PATCH') {
      const action = String(req.body?.action || 'toggleEstado')
      const id = Number(req.body?.id_usuario)
      const targetUser = String(req.body?.targetUsuario || '').trim()

      if (action === 'changeRole') {
        if (actorRol !== 'admin') {
          return res.status(403).json({
            error: 'Solo un usuario con rol Administrador puede cambiar roles.',
          })
        }
        const nuevoRol: RolUsuario = req.body?.rol === 'admin' ? 'admin' : 'usuario'
        await pool.query(
          'UPDATE wp_control_usuarios SET rol = ? WHERE id_usuario = ? OR LOWER(usuario) = LOWER(?)',
          [nuevoRol, id || 0, targetUser]
        )
        const etiquetaRol = nuevoRol === 'admin' ? 'Administrador' : 'Usuario'
        await pool.query(
          `INSERT INTO wp_historial_logins (id_usuario, usuario, operacion, direccion_ip, fecha_acceso)
           VALUES (?, ?, ?, ?, NOW())`,
          [id || 0, targetUser || actorUsuario, `Cambio de rol a ${etiquetaRol}`, ip]
        )
        return res.status(200).json({ ok: true, rol: nuevoRol, ip })
      }

      const [rows] = await pool.query<any[]>(
        'SELECT id_usuario, usuario, estado FROM wp_control_usuarios WHERE id_usuario = ? OR usuario = ? LIMIT 1',
        [id || 0, targetUser]
      )
      if (rows.length === 0) return res.status(404).json({ error: 'Usuario no encontrado' })

      const target = rows[0]
      const isSelf = actorUsuario.toLowerCase() === String(target.usuario).toLowerCase()

      if (actorRol !== 'admin' && !isSelf) {
        return res.status(403).json({
          error: 'Cada usuario únicamente puede inactivar su propia cuenta.',
        })
      }

      if (actorRol !== 'admin' && target.estado === 'baja') {
        return res.status(403).json({
          error: 'Para reactivar tu cuenta debes usar el Formulario de Activación por código de correo.',
        })
      }

      const nuevoEstado =
        req.body?.forceEstado === 'baja'
          ? 'baja'
          : target.estado === 'activo'
          ? 'baja'
          : 'activo'

      await pool.query(
        'UPDATE wp_control_usuarios SET estado = ?, fecha_baja = ? WHERE id_usuario = ?',
        [nuevoEstado, nuevoEstado === 'baja' ? new Date() : null, target.id_usuario]
      )

      const opDesc =
        nuevoEstado === 'baja'
          ? isSelf
            ? 'Baja solicitada por el usuario'
            : 'Baja forzada por Administrador'
          : 'Reactivación por Administrador'

      await pool.query(
        `INSERT INTO wp_historial_logins (id_usuario, usuario, operacion, direccion_ip, fecha_acceso)
         VALUES (?, ?, ?, ?, NOW())`,
        [target.id_usuario, target.usuario, opDesc, ip]
      )

      return res.status(200).json({ ok: true, estado: nuevoEstado, ip, operacion: opDesc, origen: 'mysql' })
    }

    if (req.method === 'DELETE') {
      if (actorRol !== 'admin') {
        return res.status(403).json({
          error: 'Acceso denegado: solo el rol Administrador puede limpiar la tabla de usuarios.',
        })
      }
      await pool.query('SET FOREIGN_KEY_CHECKS = 0')
      await pool.query('TRUNCATE TABLE wp_historial_logins')
      await pool.query('TRUNCATE TABLE wp_control_usuarios')
      await pool.query('SET FOREIGN_KEY_CHECKS = 1')
      await clearCloudAdminData()
      return res.status(200).json({ ok: true, cleared: true })
    }

    return res.status(405).json({ error: 'Method not allowed' })
  } catch (mysqlErr) {
    try {
      if (req.method === 'GET') {
        const cloudData = await fetchCloudAdminData()
        if (actorRol === 'admin') {
          return res.status(200).json({ ...cloudData, origen: 'sanity' })
        }
        if (!actorUsuario) {
          return res.status(200).json({ usuarios: [], logins: [], origen: 'sanity' })
        }
        const lowerActor = actorUsuario.toLowerCase()
        return res.status(200).json({
          usuarios: cloudData.usuarios.filter((u) => u.usuario.toLowerCase() === lowerActor),
          logins: cloudData.logins.filter((l) => l.usuario.toLowerCase() === lowerActor),
          origen: 'sanity',
        })
      }

      if (req.method === 'PATCH') {
        const action = String(req.body?.action || 'toggleEstado')
        const rawId = String(req.body?.id_usuario || req.body?.targetUsuario || '')

        if (action === 'changeRole') {
          if (actorRol !== 'admin') {
            return res.status(403).json({
              error: 'Solo un usuario con rol Administrador puede cambiar roles.',
            })
          }
          const nuevoRol: RolUsuario = req.body?.rol === 'admin' ? 'admin' : 'usuario'
          const targetUsuario = String(req.body?.targetUsuario || '')
          await updateCloudUserRol(rawId || targetUsuario, nuevoRol)
          const etiquetaRol = nuevoRol === 'admin' ? 'Administrador' : 'Usuario'
          if (targetUsuario) {
            await logCloudAccess(targetUsuario, ip, `Cambio de rol a ${etiquetaRol}`)
          }
          return res.status(200).json({ ok: true, rol: nuevoRol, ip, origen: 'sanity' })
        }

        const targetUsuario = String(req.body?.targetUsuario || '')
        const isSelf =
          actorUsuario && targetUsuario && actorUsuario.toLowerCase() === targetUsuario.toLowerCase()

        if (actorRol !== 'admin' && !isSelf) {
          return res.status(403).json({
            error: 'Cada usuario únicamente puede inactivar su propia cuenta.',
          })
        }

        const nuevoEstado: 'activo' | 'baja' =
          req.body?.forceEstado === 'baja' || actorRol !== 'admin'
            ? 'baja'
            : req.body?.nuevoEstado === 'activo'
            ? 'activo'
            : 'baja'

        await setCloudUserEstado(rawId || targetUsuario, nuevoEstado)

        const opDesc =
          nuevoEstado === 'baja'
            ? isSelf
              ? 'Baja solicitada por el usuario'
              : 'Baja forzada por Administrador'
            : 'Reactivación por Administrador'

        if (targetUsuario) {
          await logCloudAccess(targetUsuario, ip, opDesc)
        }

        return res.status(200).json({ ok: true, estado: nuevoEstado, ip, operacion: opDesc, origen: 'sanity' })
      }

      if (req.method === 'DELETE') {
        if (actorRol !== 'admin') {
          return res.status(403).json({
            error: 'Acceso denegado: solo el rol Administrador puede limpiar la tabla de usuarios.',
          })
        }
        await clearCloudAdminData()
        return res.status(200).json({ ok: true, cleared: true })
      }

      return res.status(405).json({ error: 'Method not allowed' })
    } catch (cloudErr: any) {
      console.error('Admin fallback error:', mysqlErr, cloudErr)
      return res.status(500).json({ error: cloudErr?.message || 'Error al consultar datos de usuarios' })
    }
  }
}
