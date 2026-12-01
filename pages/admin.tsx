// pages/admin.tsx
import React, { useEffect, useState } from 'react'
import Layout from '../components/Layout'
import { useLanguage } from '../lib/i18n'
import {
  getActiveSession,
  getLocalLoginsDb,
  getLocalUsersDb,
  saveLocalLoginRecord,
  saveLocalUserRecord,
  toggleLocalUserRecordEstado,
} from '../lib/session'

interface UsuarioRow {
  id_usuario: number | string
  usuario: string
  correo: string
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
  const [usuarios, setUsuarios] = useState<UsuarioRow[]>([])
  const [logins, setLogins] = useState<LoginRow[]>([])
  const [errorMsg, setErrorMsg] = useState('')
  const [loading, setLoading] = useState(true)

  const mergeUsers = (apiUsers: UsuarioRow[], localUsers: UsuarioRow[]): UsuarioRow[] => {
    const seen = new Set<string>()
    const out: UsuarioRow[] = []
    for (const u of [...apiUsers, ...localUsers]) {
      const key = (u.usuario || '').toLowerCase()
      if (!seen.has(key)) {
        seen.add(key)
        out.push(u)
      }
    }
    return out
  }

  const mergeLogins = (apiLogins: LoginRow[], localLogins: LoginRow[]): LoginRow[] => {
    const seen = new Set<string>()
    const out: LoginRow[] = []
    for (const l of [...apiLogins, ...localLogins]) {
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

    // Auto-backfill currently authenticated session user if created prior to persistent store
    const active = getActiveSession()
    if (active?.usuario) {
      const currentUsers = getLocalUsersDb()
      if (!currentUsers.some((u) => u.usuario.toLowerCase() === active.usuario.toLowerCase())) {
        saveLocalUserRecord({
          id_usuario: active.id_usuario || 1,
          usuario: active.usuario,
          correo: active.correo,
          estado: active.estado === 'baja' ? 'baja' : 'activo',
          fecha_alta: new Date(active.authenticatedAt || Date.now()).toISOString(),
          fecha_baja: null,
        })
      }
      const currentLogs = getLocalLoginsDb()
      if (!currentLogs.some((l) => l.usuario.toLowerCase() === active.usuario.toLowerCase())) {
        saveLocalLoginRecord(active.usuario, active.ip || 'Sesión activa')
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
  }, [])

  const toggleEstado = async (u: UsuarioRow) => {
    toggleLocalUserRecordEstado(u.id_usuario)
    toggleLocalUserRecordEstado(u.usuario)
    try {
      await fetch('/api/admin/usuarios', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id_usuario: u.id_usuario }),
      })
    } catch {
      // ignore if serverless memory reset
    }
    loadData()
  }

  return (
    <Layout title={t.seo.adminTitle} description={t.seo.adminDesc}>
      <div className="container" style={{ paddingTop: '36px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '20px' }}>
          <div>
            <h1 style={{ margin: '0 0 6px 0', fontSize: '28px' }}>{t.admin.title}</h1>
            <p style={{ margin: 0, color: '#475569', fontSize: '14px' }}>{t.admin.subtitle}</p>
          </div>
          <button type="button" onClick={loadData} className="btn btn-secondary">
            ↻ {t.admin.refresh}
          </button>
        </div>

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
            <p style={{ color: '#64748b', fontSize: '14px' }}>
              {lang === 'en'
                ? 'No registered users yet. Register a user in Login / Sign Up and it will remain saved here.'
                : 'Aún no hay usuarios registrados. Registra un usuario en Acceso / Registro y se mantendrá guardado aquí.'}
            </p>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ textAlign: 'left', borderBottom: '2px solid #e2e8f0' }}>
                  <th style={{ padding: '10px' }}>ID</th>
                  <th style={{ padding: '10px' }}>{lang === 'en' ? 'User' : 'Usuario'}</th>
                  <th style={{ padding: '10px' }}>{lang === 'en' ? 'Email' : 'Correo'}</th>
                  <th style={{ padding: '10px' }}>{lang === 'en' ? 'Status' : 'Estado'}</th>
                  <th style={{ padding: '10px' }}>{lang === 'en' ? 'Created At' : 'Fecha Alta'}</th>
                  <th style={{ padding: '10px' }}>{lang === 'en' ? 'Deactivated At' : 'Fecha Baja'}</th>
                  <th style={{ padding: '10px' }}>{lang === 'en' ? 'Action' : 'Acción'}</th>
                </tr>
              </thead>
              <tbody>
                {usuarios.map((u, idx) => (
                  <tr key={`${u.id_usuario}-${idx}`} style={{ borderBottom: '1px solid #f1f5f9' }}>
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
                      <button
                        type="button"
                        onClick={() => toggleEstado(u)}
                        className="btn btn-secondary"
                        style={{ padding: '5px 12px', fontSize: '12px' }}
                      >
                        {u.estado === 'activo' ? t.admin.toggleDeactivate : t.admin.toggleActivate}
                      </button>
                    </td>
                  </tr>
                ))}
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
