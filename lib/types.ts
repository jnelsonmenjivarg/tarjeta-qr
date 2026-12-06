// lib/types.ts
export type Lang = 'es' | 'en'

export type PlantillaTarjeta = 'moderna' | 'corporativa' | 'oscura'

export interface RedSocial {
  plataforma: string
  url: string
  urlQr?: string
}

export interface PerfilData {
  _id?: string
  slug?: string
  nombre: string
  nombreEn?: string
  profesion: string
  profesionEn?: string
  empresa?: string
  biografia: string
  biografiaEn?: string
  correo?: string
  telefono?: string
  sitioWeb?: string
  ubicacion?: string
  fotografia?: any
  fotoUrl?: string
  urlQr?: string
  plantilla?: PlantillaTarjeta
  colorAcento?: string
  destacado?: boolean
  redesSociales?: RedSocial[]
  propietario?: string
  propietarioCorreo?: string
  origen?: 'sanity' | 'mysql'
  updatedAt?: number
}

export interface ArticuloData {
  slug: string
  tituloEs: string
  tituloEn: string
  categoria: string
  palabraClave?: string
  resumenEs: string
  resumenEn: string
  contenidoEs: string
  contenidoEn: string
  fechaPublicacion: string
  tiempoLectura: number
}
