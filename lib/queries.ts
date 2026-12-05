// lib/queries.ts
export const PERFIL_FIELDS = `
  _id,
  "slug": slug.current,
  nombre,
  nombreEn,
  profesion,
  profesionEn,
  empresa,
  biografia,
  biografiaEn,
  correo,
  telefono,
  sitioWeb,
  ubicacion,
  fotografia,
  urlQr,
  plantilla,
  colorAcento,
  destacado,
  propietario,
  propietarioCorreo,
  redesSociales
`

export const PERFIL_QUERY = `*[_type == "perfil"][0]{
  ${PERFIL_FIELDS}
}`

export const ALL_PERFILES_QUERY = `*[_type == "perfil"] | order(_createdAt desc){
  ${PERFIL_FIELDS}
}`

export const PERFIL_BY_SLUG_QUERY = `*[_type == "perfil" && (slug.current == $slug || _id == $slug)][0]{
  ${PERFIL_FIELDS}
}`

export const ARTICULOS_QUERY = `*[_type == "articulo"] | order(fechaPublicacion desc){
  "slug": slug.current,
  tituloEs,
  tituloEn,
  categoria,
  palabraClave,
  resumenEs,
  resumenEn,
  contenidoEs,
  contenidoEn,
  fechaPublicacion,
  tiempoLectura
}`
