// pages/admin.tsx
import React, { useEffect, useState } from 'react'
import Layout from '../components/Layout'
import { useLanguage } from '../lib/i18n'
import { clearActiveSession } from '../lib/session'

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
  const [infoMsg, setInfoMsg] = useState('')
  const [loading, setLoading] = useState(true)

  const loadData = async () => {
    setLoading(true)
    setErrorMsg('')
    try {
      const res = await fetch('/api/admin/usuarios')
      const data = await res.json()
      if (!res.ok) {
        setErrorMsg(data.error || t.admin.noData)
      } else {
        setUsuarios(data.usuarios || [])
        setLogins(data.logins || [])
      }
    } catch {
      setErrorMsg(t.admin.noData)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  const toggleEstado = async (id_usuario: number | string) => {
    await fetch('/api/admin/usuarios', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id_usuario }),
    })
    loadData()
  }

  const limpiarTablaCompleta = async () => {
    const confirmText =
      lang === 'en'
        ? 'Are you sure you want to completely clear all users and login history?'
        : '¿Seguro que deseas limpiar por completo la tabla de usuarios y el historial de logins?'
    if (!window.confirm(confirmText)) return

    setErrorMsg('')
    setInfoMsg('')
    const res = await fetch('/api/admin/usuarios', { method: 'DELETE' })
    if (res.ok) {
      clearActiveSession()
      setInfoMsg(
        lang === 'en'
          ? 'Users and login history tables cleared completely.'
          : 'Tabla de usuarios e historial de accesos limpiados por completo.'
      )
      loadData()
    } else {
      setErrorMsg(
        lang === 'en' ? 'Could not clear users table.' : 'No se pudo limpiar la tabla de usuarios.'
      )
    }
  }

  return (
    <Layout title={t.seo.adminTitle} description={t.seo.adminDesc}>
      <div className="container" style={{ paddingTop: '36px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '20px' }}>
          <div>
            <h1 style={{ margin: '0 0 6px 0', fontSize: '28px' }}>{t.admin.title}</h1>
            <p style={{ margin: 0, color: '#475569', fontSize: '14px' }}>{t.admin.subtitle}</p>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button type="button" onClick={loadData} className="btn btn-secondary">
              ↻ {t.admin.refresh}
            </button>
            <button
              type="button"
              onClick={limpiarTablaCompleta}
              className="btn"
              style={{ backgroundColor: '#dc2626', color: '#ffffff' }}
            >
              🗑️ {lang === 'en' ? 'Clear Users Table' : 'Limpiar tabla de usuarios'}
            </button>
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
            <p>Cargando...</p>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ textAlign: 'left', borderBottom: '2px solid #e2e8f0' }}>
                  <th style={{ padding: '10px' }}>ID</th>
                  <th style={{ padding: '10px' }}>Usuario</th>
                  <th style={{ padding: '10px' }}>Correo</th>
                  <th style={{ padding: '10px' }}>Estado</th>
                  <th style={{ padding: '10px' }}>Fecha Alta</th>
                  <th style={{ padding: '10px' }}>Fecha Baja</th>
                  <th style={{ padding: '10px' }}>Acción</th>
                </tr>
              </thead>
              <tbody>
                {usuarios.map((u) => (
                  <tr key={u.id_usuario} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '10px' }}>{u.id_usuario}</td>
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
                        onClick={() => toggleEstado(u.id_usuario)}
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
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
            <thead>
              <tr style={{ textAlign: 'left', borderBottom: '2px solid #e2e8f0' }}>
                <th style={{ padding: '10px' }}>ID Log</th>
                <th style={{ padding: '10px' }}>Usuario</th>
                <th style={{ padding: '10px' }}>IP</th>
                <th style={{ padding: '10px' }}>Fecha Acceso</th>
              </tr>
            </thead>
            <tbody>
              {logins.map((l) => (
                <tr key={l.id_log} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ padding: '10px' }}>{l.id_log}</td>
                  <td style={{ padding: '10px', fontWeight: 600 }}>{l.usuario}</td>
                  <td style={{ padding: '10px', fontFamily: 'monospace' }}>{l.direccion_ip}</td>
                  <td style={{ padding: '10px' }}>{l.fecha_acceso ? new Date(l.fecha_acceso).toLocaleString() : '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </Layout>
  )
}
