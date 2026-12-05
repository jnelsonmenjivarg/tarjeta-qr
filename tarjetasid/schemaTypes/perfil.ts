// schemaTypes/perfil.ts
import { defineType, defineField } from 'sanity'

export const perfilSchema = defineType({
  name: 'perfil',
  title: 'Tarjeta de Presentación (ES / EN)',
  type: 'document',
  fields: [
    defineField({
      name: 'nombre',
      title: 'Nombre Completo',
      type: 'string',
      validation: (Rule) => Rule.required().error('El nombre es obligatorio.'),
    }),
    defineField({
      name: 'nombreEn',
      title: 'Full Name (English)',
      type: 'string',
    }),
    defineField({
      name: 'slug',
      title: 'Slug (URL amigable)',
      type: 'slug',
      options: {
        source: 'nombre',
        maxLength: 96,
      },
    }),
    defineField({
      name: 'profesion',
      title: 'Profesión o Título (Español)',
      type: 'string',
      validation: (Rule) => Rule.required().error('La profesión en español es obligatoria.'),
    }),
    defineField({
      name: 'profesionEn',
      title: 'Profession or Title (English)',
      type: 'string',
    }),
    defineField({
      name: 'empresa',
      title: 'Empresa / Institución',
      type: 'string',
    }),
    defineField({
      name: 'biografia',
      title: 'Biografía / Resumen (Español)',
      type: 'text',
      rows: 4,
    }),
    defineField({
      name: 'biografiaEn',
      title: 'Biography / Summary (English)',
      type: 'text',
      rows: 4,
    }),
    defineField({
      name: 'correo',
      title: 'Correo Electrónico',
      type: 'string',
    }),
    defineField({
      name: 'telefono',
      title: 'Teléfono / WhatsApp',
      type: 'string',
    }),
    defineField({
      name: 'sitioWeb',
      title: 'Sitio Web o Portafolio',
      type: 'url',
    }),
    defineField({
      name: 'ubicacion',
      title: 'Ubicación (Ciudad, País)',
      type: 'string',
    }),
    defineField({
      name: 'fotografia',
      title: 'Fotografía de Perfil',
      type: 'image',
      options: {
        hotspot: true,
      },
    }),
    defineField({
      name: 'urlQr',
      title: 'Enlace personalizado para Código QR',
      type: 'url',
    }),
    defineField({
      name: 'plantilla',
      title: 'Diseño de Tarjeta',
      type: 'string',
      options: {
        list: [
          { title: 'Moderna Azul (Gradiente)', value: 'moderna' },
          { title: 'Corporativa Clara', value: 'corporativa' },
          { title: 'Ejecutiva Oscura', value: 'oscura' },
        ],
      },
      initialValue: 'moderna',
    }),
    defineField({
      name: 'colorAcento',
      title: 'Color Principal (Hex)',
      type: 'string',
      initialValue: '#0284c7',
    }),
    defineField({
      name: 'destacado',
      title: 'Mostrar en Directorio Público',
      type: 'boolean',
      initialValue: true,
    }),
    defineField({
      name: 'propietario',
      title: 'Usuario Propietario (Login)',
      type: 'string',
    }),
    defineField({
      name: 'propietarioCorreo',
      title: 'Correo del Propietario',
      type: 'string',
    }),
    defineField({
      name: 'redesSociales',
      title: 'Enlaces a Redes Sociales',
      type: 'array',
      of: [
        {
          type: 'object',
          name: 'redSocial',
          title: 'Red Social',
          fields: [
            { name: 'plataforma', title: 'Plataforma (Ej: GitHub, LinkedIn)', type: 'string' },
            { name: 'url', title: 'Enlace URL', type: 'url' },
            { name: 'urlQr', title: 'Enlace para el Código QR (opcional)', type: 'url' },
          ],
        },
      ],
    }),
  ],
  preview: {
    select: {
      title: 'nombre',
      subtitle: 'profesion',
      media: 'fotografia',
    },
  },
})
