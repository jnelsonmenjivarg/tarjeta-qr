// pages/admin.tsx
import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/router'
import Layout from '../components/Layout'
import { useLanguage } from '../lib/i18n'
import {
  ActiveSessionUser,
  clearActiveSession,
  clearLocalUsersAndLoginsDb,
  getActiveSession,
  getLocalLoginsDb,
  getLocalUsersDb,
  RolUsuario,
  saveLocalLoginRecord,
  saveLocalUserRecord,
  updateLocalUserRole,
  updateLocalUserStatus,
} from '../lib/session'

interface UsuarioRow {
  id_usuario: number | string
  usuario: string
  correo: string
  rol?: RolUsuario
  estado: 'activo' | 'baja'
  fecha_alta: string
  fecha_baja: string | null
}

interface LoginRow {
  id_log: number | string
  usuario: string
  direccion_ip: string
  fecha_acceso: string
}

export default function AdminMysqlPage() {
  const { lang, t } = useLanguage()
  const router = useRouter()
  const [activeUser, setActiveUser] = useState<ActiveSessionUser | null>(null)
  const [usuarios, setUsuarios] = useState<UsuarioRow[]>([])
  const [logins, setLogins] = useState<LoginRow[]>([])
  const [errorMsg, setErrorMsg] = useState('')
  const [infoMsg, setInfoMsg] = useState('')
  const [loading, setLoading] = useState(true)

  const mergeUsers = (apiUsers: UsuarioRow[], localUsers: UsuarioRow[]): UsuarioRow[] => {
    const seen = new Set<string>()
    const out: UsuarioRow[] = []
    // Prefer localUsers state for recent status/role changes in serverless environments
    for (const u of [...localUsers, ...apiUsers]) {
      const key = (u.usuario || '').toLowerCase()
      if (!seen.has(key)) {
        seen.add(key)
        out.push({
          ...u,
          rol: u.rol === 'admin' ? 'admin' : 'usuario',
        })
      }
    }
    return out
  }

  const mergeLogins = (apiLogins: LoginRow[], localLogins: LoginRow[]): LoginRow[] => {
    const seen = new Set<string>()
    const out: LoginRow[] = []
    for (const l of [...localLogins, ...apiLogins]) {
      const key = `${l.usuario}-${l.fecha_acceso?.slice(0, 16)}`
      if (!seen.has(key)) {
        seen.add(key)
        out.push(l)
      }
    }
    return out.slice(0, 30)
  }

  const loadData = async () => {
    setLoading(true)
    setErrorMsg('')

    const session = getActiveSession()
    setActiveUser(session)

    if (session?.usuario) {
      const currentUsers = getLocalUsersDb()
      if (!currentUsers.some((u) => u.usuario.toLowerCase() === session.usuario.toLowerCase())) {
        saveLocalUserRecord({
          id_usuario: session.id_usuario || 1,
          usuario: session.usuario,
          correo: session.correo,
          rol: session.rol || 'usuario',
          estado: session.estado === 'baja' ? 'baja' : 'activo',
          fecha_alta: new Date(session.authenticatedAt || Date.now()).toISOString(),
          fecha_baja: null,
        })
      }
      const currentLogs = getLocalLoginsDb()
      if (!currentLogs.some((l) => l.usuario.toLowerCase() === session.usuario.toLowerCase())) {
        saveLocalLoginRecord(session.usuario, session.ip || 'Sesión activa')
      }
    }

    const localUsers = getLocalUsersDb()
    const localLogs = getLocalLoginsDb()

    try {
      const res = await fetch('/api/admin/usuarios')
      const data = await res.json()
      if (!res.ok) {
        setUsuarios(localUsers)
        setLogins(localLogs)
      } else {
        setUsuarios(mergeUsers(data.usuarios || [], localUsers))
        setLogins(mergeLogins(data.logins || [], localLogs))
      }
    } catch {
      setUsuarios(localUsers)
      setLogins(localLogs)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
    window.addEventListener('conectaqr-auth-change', loadData)
    return () => window.removeEventListener('conectaqr-auth-change', loadData)
  }, [])

  const isAdmin = activeUser?.rol === 'admin'

  const handleSelfOrAdminBaja = async (target: UsuarioRow) => {
    if (!activeUser) return
    const isSelf = activeUser.usuario.toLowerCase() === target.usuario.toLowerCase()

    if (!isAdmin && !isSelf) {
      setErrorMsg(
        lang === 'en'
          ? 'Each user can only deactivate their own account.'
          : 'Cada usuario únicamente puede darse de baja a sí mismo.'
      )
      return
    }

    if (target.estado === 'activo') {
      const confirmMsg = isSelf
        ? lang === 'en'
          ? 'Are you sure you want to deactivate your account? To sign up / return again, you will need the Activation Form with a code sent to your email.'
          : '¿Seguro que deseas darte de baja? Si deseas volver después, deberás usar el Formulario de Activación enviando un código a tu correo registrado.'
        : lang === 'en'
        ? `Deactivate user ${target.usuario}?`
        : `¿Dar de baja al usuario ${target.usuario}?`
      if (!window.confirm(confirmMsg)) return

      updateLocalUserStatus(target.correo, 'baja')
      updateLocalUserStatus(target.usuario, 'baja')

      try {
        await fetch('/api/admin/usuarios', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id_usuario: target.id_usuario,
            targetUsuario: target.usuario,
            actorUsuario: activeUser.usuario,
            actorRol: activeUser.rol,
            forceEstado: 'baja',
          }),
        })
      } catch {
        // ignore
      }

      if (isSelf) {
        clearActiveSession()
        await router.push('/acceso')
        return
      }
      loadData()
      return
    }

    // Reactivating from Admin table: ONLY admin can force-activate; users must use email code
    if (!isAdmin) {
      await router.push('/acceso')
      return
    }

    updateLocalUserStatus(target.correo, 'activo')
    updateLocalUserStatus(target.usuario, 'activo')
    try {
      await fetch('/api/admin/usuarios', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id_usuario: target.id_usuario,
          targetUsuario: target.usuario,
          actorUsuario: activeUser.usuario,
          actorRol: 'admin',
          nuevoEstado: 'activo',
        }),
      })
    } catch {
      // ignore
    }
    loadData()
  }

  const handleChangeRole = async (target: UsuarioRow, newRole: RolUsuario) => {
    if (!isAdmin || !activeUser) return
    updateLocalUserRole(target.usuario, newRole)
    try {
      await fetch('/api/admin/usuarios', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'changeRole',
          id_usuario: target.id_usuario,
          rol: newRole,
          actorUsuario: activeUser.usuario,
          actorRol: activeUser.rol,
        }),
      })
    } catch {
      // ignore
    }
    loadData()
  }

  const handleAdminClearAll = async () => {
    if (!isAdmin || !activeUser) return
    const confirmText =
      lang === 'en'
        ? 'Administrator action: Are you sure you want to clear ALL users and login records completely?'
        : 'Acción de Administrador: ¿Seguro que deseas limpiar TODOS los usuarios e historial de accesos?'
    if (!window.confirm(confirmText)) return

    setErrorMsg('')
    setInfoMsg('')
    const res = await fetch('/api/admin/usuarios', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        actorUsuario: activeUser.usuario,
        actorRol: activeUser.rol,
      }),
    })
    if (res.ok) {
      clearLocalUsersAndLoginsDb()
      clearActiveSession()
      setUsuarios([])
      setLogins([])
      setInfoMsg(
        lang === 'en'
          ? 'All users and login records have been cleared by Administrator.'
          : 'Todos los usuarios y registros de acceso fueron limpiados por el Administrador.'
      )
    } else {
      const data = await res.json().catch(() => ({}))
      setErrorMsg(data.error || 'No autorizado.')
    }
  }

  return (
    <Layout title={t.seo.adminTitle} description={t.seo.adminDesc}>
      <div className="container" style={{ paddingTop: '36px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '20px' }}>
          <div>
            <h1 style={{ margin: '0 0 6px 0', fontSize: '28px' }}>{t.admin.title}</h1>
            <p style={{ margin: 0, color: '#475569', fontSize: '14px' }}>
              {activeUser
                ? lang === 'en'
                  ? `Active Role: ${isAdmin ? 'Administrator (Full Management)' : 'Standard User (Self-deactivation only)'}`
                  : `Rol activo: ${isAdmin ? 'Administrador (Control total y limpieza)' : 'Usuario estándar (Solo puede darse de baja a sí mismo)'}`
                : t.admin.subtitle}
            </p>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button type="button" onClick={loadData} className="btn btn-secondary">
              ↻ {t.admin.refresh}
            </button>
            {/* SOLO EL ADMINISTRADOR VE Y PUEDE USAR EL BOTÓN DE LIMPIAR USUARIOS */}
            {isAdmin && (
              <button
                type="button"
                onClick={handleAdminClearAll}
                className="btn"
                style={{ backgroundColor: '#dc2626', color: '#ffffff' }}
              >
                🗑️ {lang === 'en' ? 'Clear All Users (Admin)' : 'Limpiar tabla de usuarios (Admin)'}
              </button>
            )}
          </div>
        </div>

        {infoMsg && (
          <div className="card-box" style={{ backgroundColor: '#dcfce7', color: '#166534', marginBottom: '20px' }}>
            {infoMsg}
          </div>
        )}

        {errorMsg && (
          <div className="card-box" style={{ backgroundColor: '#fef2f2', color: '#991b1b', marginBottom: '20px' }}>
            {errorMsg}
          </div>
        )}

        <div className="card-box" style={{ marginBottom: '24px', overflowX: 'auto' }}>
          <h2 style={{ marginTop: 0, fontSize: '18px' }}>{t.admin.usersTitle}</h2>
          {loading ? (
            <p>{lang === 'en' ? 'Loading...' : 'Cargando...'}</p>
          ) : usuarios.length === 0 ? (
            <div style={{ color: '#64748b', fontSize: '14px' }}>
              <p style={{ margin: '0 0 12px 0' }}>
                {lang === 'en'
                  ? 'Users table is currently clean (0 users). The first user you register will become Administrator.'
                  : 'La tabla de usuarios está limpia (0 usuarios). El primer usuario que registres tendrá rol de Administrador.'}
              </p>
              <Link href="/acceso" className="btn btn-primary" style={{ padding: '7px 14px', fontSize: '13px' }}>
                🔐 {t.nav.auth}
              </Link>
            </div>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ textAlign: 'left', borderBottom: '2px solid #e2e8f0' }}>
                  <th style={{ padding: '10px' }}>ID</th>
                  <th style={{ padding: '10px' }}>{lang === 'en' ? 'User' : 'Usuario'}</th>
                  <th style={{ padding: '10px' }}>{lang === 'en' ? 'Email' : 'Correo'}</th>
                  <th style={{ padding: '10px' }}>{lang === 'en' ? 'Role' : 'Rol'}</th>
                  <th style={{ padding: '10px' }}>{lang === 'en' ? 'Status' : 'Estado'}</th>
                  <th style={{ padding: '10px' }}>{lang === 'en' ? 'Created At' : 'Fecha Alta'}</th>
                  <th style={{ padding: '10px' }}>{lang === 'en' ? 'Deactivated At' : 'Fecha Baja'}</th>
                  <th style={{ padding: '10px' }}>{lang === 'en' ? 'Action' : 'Acción'}</th>
                </tr>
              </thead>
              <tbody>
                {usuarios.map((u, idx) => {
                  const isSelf =
                    Boolean(activeUser) &&
                    activeUser!.usuario.toLowerCase() === u.usuario.toLowerCase()
                  const userRol: RolUsuario = u.rol === 'admin' ? 'admin' : 'usuario'

                  return (
                    <tr key={`${u.id_usuario}-${idx}`} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '10px' }}>{idx + 1}</td>
                      <td style={{ padding: '10px', fontWeight: 600 }}>
                        {u.usuario} {isSelf ? (lang === 'en' ? '(You)' : '(Tú)') : ''}
                      </td>
                      <td style={{ padding: '10px' }}>{u.correo}</td>
                      <td style={{ padding: '10px' }}>
                        {isAdmin ? (
                          <select
                            value={userRol}
                            onChange={(e) => handleChangeRole(u, e.target.value as RolUsuario)}
                            style={{
                              padding: '4px 8px',
                              borderRadius: '6px',
                              border: '1px solid #cbd5e1',
                              fontSize: '12px',
                              fontWeight: 600,
                            }}
                          >
                            <option value="admin">Administrador</option>
                            <option value="usuario">Usuario</option>
                          </select>
                        ) : (
                          <span
                            style={{
                              padding: '3px 9px',
                              borderRadius: '999px',
                              fontSize: '11px',
                              fontWeight: 700,
                              backgroundColor: userRol === 'admin' ? '#fef3c7' : '#e0f2fe',
                              color: userRol === 'admin' ? '#92400e' : '#0369a1',
                            }}
                          >
                            {userRol === 'admin' ? 'ADMIN' : lang === 'en' ? 'USER' : 'USUARIO'}
                          </span>
                        )}
                      </td>
                      <td style={{ padding: '10px' }}>
                        <span
                          style={{
                            padding: '3px 10px',
                            borderRadius: '999px',
                            fontSize: '11px',
                            fontWeight: 700,
                            backgroundColor: u.estado === 'activo' ? '#dcfce7' : '#fee2e2',
                            color: u.estado === 'activo' ? '#166534' : '#991b1b',
                          }}
                        >
                          {u.estado.toUpperCase()}
                        </span>
                      </td>
                      <td style={{ padding: '10px' }}>{u.fecha_alta ? new Date(u.fecha_alta).toLocaleString() : '-'}</td>
                      <td style={{ padding: '10px' }}>{u.fecha_baja ? new Date(u.fecha_baja).toLocaleString() : '-'}</td>
                      <td style={{ padding: '10px' }}>
                        {u.estado === 'activo' && (isSelf || isAdmin) ? (
                          <button
                            type="button"
                            onClick={() => handleSelfOrAdminBaja(u)}
                            className="btn btn-secondary"
                            style={{ padding: '5px 12px', fontSize: '12px', borderColor: '#fca5a5', color: '#b91c1c' }}
                          >
                            {isSelf
                              ? lang === 'en'
                                ? 'Deactivate My Account'
                                : 'Darme de baja'
                              : t.admin.toggleDeactivate}
                          </button>
                        ) : u.estado === 'baja' && isAdmin ? (
                          <button
                            type="button"
                            onClick={() => handleSelfOrAdminBaja(u)}
                            className="btn btn-secondary"
                            style={{ padding: '5px 12px', fontSize: '12px' }}
                          >
                            {t.admin.toggleActivate}
                          </button>
                        ) : u.estado === 'baja' ? (
                          <Link
                            href="/acceso"
                            style={{ fontSize: '12px', color: '#0284c7', fontWeight: 600 }}
                          >
                            {lang === 'en' ? 'Activate via Email Code' : 'Activar con código al correo'}
                          </Link>
                        ) : (
                          <span style={{ fontSize: '12px', color: '#94a3b8' }}>—</span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>

        <div className="card-box" style={{ overflowX: 'auto' }}>
          <h2 style={{ marginTop: 0, fontSize: '18px' }}>{t.admin.loginsTitle}</h2>
          {logins.length === 0 ? (
            <p style={{ color: '#64748b', fontSize: '14px' }}>
              {lang === 'en' ? 'No login records yet.' : 'Aún no hay accesos registrados.'}
            </p>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ textAlign: 'left', borderBottom: '2px solid #e2e8f0' }}>
                  <th style={{ padding: '10px' }}>ID Log</th>
                  <th style={{ padding: '10px' }}>{lang === 'en' ? 'User' : 'Usuario'}</th>
                  <th style={{ padding: '10px' }}>IP</th>
                  <th style={{ padding: '10px' }}>{lang === 'en' ? 'Access Date' : 'Fecha Acceso'}</th>
                </tr>
              </thead>
              <tbody>
                {logins.map((l, idx) => (
                  <tr key={`${l.id_log}-${idx}`} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '10px' }}>{idx + 1}</td>
                    <td style={{ padding: '10px', fontWeight: 600 }}>{l.usuario}</td>
                    <td style={{ padding: '10px', fontFamily: 'monospace' }}>{l.direccion_ip}</td>
                    <td style={{ padding: '10px' }}>{l.fecha_acceso ? new Date(l.fecha_acceso).toLocaleString() : '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </Layout>
  )
}
