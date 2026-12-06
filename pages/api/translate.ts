// pages/api/translate.ts
import type { NextApiRequest, NextApiResponse } from 'next'

const PHRASE_REPLACEMENTS: Array<[RegExp, string]> = [
  [/\bIng\.\s*Mec[áa]nic[oa]\b/gi, 'Mechanical Engineer'],
  [/\bIngenier[oa]\s+Mec[áa]nic[oa]\b/gi, 'Mechanical Engineer'],
  [/\bIng\.\s*de\s+Sistemas\b/gi, 'Systems Engineer'],
  [/\bIngenier[oa]\s+de\s+Sistemas\b/gi, 'Systems Engineer'],
  [/\bIngenier[oa]\s+en\s+Sistemas\b/gi, 'Systems Engineer'],
  [/\bIng\.\s*Industrial\b/gi, 'Industrial Engineer'],
  [/\bIngenier[oa]\s+Industrial\b/gi, 'Industrial Engineer'],
  [/\bIng\.\s*Civil\b/gi, 'Civil Engineer'],
  [/\bIngenier[oa]\s+Civil\b/gi, 'Civil Engineer'],
  [/\bIng\.\s*El[ée]ctric[oa]\b/gi, 'Electrical Engineer'],
  [/\bIngenier[oa]\s+El[ée]ctric[oa]\b/gi, 'Electrical Engineer'],
  [/\bIng\.\s*Electr[óo]nic[oa]\b/gi, 'Electronics Engineer'],
  [/\bIngenier[oa]\s+Electr[óo]nic[oa]\b/gi, 'Electronics Engineer'],
  [/\bIng\.\s*de\s+Software\b/gi, 'Software Engineer'],
  [/\bIngenier[oa]\s+de\s+Software\b/gi, 'Software Engineer'],
  [/\bDesarrollador(?:a)?\s+Web\b/gi, 'Web Developer'],
  [/\bDesarrollador(?:a)?\s+de\s+Software\b/gi, 'Software Developer'],
  [/\bConsultor(?:a)?\s+Web\b/gi, 'Web Consultant'],
  [/\bConsultor(?:a)?\b/gi, 'Consultant'],
  [/\bArquitect[oa]\b/gi, 'Architect'],
  [/\bContador(?:a)?\s+P[úu]blic[oa]\b/gi, 'Certified Public Accountant'],
  [/\bContador(?:a)?\b/gi, 'Accountant'],
  [/\bAbogad[oa]\b/gi, 'Lawyer'],
  [/\bM[ée]dic[oa]\b/gi, 'Physician'],
  [/\bDocente\b/gi, 'Professor'],
  [/\bProfesor(?:a)?\b/gi, 'Teacher'],
  [/\bGerente\s+General\b/gi, 'General Manager'],
  [/\bGerente\b/gi, 'Manager'],
  [/\bDirector(?:a)?\b/gi, 'Director'],
  [/\bDise[ñn]ador(?:a)?\s+Gr[áa]fic[oa]\b/gi, 'Graphic Designer'],
  [/\bEstudiante\b/gi, 'Student'],
  [/\bNaci[óo]\s+en\s*:/gi, 'Born in:'],
  [/\bNaci[óo]\s+en\b/gi, 'Born in'],
  [/\bNacido\s+en\b/gi, 'Born in'],
  [/\bNacida\s+en\b/gi, 'Born in'],
  [/\bEspecialista\s+en\b/gi, 'Specialist in'],
  [/\bExperto\s+en\b/gi, 'Expert in'],
  [/\bExperta\s+en\b/gi, 'Expert in'],
  [/\bA[ñn]os\s+de\s+experiencia\b/gi, 'years of experience'],
]

function fallbackDictionaryTranslate(text: string): string {
  let out = text
  for (const [pattern, replacement] of PHRASE_REPLACEMENTS) {
    out = out.replace(pattern, replacement)
  }
  return out
}

async function translateViaGoogleGtx(text: string): Promise<string | null> {
  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 4000)
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=es&tl=en&dt=t&q=${encodeURIComponent(
      text
    )}`
    const resp = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0',
      },
    })
    clearTimeout(timer)
    if (!resp.ok) return null
    const data = await resp.json()
    if (!Array.isArray(data) || !Array.isArray(data[0])) return null
    const translated = data[0]
      .map((chunk: any) => (Array.isArray(chunk) && typeof chunk[0] === 'string' ? chunk[0] : ''))
      .join('')
      .trim()
    return translated || null
  } catch {
    return null
  }
}

async function translateViaMyMemory(text: string): Promise<string | null> {
  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 4000)
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=es|en`
    const resp = await fetch(url, { signal: controller.signal })
    clearTimeout(timer)
    if (!resp.ok) return null
    const data = await resp.json()
    const translated = String(data?.responseData?.translatedText || '').trim()
    if (!translated || translated.toUpperCase().includes('MYMEMORY WARNING')) return null
    return translated
  } catch {
    return null
  }
}

export async function translateEsToEn(text: string): Promise<string> {
  const clean = (text || '').trim()
  if (!clean) return ''

  // Pre-normalize common Spanish abbreviations like "Ing. Mecánico" -> "Ingeniero Mecánico"
  // so neural translators produce natural English instead of keeping "Ing."
  const normalized = clean
    .replace(/\bIng\.\s*/gi, 'Ingeniero ')
    .replace(/\bLic\.\s*/gi, 'Licenciado ')
    .replace(/\bArq\.\s*/gi, 'Arquitecto ')
    .replace(/\bDr\.\s*/gi, 'Doctor ')
    .replace(/\bDra\.\s*/gi, 'Doctora ')

  const viaGoogle = await translateViaGoogleGtx(normalized)
  if (viaGoogle) return viaGoogle

  const viaMyMemory = await translateViaMyMemory(normalized)
  if (viaMyMemory) return viaMyMemory

  return fallbackDictionaryTranslate(clean)
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    const body = req.body || {}

    // Support either single { text } or batch { fields: { key: value } }
    if (body.fields && typeof body.fields === 'object') {
      const entries = Object.entries(body.fields as Record<string, string>)
      const results = await Promise.all(
        entries.map(async ([k, v]) => [k, await translateEsToEn(String(v || ''))] as const)
      )
      const translatedFields: Record<string, string> = {}
      for (const [k, v] of results) {
        translatedFields[k] = v
      }
      return res.status(200).json({ ok: true, fields: translatedFields })
    }

    const text = String(body.text || '')
    const translated = await translateEsToEn(text)
    return res.status(200).json({ ok: true, translated })
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Error al traducir texto' })
  }
}
