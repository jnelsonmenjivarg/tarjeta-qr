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
  operacion?: string
  direccion_ip: string
  fecha_acceso: string
}

export default function AdminMysqlPage() {
  const { lang, t } = useLanguage()
  const router = useRouter()
  const [activeUser, setActiveUser] = useState<ActiveSessionUser | null>(null)
  const [authChecked, setAuthChecked] = useState(false)
  const [usuarios, setUsuarios] = useState<UsuarioRow[]>([])
  const [logins, setLogins] = useState<LoginRow[]>([])
  const [errorMsg, setErrorMsg] = useState('')
  const [infoMsg, setInfoMsg] = useState('')
  const [loading, setLoading] = useState(true)
  const [roleTargetUser, setRoleTargetUser] = useState('')
  const [roleValue, setRoleValue] = useState<RolUsuario>('usuario')

  const mergeUsers = (apiUsers: UsuarioRow[], localUsers: UsuarioRow[]): UsuarioRow[] => {
    const seen = new Set<string>()
    const out: UsuarioRow[] = []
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
      const op = l.operacion || 'Inicio de sesión'
      const key = `${l.usuario}-${op}-${l.fecha_acceso?.slice(0, 19)}`
      if (!seen.has(key)) {
        seen.add(key)
        out.push({ ...l, operacion: op })
      }
    }
    return out.sort(
      (a, b) => new Date(b.fecha_acceso).getTime() - new Date(a.fecha_acceso).getTime()
    )
  }

  const loadData = async () => {
    setLoading(true)
    setErrorMsg('')

    const session = getActiveSession()
    setActiveUser(session)
    setAuthChecked(true)

    if (!session) {
      setUsuarios([])
      setLogins([])
      setLoading(false)
      return
    }

    if (session.usuario) {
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
        saveLocalLoginRecord(session.usuario, session.ip || 'Sesión activa', 'Inicio de sesión')
      }
    }

    const isSessionAdmin = session.rol === 'admin'
    const lowerMe = session.usuario.toLowerCase()

    const allLocalUsers = getLocalUsersDb()
    const allLocalLogs = getLocalLoginsDb()

    const visibleLocalUsers = isSessionAdmin
      ? allLocalUsers
      : allLocalUsers.filter((u) => u.usuario.toLowerCase() === lowerMe)
    const visibleLocalLogs = isSessionAdmin
      ? allLocalLogs
      : allLocalLogs.filter((l) => l.usuario.toLowerCase() === lowerMe)

    try {
      const params = new URLSearchParams({
        actorUsuario: session.usuario,
        actorRol: session.rol,
      })
      const res = await fetch(`/api/admin/usuarios?${params.toString()}`)
      const data = await res.json()
      if (!res.ok) {
        setUsuarios(visibleLocalUsers)
        setLogins(visibleLocalLogs)
      } else {
        const mergedU = mergeUsers(data.usuarios || [], visibleLocalUsers)
        const mergedL = mergeLogins(data.logins || [], visibleLocalLogs)
        setUsuarios(
          isSessionAdmin ? mergedU : mergedU.filter((u) => u.usuario.toLowerCase() === lowerMe)
        )
        setLogins(
          isSessionAdmin ? mergedL : mergedL.filter((l) => l.usuario.toLowerCase() === lowerMe)
        )
      }
    } catch {
      setUsuarios(visibleLocalUsers)
      setLogins(visibleLocalLogs)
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

  const handleInactivarOrReactivar = async (target: UsuarioRow) => {
    if (!activeUser) return
    const isSelf = activeUser.usuario.toLowerCase() === target.usuario.toLowerCase()

    if (!isAdmin && !isSelf) {
      setErrorMsg(
        lang === 'en'
          ? 'Each user can only inactivate their own account.'
          : 'Cada usuario únicamente puede inactivar su propia cuenta.'
      )
      return
    }

    if (target.estado === 'activo') {
      const confirmMsg = isSelf
        ? lang === 'en'
          ? 'Are you sure you want to inactivate (deactivate) your account? To return later, you will need the Activation Form with a code sent to your email.'
          : '¿Seguro que deseas inactivar (dar de baja) tu cuenta? Para volver a activarla después deberás usar el Formulario de Activación con el código enviado a tu correo.'
        : lang === 'en'
        ? `Force deactivation of user ${target.usuario}?`
        : `¿Forzar la baja del usuario ${target.usuario}?`
      if (!window.confirm(confirmMsg)) return

      const opLabel = isSelf ? 'Baja solicitada por el usuario' : 'Baja forzada por Administrador'
      updateLocalUserStatus(target.correo, 'baja')
      updateLocalUserStatus(target.usuario, 'baja')

      let recordedIp = activeUser.ip || 'Web-Client'
      try {
        const res = await fetch('/api/admin/usuarios', {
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
        const d = await res.json().catch(() => ({}))
        if (d.ip) recordedIp = d.ip
      } catch {
        // ignore
      }

      saveLocalLoginRecord(target.usuario, recordedIp, opLabel)

      if (isSelf) {
        clearActiveSession()
        await router.push('/acceso')
        return
      }
      loadData()
      return
    }

    // Reactivating from Admin table: ONLY admin can force-activate; standard users use email code
    if (!isAdmin) {
      await router.push('/acceso')
      return
    }

    updateLocalUserStatus(target.correo, 'activo')
    updateLocalUserStatus(target.usuario, 'activo')
    let recordedIp = activeUser.ip || 'Web-Client'
    try {
      const res = await fetch('/api/admin/usuarios', {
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
      const d = await res.json().catch(() => ({}))
      if (d.ip) recordedIp = d.ip
    } catch {
      // ignore
    }
    saveLocalLoginRecord(target.usuario, recordedIp, 'Reactivación por Administrador')
    loadData()
  }

  const handleChangeRole = async (target: UsuarioRow, newRole: RolUsuario) => {
    if (!isAdmin || !activeUser) return
    setErrorMsg('')
    setInfoMsg('')
    updateLocalUserRole(target.usuario, newRole)
    let recordedIp = activeUser.ip || 'Web-Client'
    try {
      const res = await fetch('/api/admin/usuarios', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'changeRole',
          id_usuario: target.id_usuario,
          targetUsuario: target.usuario,
          rol: newRole,
          actorUsuario: activeUser.usuario,
          actorRol: activeUser.rol,
        }),
      })
      const d = await res.json().catch(() => ({}))
      if (d.ip) recordedIp = d.ip
    } catch {
      // ignore
    }
    const labelRol = newRole === 'admin' ? 'Administrador' : 'Usuario'
    saveLocalLoginRecord(target.usuario, recordedIp, `Cambio de rol a ${labelRol}`)
    setInfoMsg(
      lang === 'en'
        ? `Role for "${target.usuario}" updated to ${newRole === 'admin' ? 'Administrator' : 'User'}.`
        : `Rol de "${target.usuario}" actualizado a ${labelRol}.`
    )
    loadData()
  }

  const handleAssignRoleForm = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isAdmin) return
    const target = usuarios.find(
      (u) => u.usuario.toLowerCase() === roleTargetUser.toLowerCase()
    )
    if (!target) {
      setErrorMsg(
        lang === 'en' ? 'Select a valid user from the list.' : 'Selecciona un usuario de la lista.'
      )
      return
    }
    await handleChangeRole(target, roleValue)
  }

  const handleAdminClearAll = async () => {
    if (!isAdmin || !activeUser) return
    const confirmText =
      lang === 'en'
        ? 'Administrator action: Are you sure you want to clear ALL users and operation history completely?'
        : 'Acción de Administrador: ¿Seguro que deseas limpiar TODOS los usuarios y el historial completo?'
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
          ? 'All users and operation records have been cleared by Administrator.'
          : 'Todos los usuarios y el historial fueron limpiados por el Administrador.'
      )
    } else {
      const data = await res.json().catch(() => ({}))
      setErrorMsg(data.error || 'No autorizado.')
    }
  }

  const opBadgeStyle = (op?: string): React.CSSProperties => {
    const text = (op || '').toLowerCase()
    if (text.includes('baja')) {
      return { backgroundColor: '#fee2e2', color: '#991b1b' }
    }
    if (text.includes('reactiv')) {
      return { backgroundColor: '#fef3c7', color: '#92400e' }
    }
    if (text.includes('registro')) {
      return { backgroundColor: '#ede9fe', color: '#5b21b6' }
    }
    return { backgroundColor: '#dcfce7', color: '#166534' }
  }

  return (
    <Layout title={t.seo.adminTitle} description={t.seo.adminDesc}>
      <div className="container" style={{ paddingTop: '36px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '20px' }}>
          <div>
            <h1 style={{ margin: '0 0 6px 0', fontSize: '28px' }}>
              {isAdmin
                ? t.admin.title
                : lang === 'en'
                ? 'My Account Status & Operation History'
                : 'Estado de Mi Cuenta e Historial de Operaciones'}
            </h1>
            <p style={{ margin: 0, color: '#475569', fontSize: '14px' }}>
              {activeUser
                ? isAdmin
                  ? lang === 'en'
                    ? 'Role: Administrator — Viewing ALL users, forcing deactivations, and managing table.'
                    : 'Rol: Administrador — Visualizando TODOS los usuarios, bajas forzadas y limpieza de tabla.'
                  : lang === 'en'
                  ? `Role: Standard User (${activeUser.usuario}) — Viewing only your own account and chronological operation log.`
                  : `Rol: Usuario (${activeUser.usuario}) — Visualizando únicamente tu propio registro y tu historial de operaciones.`
                : t.admin.subtitle}
            </p>
          </div>

          {activeUser && (
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button type="button" onClick={loadData} className="btn btn-secondary">
                ↻ {t.admin.refresh}
              </button>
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
          )}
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

        {authChecked && !activeUser ? (
          <div className="card-box" style={{ textAlign: 'center', padding: '36px 24px', maxWidth: '540px', margin: '0 auto' }}>
            <h2 style={{ marginTop: 0, fontSize: '21px' }}>
              {lang === 'en' ? 'Sign In Required' : 'Inicia sesión para consultar tu cuenta'}
            </h2>
            <p style={{ color: '#475569', fontSize: '14.5px', marginBottom: '18px' }}>
              {lang === 'en'
                ? 'Standard users can view their own account status and operation history. Administrators can view and manage all users.'
                : 'Cada usuario puede consultar únicamente su propio estado e historial de operaciones (altas, bajas y reactivaciones). El Administrador puede ver y gestionar todos los usuarios.'}
            </p>
            <Link href="/acceso" className="btn btn-primary">
              🔐 {t.nav.auth}
            </Link>
          </div>
        ) : (
          <>
            {/* ── SECCIÓN EXCLUSIVA DEL ADMINISTRADOR: ADMINISTRACIÓN DE LOS 2 ROLES ── */}
            {isAdmin && (
              <div
                className="card-box"
                style={{
                  marginBottom: '24px',
                  border: '1px solid #fde68a',
                  backgroundColor: '#fffbeb',
                }}
              >
                <h2 style={{ margin: '0 0 6px 0', fontSize: '18px', color: '#92400e' }}>
                  👑 {lang === 'en' ? 'Role Administration (2 System Roles)' : 'Administración de Roles del Sistema (Solo Administrador)'}
                </h2>
                <p style={{ margin: '0 0 14px 0', fontSize: '13px', color: '#78350f' }}>
                  {lang === 'en'
                    ? 'Click any user row in the table below (or choose from the list) to load the user here, select the Role (User / Administrator), and press Save Role.'
                    : 'Haz clic sobre cualquier registro en la tabla de abajo (o elígelo en la lista) para cargarlo aquí, cambia su Rol (Usuario / Administrador) y presiona Guardar Rol.'}
                </p>

                <form
                  onSubmit={handleAssignRoleForm}
                  style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'flex-end' }}
                >
                  <div style={{ flex: '1 1 240px' }}>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px', color: '#78350f' }}>
                      {lang === 'en' ? 'Selected User' : 'Usuario Seleccionado'}
                    </label>
                    <select
                      className="input-field"
                      required
                      value={roleTargetUser}
                      onChange={(e) => {
                        const val = e.target.value
                        setRoleTargetUser(val)
                        const found = usuarios.find((u) => u.usuario === val)
                        if (found) setRoleValue(found.rol === 'admin' ? 'admin' : 'usuario')
                      }}
                    >
                      <option value="">
                        {lang === 'en' ? '-- Click a row below or choose user --' : '-- Haz clic en una fila abajo o elige usuario --'}
                      </option>
                      {usuarios.map((u, idx) => (
                        <option key={`${u.usuario}-${idx}`} value={u.usuario}>
                          {u.usuario} ({u.correo})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div style={{ flex: '1 1 200px' }}>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px', color: '#78350f' }}>
                      {lang === 'en' ? 'Role (User / Administrator)' : 'Rol (Usuario / Administrador)'}
                    </label>
                    <select
                      className="input-field"
                      disabled={!roleTargetUser}
                      value={roleValue}
                      onChange={(e) => setRoleValue(e.target.value as RolUsuario)}
                    >
                      <option value="usuario">{lang === 'en' ? 'User' : 'Usuario'}</option>
                      <option value="admin">{lang === 'en' ? 'Administrator' : 'Administrador'}</option>
                    </select>
                  </div>

                  <button
                    type="submit"
                    disabled={!roleTargetUser}
                    className="btn btn-primary"
                    style={{ height: '42px', opacity: roleTargetUser ? 1 : 0.6 }}
                  >
                    💾 {lang === 'en' ? 'Save Role' : 'Guardar Rol'}
                  </button>
                </form>
              </div>
            )}

            {/* ── TABLA DE USUARIO(S) CON BOTÓN "INACTIVAR (DAR DE BAJA)" AL FINAL DEL REGISTRO ── */}
            <div className="card-box" style={{ marginBottom: '24px', overflowX: 'auto' }}>
              <h2 style={{ marginTop: 0, fontSize: '18px' }}>
                {isAdmin
                  ? t.admin.usersTitle
                  : lang === 'en'
                  ? 'My User Account Record'
                  : 'Mi Registro de Usuario'}
              </h2>
              {loading ? (
                <p>{lang === 'en' ? 'Loading...' : 'Cargando...'}</p>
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
                      <th style={{ padding: '10px', textAlign: 'right' }}>{lang === 'en' ? 'Action' : 'Acción'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {usuarios.map((u, idx) => {
                      const isSelf =
                        Boolean(activeUser) &&
                        activeUser!.usuario.toLowerCase() === u.usuario.toLowerCase()
                      const userRol: RolUsuario = u.rol === 'admin' ? 'admin' : 'usuario'
                      const isSelectedForRole =
                        isAdmin && roleTargetUser.toLowerCase() === u.usuario.toLowerCase()

                      return (
                        <tr
                          key={`${u.id_usuario}-${idx}`}
                          onClick={() => {
                            if (!isAdmin) return
                            setRoleTargetUser(u.usuario)
                            setRoleValue(userRol)
                          }}
                          style={{
                            borderBottom: '1px solid #f1f5f9',
                            cursor: isAdmin ? 'pointer' : 'default',
                            backgroundColor: isSelectedForRole ? '#fef3c7' : 'transparent',
                            transition: 'background-color 0.15s',
                          }}
                          title={
                            isAdmin
                              ? lang === 'en'
                                ? 'Click to load this user in the Role Administration panel above'
                                : 'Haz clic para cargar este usuario arriba en Administración de Roles'
                              : undefined
                          }
                        >
                          <td style={{ padding: '10px' }}>{idx + 1}</td>
                          <td style={{ padding: '10px', fontWeight: 600 }}>{u.usuario}</td>
                          <td style={{ padding: '10px' }}>{u.correo}</td>
                          <td style={{ padding: '10px' }}>
                            <span
                              style={{
                                padding: '3px 10px',
                                borderRadius: '999px',
                                fontSize: '11px',
                                fontWeight: 700,
                                backgroundColor: userRol === 'admin' ? '#fef3c7' : '#e0f2fe',
                                color: userRol === 'admin' ? '#92400e' : '#0369a1',
                                border: userRol === 'admin' ? '1px solid #fde68a' : '1px solid #bae6fd',
                              }}
                            >
                              {userRol === 'admin'
                                ? lang === 'en'
                                  ? 'Administrator'
                                  : 'Administrador'
                                : lang === 'en'
                                ? 'User'
                                : 'Usuario'}
                            </span>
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
                          <td style={{ padding: '10px', textAlign: 'right' }}>
                            {u.estado === 'activo' && (isSelf || isAdmin) ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  handleInactivarOrReactivar(u)
                                }}
                                className="btn btn-secondary"
                                style={{
                                  padding: '5px 12px',
                                  fontSize: '12px',
                                  borderColor: '#fca5a5',
                                  color: '#b91c1c',
                                }}
                              >
                                {isSelf
                                  ? lang === 'en'
                                    ? 'Inactivate (Deactivate)'
                                    : 'Inactivar (Dar de baja)'
                                  : lang === 'en'
                                  ? 'Force Deactivate'
                                  : 'Forzar baja'}
                              </button>
                            ) : u.estado === 'baja' && isAdmin ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  handleInactivarOrReactivar(u)
                                }}
                                className="btn btn-secondary"
                                style={{ padding: '5px 12px', fontSize: '12px' }}
                              >
                                {t.admin.toggleActivate}
                              </button>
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

            {/* ── ABAJO: HISTORIAL CRONOLÓGICO DE OPERACIONES (Registro, Login, Baja, Reactivación) ── */}
            <div className="card-box" style={{ overflowX: 'auto' }}>
              <h2 style={{ marginTop: 0, fontSize: '18px' }}>
                {lang === 'en'
                  ? 'Chronological History of Operations & IPs (Registration, Login, Deactivation, Reactivation)'
                  : 'Historial de Operaciones e IPs (Registro, Accesos, Bajas y Reactivaciones)'}
              </h2>
              {logins.length === 0 ? (
                <p style={{ color: '#64748b', fontSize: '14px' }}>
                  {lang === 'en' ? 'No operations recorded yet.' : 'Aún no hay operaciones registradas.'}
                </p>
              ) : (
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                  <thead>
                    <tr style={{ textAlign: 'left', borderBottom: '2px solid #e2e8f0' }}>
                      <th style={{ padding: '10px' }}>#</th>
                      <th style={{ padding: '10px' }}>{lang === 'en' ? 'User' : 'Usuario'}</th>
                      <th style={{ padding: '10px' }}>{lang === 'en' ? 'Operation' : 'Operación'}</th>
                      <th style={{ padding: '10px' }}>IP</th>
                      <th style={{ padding: '10px' }}>{lang === 'en' ? 'Date & Time' : 'Fecha y Hora'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {logins.map((l, idx) => (
                      <tr key={`${l.id_log}-${idx}`} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '10px' }}>{logins.length - idx}</td>
                        <td style={{ padding: '10px', fontWeight: 600 }}>{l.usuario}</td>
                        <td style={{ padding: '10px' }}>
                          <span
                            style={{
                              padding: '3px 10px',
                              borderRadius: '999px',
                              fontSize: '11.5px',
                              fontWeight: 700,
                              ...opBadgeStyle(l.operacion),
                            }}
                          >
                            {l.operacion || 'Inicio de sesión'}
                          </span>
                        </td>
                        <td style={{ padding: '10px', fontFamily: 'monospace' }}>{l.direccion_ip}</td>
                        <td style={{ padding: '10px' }}>{l.fecha_acceso ? new Date(l.fecha_acceso).toLocaleString() : '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </>
        )}
      </div>
    </Layout>
  )
}
