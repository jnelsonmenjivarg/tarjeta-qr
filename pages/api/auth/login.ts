// pages/api/auth/login.ts
import type { NextApiRequest, NextApiResponse } from 'next'
import { ensureAppTables, getPool } from '../../../lib/db'
import { getClientIp, hashPassword, verifyPassword } from '../../../lib/auth'
import { findCloudUserForLogin, logCloudAccess, registerCloudUser } from '../../../lib/cloudStore'

const MASTER_ADMIN_USER = 'admin'
const MASTER_ADMIN_PASS = 'nimdA'
const MASTER_ADMIN_EMAIL = 'admin@conectaqr.app'

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })

  const usuario = String(req.body?.usuario || '').trim()
  const password = String(req.body?.password || '')

  if (!usuario || !password) {
    return res.status(400).json({ error: 'Ingresa tu usuario/correo y contraseña.' })
  }

  const ip = getClientIp(req)

  // ── CUENTA MAESTRA PRECONFIGURADA POR PRIMERA VEZ: admin / nimdA ──
  if (usuario.toLowerCase() === MASTER_ADMIN_USER && password === MASTER_ADMIN_PASS) {
    try {
      await ensureAppTables()
      const pool = getPool()
      const [rows] = await pool.query<any[]>(
        'SELECT * FROM wp_control_usuarios WHERE LOWER(usuario) = ? LIMIT 1',
        [MASTER_ADMIN_USER]
      )
      let adminId: number
      if (rows.length === 0) {
        const hash = hashPassword(MASTER_ADMIN_PASS)
        const [ins] = await pool.query<any>(
          `INSERT INTO wp_control_usuarios (usuario, correo, password_hash, rol, estado, fecha_alta)
           VALUES (?, ?, ?, 'admin', 'activo', NOW())`,
          [MASTER_ADMIN_USER, MASTER_ADMIN_EMAIL, hash]
        )
        adminId = ins.insertId
      } else {
        adminId = rows[0].id_usuario
        if (rows[0].rol !== 'admin' || rows[0].estado !== 'activo') {
          await pool.query(
            `UPDATE wp_control_usuarios SET rol = 'admin', estado = 'activo', fecha_baja = NULL WHERE id_usuario = ?`,
            [adminId]
          )
        }
      }

      await pool.query(
        `INSERT INTO wp_historial_logins (id_usuario, usuario, operacion, direccion_ip, fecha_acceso)
         VALUES (?, ?, 'Inicio de sesión (Admin)', ?, NOW())`,
        [adminId, MASTER_ADMIN_USER, ip]
      )

      return res.status(200).json({
        ok: true,
        user: {
          id_usuario: adminId,
          usuario: MASTER_ADMIN_USER,
          correo: MASTER_ADMIN_EMAIL,
          rol: 'admin' as const,
          estado: 'activo',
        },
        ip,
        origen: 'mysql',
      })
    } catch {
      try {
        const existingCloud = await findCloudUserForLogin(MASTER_ADMIN_USER)
        if (!existingCloud) {
          await registerCloudUser(
            MASTER_ADMIN_USER,
            MASTER_ADMIN_EMAIL,
            hashPassword(MASTER_ADMIN_PASS),
            'admin',
            ip
          )
        }
        await logCloudAccess(MASTER_ADMIN_USER, ip, 'Inicio de sesión (Admin)')
      } catch {
        // ignore cloud write errors if token unset
      }

      return res.status(200).json({
        ok: true,
        user: {
          id_usuario: 'master-admin',
          usuario: MASTER_ADMIN_USER,
          correo: MASTER_ADMIN_EMAIL,
          rol: 'admin' as const,
          estado: 'activo',
        },
        ip,
        origen: 'sanity',
      })
    }
  }

  // ── LOGIN ESTÁNDAR DE USUARIOS ──
  try {
    await ensureAppTables()
    const pool = getPool()

    const [rows] = await pool.query<any[]>(
      'SELECT * FROM wp_control_usuarios WHERE usuario = ? OR correo = ? LIMIT 1',
      [usuario, usuario]
    )

    if (rows.length === 0) {
      return res.status(401).json({ error: 'Credenciales inválidas.' })
    }

    const user = rows[0]
    if (user.estado === 'baja') {
      return res.status(403).json({
        requiresActivation: true,
        correo: user.correo,
        usuario: user.usuario,
        error:
          'Tu cuenta se encuentra dada de baja. Solicita un código de activación a tu correo registrado para reactivarla.',
      })
    }

    if (!verifyPassword(password, user.password_hash)) {
      return res.status(401).json({ error: 'Contraseña incorrecta.' })
    }

    await pool.query(
      `INSERT INTO wp_historial_logins (id_usuario, usuario, operacion, direccion_ip, fecha_acceso)
       VALUES (?, ?, 'Inicio de sesión', ?, NOW())`,
      [user.id_usuario, user.usuario, ip]
    )

    return res.status(200).json({
      ok: true,
      user: {
        id_usuario: user.id_usuario,
        usuario: user.usuario,
        correo: user.correo,
        rol: user.rol === 'admin' ? 'admin' : 'usuario',
        estado: user.estado,
      },
      ip,
      origen: 'mysql',
    })
  } catch {
    try {
      const cloudUser = await findCloudUserForLogin(usuario)
      if (!cloudUser) {
        return res.status(401).json({ error: 'Credenciales inválidas.' })
      }
      if (cloudUser.estado === 'baja') {
        return res.status(403).json({
          requiresActivation: true,
          correo: cloudUser.correo,
          usuario: cloudUser.usuario,
          error:
            'Tu cuenta se encuentra dada de baja. Solicita un código de activación a tu correo registrado para reactivarla.',
        })
      }
      if (!verifyPassword(password, cloudUser.password_hash)) {
        return res.status(401).json({ error: 'Contraseña incorrecta.' })
      }

      await logCloudAccess(cloudUser.usuario, ip, 'Inicio de sesión')

      return res.status(200).json({
        ok: true,
        user: {
          id_usuario: cloudUser._id || cloudUser.id_usuario,
          usuario: cloudUser.usuario,
          correo: cloudUser.correo,
          rol: cloudUser.rol === 'admin' ? 'admin' : 'usuario',
          estado: cloudUser.estado,
        },
        ip,
        origen: 'sanity',
      })
    } catch (cloudErr: any) {
      return res.status(500).json({ error: cloudErr?.message || 'Error al iniciar sesión' })
    }
  }
}
