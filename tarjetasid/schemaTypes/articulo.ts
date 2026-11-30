// schemaTypes/articulo.ts
import { defineType, defineField } from 'sanity'

export const articuloSchema = defineType({
  name: 'articulo',
  title: 'Artículo de Blog (ES / EN)',
  type: 'document',
  fields: [
    defineField({
      name: 'tituloEs',
      title: 'Título (Español)',
      type: 'string',
      validation: (Rule) => Rule.required(),
    }),
    defineField({
      name: 'tituloEn',
      title: 'Title (English)',
      type: 'string',
      validation: (Rule) => Rule.required(),
    }),
    defineField({
      name: 'slug',
      title: 'Slug (URL amigable)',
      type: 'slug',
      options: {
        source: 'tituloEs',
        maxLength: 96,
      },
      validation: (Rule) => Rule.required(),
    }),
    defineField({
      name: 'categoria',
      title: 'Categoría',
      type: 'string',
      initialValue: 'Networking & QR',
    }),
    defineField({
      name: 'palabraClave',
      title: 'Palabra Clave SEO (Focus Keyword)',
      type: 'string',
    }),
    defineField({
      name: 'resumenEs',
      title: 'Resumen / Meta Descripción (Español)',
      type: 'text',
      rows: 3,
    }),
    defineField({
      name: 'resumenEn',
      title: 'Summary / Meta Description (English)',
      type: 'text',
      rows: 3,
    }),
    defineField({
      name: 'contenidoEs',
      title: 'Contenido (Español)',
      type: 'text',
      rows: 10,
    }),
    defineField({
      name: 'contenidoEn',
      title: 'Content (English)',
      type: 'text',
      rows: 10,
    }),
    defineField({
      name: 'fechaPublicacion',
      title: 'Fecha de Publicación',
      type: 'date',
    }),
    defineField({
      name: 'tiempoLectura',
      title: 'Tiempo de Lectura (min)',
      type: 'number',
      initialValue: 4,
    }),
  ],
})
