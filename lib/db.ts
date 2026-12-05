// lib/db.ts
import mysql from 'mysql2/promise'

declare global {
  // eslint-disable-next-line no-var
  var _mysqlPool: mysql.Pool | undefined
}

export function getPool(): mysql.Pool {
  if (!global._mysqlPool) {
    global._mysqlPool = mysql.createPool({
      host: process.env.MYSQL_HOST || '127.0.0.1',
      port: Number(process.env.MYSQL_PORT || 3306),
      user: process.env.MYSQL_USER || 'root',
      password: process.env.MYSQL_PASSWORD ?? '',
      database: process.env.MYSQL_DATABASE || 'tarjetas_qr',
      connectTimeout: 2500,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
    })
  }
  return global._mysqlPool
}

let tablesInitialized = false

export async function ensureAppTables(): Promise<void> {
  if (tablesInitialized) return
  const pool = getPool()

  await pool.query(`
    CREATE TABLE IF NOT EXISTS wp_control_usuarios (
      id_usuario INT AUTO_INCREMENT PRIMARY KEY,
      usuario VARCHAR(50) NOT NULL UNIQUE,
      correo VARCHAR(100) NOT NULL UNIQUE,
      password_hash VARCHAR(255) NOT NULL,
      rol ENUM('admin', 'usuario') DEFAULT 'usuario',
      estado ENUM('activo', 'baja') DEFAULT 'activo',
      codigo_activacion VARCHAR(20) NULL,
      codigo_expira DATETIME NULL,
      fecha_alta DATETIME DEFAULT CURRENT_TIMESTAMP,
      fecha_baja DATETIME NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `)

  try {
    await pool.query(`ALTER TABLE wp_control_usuarios ADD COLUMN rol ENUM('admin', 'usuario') DEFAULT 'usuario'`)
  } catch {
    // already exists
  }
  try {
    await pool.query(`ALTER TABLE wp_control_usuarios ADD COLUMN codigo_activacion VARCHAR(20) NULL`)
  } catch {
    // already exists
  }
  try {
    await pool.query(`ALTER TABLE wp_control_usuarios ADD COLUMN codigo_expira DATETIME NULL`)
  } catch {
    // already exists
  }

  await pool.query(`
    CREATE TABLE IF NOT EXISTS wp_historial_logins (
      id_log INT AUTO_INCREMENT PRIMARY KEY,
      id_usuario INT NOT NULL,
      usuario VARCHAR(50) NOT NULL,
      operacion VARCHAR(60) DEFAULT 'Inicio de sesión',
      direccion_ip VARCHAR(45) NOT NULL,
      fecha_acceso DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (id_usuario) REFERENCES wp_control_usuarios(id_usuario)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `)

  try {
    await pool.query(`ALTER TABLE wp_historial_logins ADD COLUMN operacion VARCHAR(60) DEFAULT 'Inicio de sesión'`)
  } catch {
    // already exists
  }

  await pool.query(`
    CREATE TABLE IF NOT EXISTS wp_tarjetas_locales (
      id_tarjeta INT AUTO_INCREMENT PRIMARY KEY,
      slug VARCHAR(120) NOT NULL UNIQUE,
      nombre VARCHAR(120) NOT NULL,
      nombre_en VARCHAR(120) NULL,
      profesion VARCHAR(140) NOT NULL,
      profesion_en VARCHAR(140) NULL,
      empresa VARCHAR(140) NULL,
      biografia TEXT NULL,
      biografia_en TEXT NULL,
      correo VARCHAR(120) NULL,
      telefono VARCHAR(60) NULL,
      sitio_web VARCHAR(255) NULL,
      ubicacion VARCHAR(120) NULL,
      foto_url LONGTEXT NULL,
      url_qr VARCHAR(255) NULL,
      plantilla VARCHAR(40) DEFAULT 'moderna',
      color_acento VARCHAR(20) DEFAULT '#0284c7',
      redes_json TEXT NULL,
      propietario VARCHAR(100) NULL,
      propietario_correo VARCHAR(120) NULL,
      fecha_creacion DATETIME DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `)

  try {
    await pool.query(`ALTER TABLE wp_tarjetas_locales ADD COLUMN nombre_en VARCHAR(120) NULL`)
  } catch {
    // Column already exists
  }
  try {
    await pool.query(`ALTER TABLE wp_tarjetas_locales ADD COLUMN propietario VARCHAR(100) NULL`)
  } catch {
    // Column already exists
  }
  try {
    await pool.query(`ALTER TABLE wp_tarjetas_locales ADD COLUMN propietario_correo VARCHAR(120) NULL`)
  } catch {
    // Column already exists
  }

  await pool.query(`
    CREATE TABLE IF NOT EXISTS wp_mensajes_contacto (
      id_mensaje INT AUTO_INCREMENT PRIMARY KEY,
      nombre VARCHAR(120) NOT NULL,
      correo VARCHAR(120) NOT NULL,
      asunto VARCHAR(180) NOT NULL,
      mensaje TEXT NOT NULL,
      idioma VARCHAR(5) DEFAULT 'es',
      fecha_envio DATETIME DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `)

  tablesInitialized = true
}
