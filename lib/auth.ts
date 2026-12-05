// lib/auth.ts
import crypto from 'crypto'
import bcrypt from 'bcryptjs'
import type { NextApiRequest } from 'next'

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex')
  const derived = crypto.scryptSync(password, salt, 64).toString('hex')
  return `scrypt:${salt}:${derived}`
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!storedHash) return false

  // Usuarios registrados desde React / Next.js
  if (storedHash.startsWith('scrypt:')) {
    const parts = storedHash.split(':')
    if (parts.length !== 3) return false
    const [, salt, expected] = parts
    const actual = crypto.scryptSync(password, salt, 64)
    const expectedBuf = Buffer.from(expected, 'hex')
    if (actual.length !== expectedBuf.length) return false
    return crypto.timingSafeEqual(actual, expectedBuf)
  }

  // Usuarios existentes de WordPress 6.8+ / 7.x ($wp$2y$...)
  if (storedHash.startsWith('$wp')) {
    const preHash = crypto
      .createHmac('sha384', 'wp-sha384')
      .update(password, 'utf8')
      .digest('base64')
    const bcryptHash = storedHash.slice(3).replace(/^\$2y\$/, '$2b$')
    return bcrypt.compareSync(preHash, bcryptHash)
  }

  // Hashes bcrypt estándar ($2a$, $2b$, $2y$)
  if (storedHash.startsWith('$2')) {
    return bcrypt.compareSync(password, storedHash.replace(/^\$2y\$/, '$2b$'))
  }

  return false
}

export function getClientIp(req: NextApiRequest): string {
  const forwarded = req.headers['x-forwarded-for']
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim().slice(0, 45)
  }
  const realIp = req.headers['x-real-ip']
  if (typeof realIp === 'string' && realIp.trim()) {
    return realIp.trim().slice(0, 45)
  }
  return (req.socket?.remoteAddress || '127.0.0.1').slice(0, 45)
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 80)
}

const ACTIVATION_SECRET = process.env.ACTIVATION_SECRET || 'conectaqr-utla-2026-activation-key'

export function generateActivationCode(): string {
  return String(Math.floor(100000 + Math.random() * 900000))
}

export function signActivationToken(email: string, code: string, expiresAtMs: number): string {
  const payload = `${email.trim().toLowerCase()}|${code.trim()}|${expiresAtMs}`
  const sig = crypto.createHmac('sha256', ACTIVATION_SECRET).update(payload).digest('hex')
  return `${expiresAtMs}.${sig}`
}

export function verifyActivationToken(email: string, code: string, token: string): boolean {
  if (!token || !token.includes('.')) return false
  const [expStr, sig] = token.split('.')
  const exp = Number(expStr)
  if (!exp || Date.now() > exp) return false
  const expectedPayload = `${email.trim().toLowerCase()}|${code.trim()}|${exp}`
  const expectedSig = crypto
    .createHmac('sha256', ACTIVATION_SECRET)
    .update(expectedPayload)
    .digest('hex')
  return sig === expectedSig
}

export function signPasswordResetToken(email: string, code: string, expiresAtMs: number): string {
  const payload = `reset|${email.trim().toLowerCase()}|${code.trim()}|${expiresAtMs}`
  const sig = crypto.createHmac('sha256', ACTIVATION_SECRET).update(payload).digest('hex')
  return `${expiresAtMs}.${sig}`
}

export function verifyPasswordResetToken(email: string, code: string, token: string): boolean {
  if (!token || !token.includes('.')) return false
  const [expStr, sig] = token.split('.')
  const exp = Number(expStr)
  if (!exp || Date.now() > exp) return false
  const expectedPayload = `reset|${email.trim().toLowerCase()}|${code.trim()}|${exp}`
  const expectedSig = crypto
    .createHmac('sha256', ACTIVATION_SECRET)
    .update(expectedPayload)
    .digest('hex')
  return sig === expectedSig
}
